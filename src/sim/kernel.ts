import { z } from 'zod'
import { command } from './cli'
import { emptyWorld, event, repoRoot, workspace, type World } from './model'
import { stepKubernetes, DETECT_AFTER, EVICT_AFTER, deploymentStatus, endpoints } from './k8s'
import { argoHasPendingWork, compare, stepArgo } from './argocd'
import { seedRepository } from './git'
import { writeFile } from './vfs'
import { check, type Since } from './rules'
import { hex, stableStringify, SimError } from './util'
import { missionById, type Mission } from '../content/catalog'

export const faultKinds = z.enum(['disconnect', 'reconnect', 'readiness', 'readiness-clear', 'repo-down', 'repo-up', 'capacity', 'capacity-restore', 'hang'])
export type FaultKind = z.infer<typeof faultKinds>

export const operation = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('command'), input: z.string().min(1).max(512) }),
  z.strictObject({ type: z.literal('step') }),
  z.strictObject({ type: z.literal('save'), path: z.string().min(1).max(200), text: z.string().max(16000) }),
  z.strictObject({ type: z.literal('fault'), kind: faultKinds, target: z.string().min(1).max(60) }),
])
export type Op = z.infer<typeof operation>

export const JOURNAL_VERSION = '2.0.0'
export const MAX_OPS = 2000
export const journal = z.strictObject({ version: z.literal(JOURNAL_VERSION), ops: z.array(operation).max(MAX_OPS), cursor: z.number().int().min(0).max(MAX_OPS) }).refine(x => x.cursor <= x.ops.length)
export type Journal = z.infer<typeof journal>

export interface Line { input: string; output: string; success: boolean; tick: number }
export interface Frame { mission: string; world: World; lines: Line[]; progress: (Since | null)[] }

export const blank = (): Journal => ({ version: JOURNAL_VERSION, ops: [], cursor: 0 })

export function step(w: World) {
  w.tick++
  stepKubernetes(w)
  stepArgo(w)
}

function setupWorld(m: Mission): World {
  const w = emptyWorld()
  const f = m.fixture
  w.nodes = f.nodes.map(n => ({ name: n.name, cpu: n.cpu, memory: n.memory, disconnected: null, notReady: false, evicted: false, cordoned: false }))
  for (const ns of f.namespaces ?? []) if (!w.namespaces.includes(ns)) w.namespaces.push(ns)
  for (const [path, text] of Object.entries(f.files ?? {})) w.files[workspace + '/' + path] = text
  if (f.repo) seedRepository(w, f.repo, 'Initial platform repository')
  for (const a of f.apps ?? []) w.apps.push({ ...a, observedRevision: null, syncedRevision: null, operation: null, history: [], selfHealDue: null })
  if (f.cwd) w.cwd = f.cwd.startsWith('/') ? f.cwd : workspace + '/' + f.cwd
  event(w, m.world === 'helm' ? 'helm' : m.world === 'gitops' ? 'gitops' : 'kubernetes', 'MissionStarted', 'control-plane', 'Control plane is available. ' + w.nodes.length + ' worker node' + (w.nodes.length === 1 ? '' : 's') + ' report Ready.')
  for (const c of m.setup.commands) {
    try { command(w, c) } catch (e) { throw new SimError('Mission setup command failed (' + c + '): ' + (e instanceof Error ? e.message : '')) }
  }
  for (let i = 0; i < m.setup.ticks; i++) step(w)
  w.cwd = f.cwd ? (f.cwd.startsWith('/') ? f.cwd : workspace + '/' + f.cwd) : workspace
  w.evidence = { reads: [], renders: 0, faults: [], deletes: [] }
  w.requests = []
  return w
}

const startCache = new Map<string, string>()

export function startFrame(id: string): Frame {
  const m = missionById(id)
  let cached = startCache.get(id)
  if (!cached) { cached = JSON.stringify(setupWorld(m)); startCache.set(id, cached) }
  return { mission: id, world: JSON.parse(cached) as World, lines: [], progress: m.steps.map(() => null) }
}

function latch(f: Frame) {
  const steps = missionById(f.mission).steps
  let since: Since = { tick: 0, requests: 0 }
  for (let i = 0; i < steps.length; i++) {
    const done = f.progress[i]
    if (done) { since = done; continue }
    if (!check(f.world, steps[i].rule, since)) break
    f.progress[i] = { tick: f.world.tick, requests: f.world.requestCount }
    since = f.progress[i]!
  }
}

function node(w: World, target: string) {
  const n = w.nodes.find(x => x.name === target)
  if (!n) throw new SimError('Unknown node ' + target)
  return n
}

export function injectFault(w: World, kind: FaultKind, target: string) {
  const remember = (k: string) => { w.evidence.faults.push(k + ':' + target); if (w.evidence.faults.length > 20) w.evidence.faults.shift() }
  switch (kind) {
    case 'disconnect': {
      const n = node(w, target)
      if (n.disconnected !== null) throw new SimError(target + ' is already disconnected')
      n.disconnected = w.tick
      w.faults.push({ kind: 'disconnect', target, tick: w.tick })
      remember('disconnect')
      event(w, 'kubernetes', 'FaultInjected', 'node/' + target, target + ' lost network connectivity. The control plane has not noticed yet (detection after ' + DETECT_AFTER + ' ticks, eviction after ' + EVICT_AFTER + ').')
      return
    }
    case 'reconnect': {
      const n = node(w, target)
      if (n.disconnected === null) throw new SimError(target + ' is connected')
      n.disconnected = null
      w.faults = w.faults.filter(f => !(f.kind === 'disconnect' && f.target === target))
      event(w, 'kubernetes', 'FaultCleared', 'node/' + target, target + ' network restored. The kubelet resumes heartbeats on the next tick.')
      return
    }
    case 'readiness': case 'readiness-clear': {
      const [ns, app] = target.includes('/') ? target.split('/') : ['default', target]
      const id = ns + '/' + app
      const active = w.faults.some(f => f.kind === 'readiness' && f.target === id)
      if (kind === 'readiness') {
        if (active) throw new SimError('Readiness fault already active for ' + id)
        w.faults.push({ kind: 'readiness', target: id, tick: w.tick })
        remember('readiness')
        event(w, 'kubernetes', 'FaultInjected', 'deploy/' + id, 'Readiness endpoint of ' + app + ' now returns 503. Kubelet probes will fail; containers keep running.')
      } else {
        if (!active) throw new SimError('No readiness fault for ' + id)
        w.faults = w.faults.filter(f => !(f.kind === 'readiness' && f.target === id))
        event(w, 'kubernetes', 'FaultCleared', 'deploy/' + id, 'Readiness endpoint of ' + app + ' healthy again')
      }
      return
    }
    case 'hang': {
      const [ns, app] = target.includes('/') ? target.split('/') : ['default', target]
      const victims = w.pods.filter(p => p.namespace === ns && p.app === app && p.phase === 'Running' && p.hung === null)
      if (!victims.length) throw new SimError('No running Pods for ' + ns + '/' + app + ' to freeze')
      for (const p of victims) p.hung = w.tick
      remember('hang')
      event(w, 'kubernetes', 'FaultInjected', 'deploy/' + ns + '/' + app, 'A deadlock froze ' + victims.length + ' container' + (victims.length === 1 ? '' : 's') + ' of ' + app + '. The processes are alive but no longer answer requests.')
      return
    }
    case 'repo-down': case 'repo-up': {
      const active = w.faults.some(f => f.kind === 'repo-unavailable')
      if (kind === 'repo-down') {
        if (active) throw new SimError('Repository is already unavailable')
        w.faults.push({ kind: 'repo-unavailable', target: 'git', tick: w.tick })
        remember('repo-unavailable')
        event(w, 'gitops', 'FaultInjected', 'git/remote', 'Git remote unreachable from the repo server. Live cluster resources are untouched.')
      } else {
        if (!active) throw new SimError('Repository is available')
        w.faults = w.faults.filter(f => f.kind !== 'repo-unavailable')
        event(w, 'gitops', 'FaultCleared', 'git/remote', 'Git remote reachable again')
      }
      return
    }
    case 'capacity': {
      const n = node(w, target)
      if (w.faults.some(f => f.kind === 'capacity' && f.target === target)) throw new SimError('Capacity already reduced on ' + target)
      w.faults.push({ kind: 'capacity', target, tick: w.tick, previous: n.cpu })
      n.cpu = Math.min(n.cpu, 400)
      remember('capacity')
      event(w, 'kubernetes', 'FaultInjected', 'node/' + target, target + ' allocatable CPU reduced to ' + n.cpu + 'm (another tenant reserved capacity). Running Pods are not evicted; new Pods may not fit.')
      return
    }
    case 'capacity-restore': {
      const n = node(w, target)
      const f = w.faults.find(x => x.kind === 'capacity' && x.target === target)
      if (!f) throw new SimError('No capacity fault on ' + target)
      n.cpu = f.previous ?? n.cpu
      w.faults = w.faults.filter(x => x !== f)
      event(w, 'kubernetes', 'FaultCleared', 'node/' + target, target + ' allocatable CPU restored to ' + n.cpu + 'm')
    }
  }
}

export function apply(previous: Frame, op: Op): Frame {
  const f: Frame = structuredClone(previous)
  const w = f.world
  if (op.type === 'command') {
    let output = '', success = true
    try { output = command(w, op.input) } catch (e) {
      if (!(e instanceof Error)) throw e
      success = false
      output = e.message
    }
    if (op.input.trim() === 'clear') f.lines = []
    else f.lines = [...f.lines, { input: op.input, output: output.slice(0, 8000), success, tick: w.tick }].slice(-40)
  } else if (op.type === 'step') step(w)
  else if (op.type === 'save') {
    const abs = writeFile(w, op.path, op.text)
    event(w, abs.startsWith(repoRoot) ? 'gitops' : 'kubernetes', 'FileSaved', 'file' + abs, 'Saved ' + abs.replace(workspace + '/', '') + ' in the virtual workspace (not applied yet)')
  } else injectFault(w, op.kind, op.target)
  latch(f)
  return f
}

export function replay(j: Journal, mission: string): Frame {
  return j.ops.slice(0, j.cursor).reduce(apply, startFrame(mission))
}

export const stateHash = (w: World) => hex(stableStringify(w), 8)

const comparable = (w: World) => stableStringify({ ...w, tick: 0, seq: 0, events: [] })

/** True when advancing the clock would change modeled state (not merely the tick counter). */
export function hasWork(w: World) {
  if (w.nodes.some(n => n.disconnected !== null && w.tick - n.disconnected < EVICT_AFTER)) return true
  if (argoHasPendingWork(w)) return true
  const trial = structuredClone(w)
  step(trial)
  return comparable(trial) !== comparable(w)
}

/** Text snapshot of observable outcomes, used by what-if comparison and assessments. */
export function summarize(w: World): Record<string, string> {
  const out: Record<string, string> = {}
  for (const n of w.nodes) out['node ' + n.name] = (n.notReady ? 'NotReady' : 'Ready') + (n.disconnected !== null ? ' (unreachable)' : '') + ' · ' + w.pods.filter(p => p.node === n.name).length + ' Pods'
  for (const d of w.deployments) { const s = deploymentStatus(w, d); out['deployment ' + d.name] = s.ready + '/' + d.replicas + ' ready · ' + d.template.image + (s.failing ? ' · rollout stuck' : '') }
  for (const s of w.services) out['service ' + s.name] = endpoints(w, s).length + ' ready endpoints'
  for (const a of w.apps) { const c = compare(w, a); out['argocd ' + a.name] = c.sync + ' / ' + c.health + (a.syncedRevision ? ' @ ' + a.syncedRevision : '') }
  for (const r of w.releases) { const t = r.revisions.at(-1)!; out['release ' + r.name] = 'revision ' + t.revision + ' ' + t.status }
  return out
}

export interface WhatIf { ticks: number; base: Record<string, string>; alternate: Record<string, string>; changed: string[]; error: string; output: string[] }

/** Runs two branches forward from the same frame without touching the journal. */
export function whatIf(from: Frame, ops: Op[], ticks: number): WhatIf {
  let base = structuredClone(from), alt = structuredClone(from)
  let error = ''
  const output: string[] = []
  for (const op of ops) {
    try {
      alt = apply(alt, op)
      const last = alt.lines.at(-1)
      if (op.type === 'command' && last) output.push((last.success ? '✓ ' : '✕ ') + op.input + (last.success ? '' : ' — ' + last.output.split('\n')[0]))
      else output.push('✓ ' + (op.type === 'fault' ? op.kind + ' ' + op.target : op.type))
    } catch (e) { error = e instanceof Error ? e.message : 'failed'; break }
  }
  for (let i = 0; i < ticks; i++) { base = apply(base, { type: 'step' }); alt = apply(alt, { type: 'step' }) }
  const a = summarize(base.world), b = summarize(alt.world)
  const changed = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]).sort()
  return { ticks, base: a, alternate: b, changed, error, output }
}
