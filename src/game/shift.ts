/**
 * Night shift: the Play board model. Pure and deterministic.
 * `run` turns one command into frames. The UI applies each frame's state, plays its effects, then prints its log,
 * so every animation and every terminal line corresponds to a real state in this model.
 */
import type { BadgeId, DailyKey } from './profile'
import { makeTrace, NODE_NAME, type NodeId, type Trace } from './trace'

export interface Pod { id: string; name: string; node: NodeId; slot: number; ip: string; phase: 'Pending' | 'Running' }
export interface Shift {
  nodes: Record<NodeId, { hb: boolean; cordoned: boolean }>
  pods: Pod[]
  desired: number
  rr: number
  seq: number
  hashN: number
  hearts: number
  heartsLost: number
  hints: number
  hintLevel: number[]
  combo: number
  q: number
  f: { pods: boolean; curls: number; scaled: boolean; sawFail: boolean; diag: boolean; drained: boolean }
  recent: boolean[]
  sent: number
  okStreak: number
  traces: Trace[]
  xpEarned: number
  calls: number
  callsOk: number
  incident: boolean
  over: boolean
  done: boolean
  stars: number
  /** Card the last hint pointed at. */
  glow: string | null
  /** Coach line; `code` and **bold** are formatted by the UI. */
  say: string
}

export type Line = { t: string; c: 'c' | 'o' | 'm' | 'e' | 'g' | 'w' }
export type Effect =
  | { k: 'request'; trace: Trace; slot: number; eps: number; pick: number }
  | { k: 'ctrl'; from: NodeId | null; to: NodeId }
  | { k: 'pause'; ms: number }
  | { k: 'spawned'; pod: string }
  | { k: 'incident' }
  | { k: 'heart' }
  | { k: 'reveal'; good: boolean; text: string }
  | { k: 'xp'; n: number }
  | { k: 'badge'; id: BadgeId }
  | { k: 'daily'; key: DailyKey }
  | { k: 'objective' }
  | { k: 'drained'; node: NodeId }
  | { k: 'win' }
  | { k: 'lose' }
  | { k: 'clear' }
export interface Frame { state: Shift; fx: Effect[]; log: Line[] }

export const MISSION_ID = 'living-cluster'
const HASH = ['4glq', 'x7m2', 'k9d3', 'p2wz', 'r8vn', 't5hc', 'b3yf', 'm6js', 'c1qe', 'z4ud']
export const SLOTS = 4

export const STEPS = [
  { k: 'Look around', xp: 20, say: 'Roll call. List the Pods to see who is on shift and which worker they live on.', hints: ['Use a read-only command that lists Pods. Add -o wide to see the node column.', 'Play the card `kubectl get pods -o wide`.'], card: 'pods', praise: 'Three Pods on two workers. Notice that all of them say Running.' },
  { k: 'Call it', xp: 15, say: 'Send a request with `curl http://web`. Then send a second one, but call which Pod answers before it flies.', hints: ['curl sends one request through the Service. Watch which Pod it lands on, then do it again.', 'Play the curl card twice. Before the second one, tap a Pod on the board.'], card: 'curl', praise: 'Round-robin in action: the Service hands requests to its endpoints in turn.' },
  { k: 'Scale out', xp: 30, say: 'Traffic is growing. Scale the web Deployment to `4` replicas and watch the scheduler place the new Pod.', hints: ['kubectl scale changes the desired replica count of a Deployment.', '`kubectl scale deployment web --replicas=4`'], card: 'scale', praise: 'The scheduler put the new Pod on the least busy worker.' },
  { k: 'Incident', xp: 25, say: 'Pager! Customers see random timeouts. Send requests until one fails, then read the trace line to see where it died.', hints: ['Keep sending requests. Not every Pod is affected, so a few may succeed first.', 'Play the curl card until a train stops with a red cross at a Pod.'], card: 'curl', praise: 'The trace shows it: the packet reached the Pod and nothing came back.' },
  { k: 'Diagnose', xp: 30, say: 'Every Pod still says Running, yet requests die. Check the nodes. Who stopped reporting?', hints: ['Pods are fine on paper. Look one level up at the machines they run on.', '`kubectl get nodes`'], card: 'nodes', praise: 'worker-01 is NotReady. Its Pods look Running only because nobody has updated them yet.' },
  { k: 'Evacuate', xp: 50, say: 'Drain `worker-01` so its Pods move to a healthy node. Choose the right node.', hints: ['drain stops new Pods landing on a node and evicts the ones already there.', '`kubectl drain worker-01`'], card: 'drain', praise: 'Pods rescheduled onto worker-02 and the Service updated its endpoints.' },
  { k: 'Prove it', xp: 30, say: 'Send three requests in a row. All three must come back 200.', hints: ['A fix is only a fix when traffic proves it.', 'Play the curl card three times.'], card: 'curl', praise: '' },
] as const

export const CARDS = [
  { id: 'pods', cmd: 'kubectl get pods -o wide', write: false, desc: 'Pods and where they run' },
  { id: 'curl', cmd: 'curl http://web', write: false, desc: 'Send one request' },
  { id: 'nodes', cmd: 'kubectl get nodes', write: false, desc: 'Node health' },
  { id: 'ep', cmd: 'kubectl get endpoints web', write: false, desc: 'Where the Service sends traffic' },
  { id: 'desc', cmd: 'kubectl describe node worker-01', write: false, desc: 'Why a node is unhappy' },
  { id: 'scale', cmd: 'kubectl scale deployment web --replicas=4', write: true, desc: 'Run four copies' },
  { id: 'drain', cmd: 'kubectl drain worker-01', write: true, desc: 'Evict Pods, stop scheduling' },
  { id: 'drain2', cmd: 'kubectl drain worker-02', write: true, desc: 'Evict Pods from worker-02' },
] as const

const COND: ((s: Shift) => boolean)[] = [
  s => s.f.pods, s => s.f.curls >= 2, s => s.f.scaled, s => s.f.sawFail || s.f.drained,
  s => s.f.diag || s.f.drained, s => s.f.drained, s => s.okStreak >= 3,
]

export const LEARNED = ['A Service rotates requests across its endpoints.', 'A Pod can say Running while its node is gone.', 'Drain moves workloads. Cordon only stops new ones.']

export function freshShift(): Shift {
  const s: Shift = {
    nodes: { w1: { hb: true, cordoned: false }, w2: { hb: true, cordoned: false } },
    pods: [], desired: 3, rr: 0, seq: 0, hashN: 0, hearts: 3, heartsLost: 0, hints: 0, hintLevel: [], combo: 1, q: 0,
    f: { pods: false, curls: 0, scaled: false, sawFail: false, diag: false, drained: false },
    recent: [], sent: 0, okStreak: 0, traces: [], xpEarned: 0, calls: 0, callsOk: 0, incident: false, over: false, done: false, stars: 0,
    glow: null, say: STEPS[0].say,
  }
  const add = (node: NodeId, slot: number, ip: string) => s.pods.push({ id: 'p' + s.seq++, name: 'web-' + HASH[s.hashN++], node, slot, ip, phase: 'Running' })
  add('w1', 0, '10.244.1.7'); add('w1', 1, '10.244.1.8'); add('w2', 0, '10.244.2.4')
  return s
}

export const endpoints = (s: Shift) => s.pods.filter(p => p.phase === 'Running')
export const availability = (s: Shift) => (s.recent.length ? Math.round(s.recent.filter(Boolean).length / s.recent.length * 100) : 100)
const podsOn = (s: Shift, n: NodeId) => s.pods.filter(p => p.node === n).length

export function pickNode(s: Shift): NodeId | null {
  const ok = (['w1', 'w2'] as const).filter(n => s.nodes[n].hb && !s.nodes[n].cordoned && podsOn(s, n) < SLOTS)
  return [...ok].sort((a, b) => podsOn(s, a) - podsOn(s, b))[0] ?? null
}

/** True when the next curl should first ask the player to call which Pod answers. */
export const needsCall = (s: Shift) => s.q === 1 && s.f.curls === 1 && endpoints(s).length > 0 && !s.over && !s.done
export const nextEndpoint = (s: Shift) => { const e = endpoints(s); return e.length ? e[s.rr % e.length] : null }

const clone = (s: Shift): Shift => structuredClone(s)
const pad = (v: string | number, n: number) => String(v).padEnd(n)

/** Builder that records frames while mutating a working copy. */
class Tape {
  s: Shift
  frames: Frame[] = []
  private fx: Effect[] = []
  private log: Line[] = []
  constructor(s: Shift) { this.s = clone(s) }
  line(t: string, c: Line['c'] = 'o') { this.log.push({ t, c }); return this }
  effect(e: Effect) { this.fx.push(e); return this }
  /** Close the current frame with a snapshot of the state. */
  cut() {
    if (this.fx.length || this.log.length || !this.frames.length) this.frames.push({ state: clone(this.s), fx: this.fx, log: this.log })
    else this.frames[this.frames.length - 1].state = clone(this.s)
    this.fx = []; this.log = []
    return this
  }
  done() { this.cut(); return this.frames }
}

function newPod(s: Shift, node: NodeId): Pod {
  const used = s.pods.filter(p => p.node === node).map(p => p.slot)
  let slot = 0
  while (used.includes(slot)) slot++
  const p: Pod = { id: 'p' + s.seq, name: 'web-' + HASH[s.hashN++ % HASH.length], node, slot, ip: '10.244.' + (node === 'w1' ? 1 : 2) + '.' + (9 + s.seq), phase: 'Pending' }
  s.seq++
  s.pods.push(p)
  return p
}

function spawn(t: Tape, node: NodeId) {
  const p = newPod(t.s, node)
  t.cut().effect({ k: 'ctrl', from: null, to: node }).effect({ k: 'pause', ms: 260 }).cut()
  t.s.pods.find(x => x.id === p.id)!.phase = 'Running'
  t.effect({ k: 'spawned', pod: p.id }).cut()
}

function award(t: Tape, base: number) {
  const bonus = (t.s.combo - 1) * 5
  t.s.xpEarned += base + bonus
  t.effect({ k: 'xp', n: base + bonus })
  t.s.combo = Math.min(5, t.s.combo + 1)
}

function loseHeart(t: Tape, why: string) {
  t.s.hearts--; t.s.heartsLost++; t.s.combo = 1
  t.line('✕ ' + why, 'e').effect({ k: 'heart' })
  if (t.s.hearts <= 0) { t.s.over = true; t.effect({ k: 'lose' }) }
}

function advance(t: Tape) {
  while (t.s.q < STEPS.length && COND[t.s.q](t.s)) {
    const step = STEPS[t.s.q]
    award(t, step.xp)
    t.s.q++
    t.s.glow = null
    if (t.s.q < STEPS.length) t.s.say = (step.praise ? '**' + step.praise + '** ' : '') + STEPS[t.s.q].say
    t.effect({ k: 'objective' })
    if (t.s.q === 3 && !t.s.incident) {
      t.cut().effect({ k: 'pause', ms: 1400 }).cut()
      t.s.incident = true
      t.s.nodes.w1.hb = false
      t.s.rr = 0
      t.effect({ k: 'incident' }).line('⚠ ALERT  web availability below SLO', 'w')
    }
  }
  if (t.s.q >= STEPS.length && !t.s.done) win(t)
}

function win(t: Tape) {
  const s = t.s
  s.done = true
  s.stars = 1 + (s.hints === 0 ? 1 : 0) + (s.heartsLost === 0 ? 1 : 0)
  s.say = '**Shift complete.** worker-01 is out of the rotation and traffic is flowing again.'
  const bonus = s.stars * 25
  s.xpEarned += bonus
  t.cut().effect({ k: 'pause', ms: 900 }).effect({ k: 'xp', n: bonus })
  if (s.heartsLost === 0) t.effect({ k: 'badge', id: 'flawless' }).effect({ k: 'daily', key: 'flaw' })
  if (s.stars === 3) t.effect({ k: 'badge', id: 'stars' })
  t.effect({ k: 'win' })
}

function request(t: Tape, call?: string) {
  const s = t.s
  const eps = endpoints(s)
  if (!eps.length) {
    s.recent = [...s.recent, false].slice(-8); s.okStreak = 0
    t.line('curl: (7) Failed to connect to web port 80: no endpoints', 'e')
    return null
  }
  const pick = s.rr % eps.length
  const pod = eps[pick]
  s.rr++
  const ok = s.nodes[pod.node].hb
  const id = s.sent + 1
  const trace = makeTrace(id, pod, ok, s.traces.length)
  t.effect({ k: 'request', trace, slot: pod.slot, eps: eps.length, pick })
  if (s.sent === 0) t.effect({ k: 'badge', id: 'first' })
  t.effect({ k: 'daily', key: 'req' })
  s.sent++
  s.traces = [...s.traces, trace].slice(-40)
  if (ok) {
    t.line(`HTTP/1.1 200 OK  ·  served by ${pod.name} (${trace.nodeName})  ·  ${trace.total} ms`, 'g')
    s.okStreak++
  } else {
    t.line(`curl: (28) Operation timed out after 5000 ms  ·  last hop ${pod.name} (${trace.nodeName})`, 'e')
    s.okStreak = 0
    s.f.sawFail = true
  }
  s.recent = [...s.recent, ok].slice(-8)
  if (call) {
    s.calls++
    if (call === pod.id) {
      s.callsOk++; s.xpEarned += 25
      t.effect({ k: 'xp', n: 25 }).effect({ k: 'badge', id: 'oracle' }).effect({ k: 'daily', key: 'pred' }).effect({ k: 'reveal', good: true, text: 'Called it! +25 XP' })
    } else t.effect({ k: 'reveal', good: false, text: `It went to ${pod.name}. Requests rotate in order.` })
  }
  return trace
}

function drain(t: Tape, n: NodeId) {
  const s = t.s
  s.nodes[n].cordoned = true
  t.line(`node/${NODE_NAME[n]} cordoned`).cut()
  for (const v of s.pods.filter(p => p.node === n)) {
    t.line(`evicting pod ${v.name}`, 'm')
    t.s.pods = t.s.pods.filter(p => p.id !== v.id)
    t.cut().effect({ k: 'pause', ms: 200 })
    const target = pickNode(t.s)
    if (target) {
      t.effect({ k: 'ctrl', from: n, to: target })
      const p = newPod(t.s, target)
      t.cut().effect({ k: 'pause', ms: 260 }).cut()
      t.s.pods.find(x => x.id === p.id)!.phase = 'Running'
      t.line(`pod/${v.name} evicted → ${p.name} on ${NODE_NAME[target]}`).cut()
    } else t.line(`pod/${v.name} evicted, no node can take it`, 'w').cut()
  }
  t.line(`node/${NODE_NAME[n]} drained`, 'g').effect({ k: 'drained', node: n })
  t.s.f.drained = true
  t.effect({ k: 'badge', id: 'fire' })
}

const NODE_BY: Record<string, NodeId> = { 'worker-01': 'w1', 'worker-02': 'w2' }
export const HELP = 'curl http://web\nkubectl get pods|nodes|svc|endpoints|deployment [-o wide]\nkubectl describe node <name>\nkubectl scale deployment web --replicas=N\nkubectl drain|cordon <node>\nkubectl delete pod <name>\nhint · clear · help'

/** Hint: costs 5 XP and resets the combo. The last hint lights up the right card. */
export function hint(state: Shift): Frame[] {
  const t = new Tape(state)
  const s = t.s
  if (s.q >= STEPS.length || s.over) return []
  const step = STEPS[s.q], level = s.hintLevel[s.q] ?? 0
  s.hintLevel[s.q] = level + 1
  s.hints++; s.combo = 1
  if (level >= step.hints.length - 1) s.glow = step.card
  s.say = '**Hint:** ' + step.hints[Math.min(level, step.hints.length - 1)]
  t.effect({ k: 'xp', n: -5 })
  return t.done()
}

/** Run one command line. `call` is the Pod id the player predicted for this request, if any. */
export function run(state: Shift, raw: string, call?: string): Frame[] {
  const input = raw.trim().replace(/\s+/g, ' ')
  if (!input) return []
  const t = new Tape(state)
  const s = t.s
  t.line('$ ' + input, 'c').cut()
  if (s.over || s.done) { t.line('The shift is over. Use the buttons to continue.', 'm'); return t.done() }
  const w = input.split(' ')
  if (input === 'help') { t.line(HELP, 'm'); return t.done() }
  if (input === 'hint') return [...t.done(), ...hint(s)]
  if (input === 'clear') { t.effect({ k: 'clear' }); return t.done() }

  if (w[0] === 'curl') {
    const url = w.filter(x => !x.startsWith('-') && x !== 'curl')[0] ?? ''
    if (!/^(https?:\/\/)?web(:80)?(\/.*)?$/.test(url)) {
      t.line(`curl: (6) Could not resolve host: ${url.replace(/^https?:\/\//, '') || '(none)'}\nTry: curl http://web`, 'e')
      return t.done()
    }
    const asked = needsCall(state) ? call : undefined
    const tr = request(t, asked)
    s.f.curls++
    if (tr && s.q === 1 && s.f.curls === 1) s.say = `It landed on **${tr.pod}**. Send another one, and call the Pod before it flies.`
    t.cut()
    advance(t)
    return t.done()
  }
  if (w[0] !== 'kubectl') { t.line(`${w[0]}: command not found. Type help.`, 'e'); return t.done() }

  const a = w.slice(1), verb = a[0], kind = (a[1] ?? '').replace(/s$/, '')
  if (verb === 'get') {
    if (['pod', 'po'].includes(kind)) {
      const wide = a.includes('wide')
      t.line(pad('NAME', 10) + pad('READY', 6) + pad('STATUS', 9) + (wide ? 'NODE' : ''), 'm')
      s.pods.forEach(p => t.line(pad(p.name, 10) + pad(p.phase === 'Running' ? '1/1' : '0/1', 6) + pad(p.phase, 9) + (wide ? NODE_NAME[p.node] : '')))
      s.f.pods = true
      if (s.incident && s.pods.some(p => !s.nodes[p.node].hb)) t.line('Every Pod says Running. Status lags behind reality.', 'w')
      advance(t); return t.done()
    }
    if (['node', 'no'].includes(kind)) {
      t.line(pad('NAME', 11) + pad('STATUS', 26) + 'AGE', 'm')
      t.line(pad('control', 11) + pad('Ready', 26) + '41d')
      for (const n of ['w1', 'w2'] as const) {
        const st = (s.nodes[n].hb ? 'Ready' : 'NotReady') + (s.nodes[n].cordoned ? ',SchedulingDisabled' : '')
        t.line(pad(NODE_NAME[n], 11) + pad(st, 26) + '41d', s.nodes[n].hb ? 'o' : 'e')
      }
      if (s.incident) s.f.diag = true
      advance(t); return t.done()
    }
    if (['svc', 'service'].includes(kind)) { t.line(pad('NAME', 6) + pad('TYPE', 11) + pad('CLUSTER-IP', 12) + 'PORT', 'm').line(pad('web', 6) + pad('ClusterIP', 11) + pad('10.96.0.12', 12) + '80/TCP'); return t.done() }
    if (['endpoint', 'ep', 'endpointslice'].includes(kind)) {
      t.line('web endpoints (kube-proxy rotates through these):', 'm')
      const eps = endpoints(s)
      if (!eps.length) t.line('  <none>', 'w')
      eps.forEach(p => t.line(`  ${p.ip}:8080  ${NODE_NAME[p.node]}`, s.nodes[p.node].hb ? 'o' : 'w'))
      if (s.incident && eps.some(p => !s.nodes[p.node].hb)) t.line('Dead Pods are still listed. That is why only some requests fail.', 'w')
      return t.done()
    }
    if (['deploy', 'deployment'].includes(kind)) {
      const ready = endpoints(s).length
      t.line(pad('NAME', 6) + pad('READY', 8) + 'UP-TO-DATE', 'm').line(pad('web', 6) + pad(ready + '/' + s.desired, 8) + s.pods.length)
      return t.done()
    }
  }
  if (verb === 'describe' && kind === 'node') {
    const n = NODE_BY[a[2] ?? '']
    if (!n) { t.line(`Error: node "${a[2] ?? ''}" not found. Try worker-01.`, 'e'); return t.done() }
    const N = s.nodes[n]
    t.line(`Name:     ${NODE_NAME[n]}\nReady:    ${N.hb ? 'True' : 'Unknown'}\n` + (N.hb ? 'Message:  kubelet is posting ready status' : 'Reason:   NodeStatusUnknown\nMessage:  Kubelet stopped posting node status\nTaints:   node.kubernetes.io/unreachable:NoExecute') + (N.cordoned ? '\nUnschedulable: true' : '') + `\nPods:     ${podsOn(s, n)}`, N.hb ? 'o' : 'w')
    if (!N.hb) s.f.diag = true
    advance(t); return t.done()
  }
  if (verb === 'scale') {
    const m = input.match(/--replicas[= ](\d+)/)
    if (!/^scale (deployment|deploy)[ /]web\b/.test(a.join(' '))) { t.line('error: only deployment web exists in this shift. Try kubectl scale deployment web --replicas=4', 'e'); return t.done() }
    if (!m) { t.line('error: --replicas=N is required', 'e'); return t.done() }
    const n = +m[1]
    if (n === 0) { loseHeart(t, 'Scaling web to 0 is an outage you caused. Refused. −1 error budget.'); return t.done() }
    if (n > SLOTS) { t.line(`This cluster has room for ${SLOTS} web replicas.`, 'w'); return t.done() }
    const cur = s.pods.length
    s.desired = n
    if (n === cur) t.line(`deployment.apps/web already has ${n} replicas`, 'm')
    else t.line(`deployment.apps/web scaled to ${n}`)
    t.cut()
    for (let i = cur; i < n; i++) {
      const node = pickNode(t.s)
      if (!node) { t.line(`0/2 nodes are available for the new Pod. It stays Pending.`, 'w'); break }
      t.line(`scheduler: web → ${NODE_NAME[node]}`, 'm')
      spawn(t, node)
    }
    while (t.s.pods.length > n) { t.s.pods.pop(); t.cut().effect({ k: 'pause', ms: 300 }) }
    if (n === 4) t.s.f.scaled = true
    advance(t); return t.done()
  }
  if (verb === 'cordon' || verb === 'drain' || verb === 'uncordon') {
    const n = NODE_BY[a[1] ?? '']
    if (!n) { t.line(`error: node "${a[1] ?? ''}" not found. Try worker-01.`, 'e'); return t.done() }
    if (verb === 'uncordon') {
      s.nodes[n].cordoned = false
      t.line(`node/${NODE_NAME[n]} uncordoned`)
      if (!s.nodes[n].hb) t.line('It is still NotReady, so the scheduler will not place Pods there anyway.', 'w')
      return t.done()
    }
    if (!s.incident) { t.line(`${NODE_NAME[n]} is healthy. Draining a healthy node is how outages start. Nothing to do yet.`, 'w'); return t.done() }
    if (s.nodes[n].hb) { loseHeart(t, `Refused: ${NODE_NAME[n]} is your only healthy node. Draining it leaves web with 0 working Pods. −1 error budget.`); return t.done() }
    if (s.f.drained) { t.line(`node/${NODE_NAME[n]} is already drained`, 'm'); return t.done() }
    if (verb === 'cordon') {
      s.nodes[n].cordoned = true
      t.line(`node/${NODE_NAME[n]} cordoned`).line('Cordon only blocks new Pods. The ones already there keep receiving traffic. Try drain.', 'w')
      return t.done()
    }
    drain(t, n)
    advance(t); return t.done()
  }
  if (verb === 'delete' && kind === 'pod') {
    const p = s.pods.find(x => x.name === a[2])
    if (!p) { t.line(`Error: pod "${a[2] ?? ''}" not found`, 'e'); return t.done() }
    if (!s.nodes[p.node].hb) { t.line(`pod "${p.name}" deleted, but it is stuck Terminating: the kubelet on ${NODE_NAME[p.node]} cannot confirm. Drain the node instead.`, 'w'); return t.done() }
    s.pods = s.pods.filter(x => x.id !== p.id)
    t.line(`pod "${p.name}" deleted`).cut()
    const node = pickNode(t.s)
    if (node) { t.line('ReplicaSet: creating a replacement', 'm'); spawn(t, node) }
    return t.done()
  }
  t.line(`error: this shift does not support "${input}". Type help for the commands it understands.`, 'e')
  return t.done()
}

export const finalState = (state: Shift, frames: Frame[]) => (frames.length ? frames[frames.length - 1].state : state)
