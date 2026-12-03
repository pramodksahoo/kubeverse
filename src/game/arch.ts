/** Pure engine for the architecture simulator. The state at step N is always a replay of steps 0..N-1 on a fresh initial state. */
import { COMP, EDGES, SLOTS } from '../data/architecture/map'
import { INTERNALS } from '../data/architecture/components'
import { BASE_KEYS, RUNNING_KEYS, RUNNING_PODS, SCENARIOS } from '../data/architecture/scenarios'
import type { ClusterState, Op, Pod, Scenario, ScenarioId } from '../data/architecture/types'

const podKey = (n: string) => '/registry/pods/default/' + n

export function initial(sc: Scenario): ClusterState {
  return sc.init === 'empty'
    ? { keys: [...BASE_KEYS], hot: [], pods: [], down: { 1: false, 2: false }, desired: 0 }
    : { keys: [...RUNNING_KEYS], hot: [], pods: RUNNING_PODS.map(p => ({ ...p })), down: { 1: false, 2: false }, desired: 3 }
}

function need(S: ClusterState, name: string): Pod {
  const p = S.pods.find(x => x.name === name)
  if (!p) throw new Error(`unknown Pod ${name}`)
  return p
}
function place(S: ClusterState, p: Pod) {
  if (p.node === null) return
  if (p.slot === null || p.slot < 0 || p.slot >= SLOTS) throw new Error(`Pod ${p.name} has no valid slot`)
  if (S.pods.some(o => o !== p && o.node === p.node && o.slot === p.slot)) throw new Error(`slot ${p.node}/${p.slot} is taken`)
}
const addKeys = (S: ClusterState, keys: string[]) => { for (const k of keys) if (!S.keys.includes(k)) S.keys.push(k); S.hot.push(...keys) }

/** Applies one operation in place. Throws on references to things that do not exist, so the schema test can catch bad data. */
export function applyOp(S: ClusterState, o: Op): void {
  switch (o.op) {
    case 'desired': S.desired = o.n; break
    case 'addKeys': addKeys(S, o.keys); break
    case 'touchKeys':
      for (const k of o.keys) if (!S.keys.includes(k)) throw new Error(`unknown key ${k}`)
      S.hot.push(...o.keys); break
    case 'addPods':
      for (const p of o.pods) {
        if (S.pods.some(x => x.name === p.name)) throw new Error(`Pod ${p.name} exists`)
        const n = { ...p }; S.pods.push(n); place(S, n)
      }
      addKeys(S, o.pods.map(p => podKey(p.name))); break
    case 'bind':
      for (const [name, node, slot] of o.binds) {
        const p = need(S, name)
        if (S.down[node]) throw new Error(`cannot bind to down node ${node}`)
        p.node = node; p.slot = slot; p.phase = 'Scheduled'; place(S, p)
      }
      S.hot.push(...o.binds.map(b => podKey(b[0]))); break
    case 'phase':
      for (const p of o.names === 'all' ? S.pods : o.names.map(n => need(S, n))) p.phase = o.phase
      break
    case 'ips': for (const [n, ip] of Object.entries(o.ips)) need(S, n).ip = ip; break
    case 'removePod':
      need(S, o.name)
      S.pods = S.pods.filter(p => p.name !== o.name); S.keys = S.keys.filter(k => k !== podKey(o.name)); break
    case 'nodeDown': S.down[o.node] = true; break
    case 'evict': {
      const gone = new Set(S.pods.filter(p => p.node === o.node).map(p => podKey(p.name)))
      S.pods = S.pods.filter(p => p.node !== o.node); S.keys = S.keys.filter(k => !gone.has(k)); break
    }
  }
}

/** State after the first n steps have run. stateAt(sc, 0) is the initial state. */
export function stateAt(sc: Scenario, n: number): ClusterState {
  const S = initial(sc)
  for (let i = 0; i < Math.min(n, sc.steps.length); i++) { S.hot = []; for (const o of sc.steps[i].ops) applyOp(S, o) }
  return S
}

export const readyCount = (S: ClusterState) => S.pods.filter(p => p.phase === 'Running' && p.node !== null && !S.down[p.node]).length
/** The phase the table shows: a Running Pod on a down node is Unknown. */
export const shownPhase = (S: ClusterState, p: Pod) => (p.node !== null && S.down[p.node] && p.phase === 'Running' ? 'Unknown' : p.phase)

/** Schema check for one scenario. Returns a list of problems; empty means valid. */
export function validate(sc: Scenario): string[] {
  const errs: string[] = []
  sc.steps.forEach((st, i) => {
    const at = `${sc.id} step ${i + 1}`
    for (const f of st.fl) if (!EDGES[f.e]) errs.push(`${at}: unknown edge ${f.e}`)
    for (const a of st.act) if (!COMP[a]) errs.push(`${at}: unknown component ${a}`)
    if (st.x) {
      const list = INTERNALS[st.x.c]
      const id = st.x.c + (st.x.n ?? '')
      if (!COMP[id]) errs.push(`${at}: internals for missing component ${id}`)
      if (!st.x.hl.length) errs.push(`${at}: internals light nothing`)
      for (const h of st.x.hl) if (!Number.isInteger(h) || h < 0 || h >= list.length) errs.push(`${at}: internal stage ${h} out of range for ${st.x.c}`)
    }
    if (!st.t || !st.say) errs.push(`${at}: missing narration`)
  })
  try { stateAt(sc, sc.steps.length) } catch (e) { errs.push(`${sc.id}: ${(e as Error).message}`) }
  return errs
}

const RULES: [RegExp, ScenarioId][] = [
  [/^kubectl (apply|create)\b/, 'apply'], [/^kubectl scale\b/, 'scale'], [/^kubectl delete (pod|pods|po)\b/, 'delete'],
  [/^kubectl get (pods?|po)\b/, 'get'], [/^kubectl (logs|exec)\b/, 'logs'], [/^curl\b/, 'ext'], [/heartbeat|lease|^kubelet\b/, 'hb'],
]

export type Match = { sc: Scenario; note: string | null } | null
/** Maps typed input to the nearest scenario. `note` explains how the simulation differs from what was typed. */
export function matchCommand(raw: string): Match {
  const s = raw.trim().replace(/\s+/g, ' ')
  if (!s) return null
  const hit = RULES.find(([r]) => r.test(s))
  if (!hit) return null
  const sc = SCENARIOS.find(x => x.id === hit[1])!
  let note: string | null = null
  if (hit[1] === 'scale' && !/--replicas[= ]5\b/.test(s)) note = 'This simulation scales web from 3 to 5 replicas.'
  else if (hit[1] === 'delete' && !/\bweb-x7m2\b/.test(s)) note = 'This simulation deletes Pod web-x7m2.'
  else if (hit[1] === 'logs' && /^kubectl exec/.test(s)) note = 'This simulation shows kubectl logs; exec takes the same API server to kubelet hop.'
  else if (hit[1] === 'logs' && !/\bweb-x7m2\b/.test(s)) note = 'This simulation reads the logs of Pod web-x7m2.'
  else if (hit[1] === 'apply' && !/deployment\.ya?ml\b/.test(s)) note = 'This simulation applies deployment.yaml: Deployment web with 3 replicas.'
  else if (hit[1] === 'ext' && !/shop\.example\.com/.test(s)) note = 'This simulation sends the request to https://shop.example.com.'
  return { sc, note }
}

export { SCENARIOS }
