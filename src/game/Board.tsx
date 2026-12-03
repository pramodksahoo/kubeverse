import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { LAY, route, type Mode } from './layout'
import { endpoints, SLOTS, type Pod, type Shift } from './shift'
import { NODE_NAME, type NodeId } from './trace'
import { reducedMotion } from './feedback'

const NODES = ['w1', 'w2'] as const

function Slab({ x, y, w, h, r = 18 }: { x: number; y: number; w: number; h: number; r?: number }) {
  return <><rect className="b-tile-side" x={x} y={y + 10} width={w} height={h} rx={r} /><rect className="b-tile-top" x={x} y={y} width={w} height={h} rx={r} /></>
}

export function Cube() {
  const h = 23, d = 13, w = 22.6, c = 11.5
  const P = (a: number[][]) => a.map(p => p.join(',')).join(' ')
  const st = { stroke: 'var(--bg)', strokeOpacity: 0.4, strokeWidth: 1, strokeLinejoin: 'round' as const }
  return <g className="cube">
    <polygon className="cl" points={P([[-w, c - h], [0, c - h + d], [0, c + d], [-w, c]])} {...st} />
    <polygon className="cr" points={P([[w, c - h], [0, c - h + d], [0, c + d], [w, c]])} {...st} />
    <polygon className="ct" points={P([[0, c - h - d], [w, c - h], [0, c - h + d], [-w, c - h]])} {...st} />
  </g>
}

function Station({ at, name, sub, icon, r, left }: { at: [number, number]; name: string; sub: string; icon: string; r: number; left: boolean }) {
  const [x, y] = at, tx = left ? x - r - 14 : x, ty = left ? y - 2 : y + r + 24, anc = left ? 'end' : 'middle'
  return <g className="stn" data-n={name}>
    <circle className="station-c" cx={x} cy={y} r={r} />
    <use href={'#i-' + icon} x={x - 11} y={y - 11} width={22} height={22} color="var(--ink)" stroke="currentColor" fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    <text className="b-t1" x={tx} y={ty} textAnchor={anc}>{name}</text>
    <text className="b-m2" x={tx} y={ty + 19} textAnchor={anc}>{sub}</text>
  </g>
}

export interface BoardLayers { tmp: SVGGElement | null; pkts: SVGGElement | null; fx: SVGGElement | null; svg: SVGSVGElement | null }

/** The cluster board. Everything drawn here is a projection of the shift state; packets are drawn into the layers by the Play screen. */
export function Board({ state, mode, picking, onPod, layers }: { state: Shift; mode: Mode; picking: boolean; onPod: (id: string) => void; layers: Ref<BoardLayers> }) {
  const L = LAY[mode], land = mode === 'land'
  const born = useRef(new Map<string, number>())
  const [ghosts, setGhosts] = useState<Pod[]>([])
  const prev = useRef<Pod[]>(state.pods)
  const now = Date.now()
  if (born.current.size === 0) state.pods.forEach(p => born.current.set(p.id, 0))
  state.pods.forEach(p => { if (!born.current.has(p.id)) born.current.set(p.id, now) })

  useEffect(() => {
    const gone = prev.current.filter(p => !state.pods.some(q => q.id === p.id))
    prev.current = state.pods
    if (!gone.length || reducedMotion()) return
    setGhosts(g => [...g, ...gone])
    const t = setTimeout(() => setGhosts(g => g.filter(x => !gone.includes(x))), 480)
    return () => clearTimeout(t)
  }, [state.pods])

  const svg = useRef<SVGSVGElement>(null), tmp = useRef<SVGGElement>(null), pkts = useRef<SVGGElement>(null), fx = useRef<SVGGElement>(null)
  useEffect(() => {
    const v: BoardLayers = { svg: svg.current, tmp: tmp.current, pkts: pkts.current, fx: fx.current }
    if (typeof layers === 'function') layers(v)
    else if (layers) (layers as { current: BoardLayers | null }).current = v
  })

  const eps = endpoints(state), next = eps.length ? state.rr % eps.length : -1
  const key = (id: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPod(id) } }

  const podG = (p: Pod, gone = false) => {
    const [x, y] = L.nodes[p.node].slots[p.slot] ?? L.nodes[p.node].slots[0]
    const dead = !state.nodes[p.node].hb
    const fresh = !gone && now - (born.current.get(p.id) ?? 0) < 650
    const label = `Pod ${p.name} on ${NODE_NAME[p.node]}, ${p.phase === 'Pending' ? 'Pending' : dead ? 'status unknown, node not reporting' : 'Running'}`
    return <g key={(gone ? 'x' : '') + p.id} transform={`translate(${x} ${y})`}>
      <g className={['pod', p.phase === 'Pending' ? 'pend' : '', dead && p.phase === 'Running' ? 'unk' : '', fresh ? 'new' : '', gone ? 'gone' : ''].filter(Boolean).join(' ')}
        data-id={p.id} tabIndex={gone ? -1 : 0} role="button" aria-label={label} aria-hidden={gone || undefined}
        onClick={gone ? undefined : () => onPod(p.id)} onKeyDown={gone ? undefined : key(p.id)}>
        <Cube />
        <circle className="badge-c" cx={25} cy={-22} r={9} />
        <text className="badge-t" x={25} y={-17.5}>{p.phase === 'Pending' ? '…' : dead ? '?' : '✓'}</text>
        <text className="b-m" x={0} y={48} textAnchor="middle">{p.name}</text>
        <rect x={-34} y={-34} width={68} height={96} fill="transparent" />
      </g>
    </g>
  }

  const c = L.ctrl
  return <svg id="board" ref={svg} className={picking ? 'pick-mode' : undefined} viewBox={`0 0 ${L.W} ${L.H}`} role="group"
    aria-label={`Cluster board: client, DNS and Service connected by rails to two worker nodes. ${state.pods.length} Pods. worker-01 ${state.nodes.w1.hb ? 'Ready' : 'NotReady'}, worker-02 ${state.nodes.w2.hb ? 'Ready' : 'NotReady'}.`}>
    <g className="tiles">
      <Slab x={c.x} y={c.y} w={c.w} h={c.h} r={16} />
      <text className="b-t1" x={c.x + 18} y={c.y + 34}>Control plane</text>
      <text className="b-t2" x={c.x + 18} y={c.y + 56}>{land ? 'API · scheduler · controllers' : 'API · scheduler'}</text>
      {['var(--ok)', 'var(--warn)', 'var(--k8s)'].map((f, i) => <circle key={i} className="cp-led" cx={c.x + 26 + i * 22} cy={c.y + c.h - 24} r={6} fill={f} />)}
      {NODES.map(n => {
        const N = L.nodes[n], t = N.tile, S = state.nodes[n]
        const hx = t.x + 22, hy = t.y + (land ? 38 : 36), py = land ? hy - 4 : hy + 14, px = land ? hx + 112 : hx
        const hbx = land ? t.x + t.w - 34 : t.x + t.w - 22, hby = t.y + 34
        const used = state.pods.filter(p => p.node === n).length
        const cap = S.hb ? `${used} of ${SLOTS} slots used${S.cordoned ? ' · cordoned' : ''}` : used ? `${land ? 'no heartbeat · ' : ''}${used} Pods unknown` : 'drained · no Pods left'
        return <g key={n} className={'node' + (S.hb ? '' : ' dead')} data-n={n}>
          <Slab x={t.x} y={t.y} w={t.w} h={t.h} />
          <text className="b-t1" x={hx} y={hy}>{NODE_NAME[n]}</text>
          <rect className="b-pill st" x={px} y={py - 14} width={land ? 196 : 122} height={26} rx={13} />
          <text className="b-stxt" x={px + 14} y={py + 4}>{(S.hb ? '✓ Ready' : '✕ NotReady') + (S.cordoned && land ? ' · cordoned' : '')}</text>
          <circle className="hb" cx={hbx} cy={hby} r={9} />
          <circle cx={hbx} cy={hby} r={5} fill="var(--ok)" opacity={S.hb ? 1 : 0} />
          <path d={`M${hbx - 12} ${hby} h24`} stroke="var(--bad)" strokeWidth={3} strokeLinecap="round" opacity={S.hb ? 0 : 1} />
          <text className="b-m2" x={hx} y={t.y + t.h - 18} fill={S.hb ? 'var(--muted)' : 'var(--bad)'}>{cap}</text>
        </g>
      })}
    </g>
    <g className="rails">
      {NODES.map(n => <g key={n}>
        <path className="b-rail" d={route(L, n, 3)} />
        {L.nodes[n].slots.map(([x, y], i) => <path key={i} className="b-slot" d={`M${x} ${y - 14} l24 14 l-24 14 l-24 -14z`} />)}
      </g>)}
      <path className="b-rail" d={`M${L.client[0]} ${L.client[1]} L${L.dns[0]} ${L.dns[1]} L${L.svc[0]} ${L.svc[1]}`} />
    </g>
    <g className="stations">
      <Station at={L.client} name="client" sub="curl" icon="monitor" r={20} left={L.lab === 'left'} />
      <Station at={L.dns} name="DNS" sub="CoreDNS" icon="book" r={17} left={L.lab === 'left'} />
      <Station at={L.svc} name="svc/web" sub="kube-proxy" icon="hub" r={24} left={L.lab === 'left'} />
    </g>
    {land && <g className="endp">
      <rect className="b-tile-top" x={30} y={364} width={372} height={134} rx={16} />
      <text className="b-t1" x={48} y={396}>svc/web endpoints</text>
      <text className="b-m2" x={384} y={396} textAnchor="end">next ▸</text>
      {eps.slice(0, 4).map((p, i) => {
        const dead = !state.nodes[p.node].hb, yy = 422 + i * 20
        return <g key={p.id}>
          <text className="b-m" x={48} y={yy} fill={i === next ? 'var(--gold-ink)' : 'var(--ink)'}>{(i === next ? '▸ ' : '\u00a0\u00a0') + p.name}</text>
          <text className="b-m2" x={180} y={yy} fill={dead ? 'var(--bad)' : 'var(--muted)'}>{NODE_NAME[p.node as NodeId] + (dead ? '  ✕' : '')}</text>
          <text className="b-m2" x={384} y={yy} textAnchor="end">{p.ip}</text>
        </g>
      })}
      {!eps.length && <text className="b-m2" x={48} y={430}>no ready endpoints</text>}
    </g>}
    <g className="pods">{state.pods.map(p => podG(p))}{ghosts.map(p => podG(p, true))}</g>
    <g ref={tmp} />
    <g ref={pkts} />
    <g ref={fx} />
  </svg>
}
