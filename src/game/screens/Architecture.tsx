import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent as RKE } from 'react'
import { Icon } from '../Icon'
import { Cube } from '../Board'
import { reducedMotion, sfx, toast } from '../feedback'
import { matchCommand, readyCount, SCENARIOS, shownPhase, stateAt } from '../arch'
import { rpath } from '../layout'
import { AR, COMP, compName, EDGES, KINDS, NODE_NOS, NODES, podXY, RECTS } from '../../data/architecture/map'
import { INFO, INTERNALS } from '../../data/architecture/components'
import type { ClusterState, Flow, FlowKind, Pod, Scenario, Step } from '../../data/architecture/types'

const NS = 'http://www.w3.org/2000/svg'
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const D: Record<string, string> = Object.fromEntries(Object.values(EDGES).map(e => [e.id, rpath(e.pts, 14)]))

/** Port chips sit on the longest straight segment of each labelled connection. */
const CHIPS = Object.values(EDGES).filter(e => e.lab).map(e => {
  let best = 0, mid: [number, number, boolean] = [0, 0, false]
  for (let i = 0; i < e.pts.length - 1; i++) {
    const [a, b] = [e.pts[i], e.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l > best) { best = l; mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) < 1] }
  }
  const w = e.lab!.length * 6.9 + 14
  return { id: e.id, lab: e.lab!, x: mid[0], y: mid[1], w, rot: mid[2] && best > w }
})

const where = (id: string) => { const c = COMP[id]; return c.node ? NODES[c.node].name : c.g === 'cp' ? 'control plane' : 'outside the cluster' }
const neighbours = (id: string) => {
  const s = new Set<string>()
  for (const e of Object.values(EDGES)) { if (e.from === id && COMP[e.to]) s.add(e.to); if (e.to === id && COMP[e.from]) s.add(e.from) }
  return [...s]
}

function sleep(sig: AbortSignal, ms: number) {
  if (sig.aborted) return Promise.resolve()
  return new Promise<void>(res => {
    const t = setTimeout(done, ms)
    function done() { clearTimeout(t); sig.removeEventListener('abort', done); res() }
    sig.addEventListener('abort', done)
  })
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element) {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, String(attrs[k]))
  parent.appendChild(e)
  return e
}

/** One labelled packet along a connection. Resolves when it arrives or when the step is cancelled. */
function travel(layer: SVGGElement, f: Flow, speed: number, sig: AbortSignal) {
  if (sig.aborted) return Promise.resolve()
  const E = EDGES[f.e], pts = f.rev ? [...E.pts].reverse() : E.pts
  const path = svgEl('path', { d: rpath(pts, 14), fill: 'none' }, layer), L = path.getTotalLength()
  const chip = svgEl('g', { class: 'pk-chip k-' + f.k }, layer)
  const cr = svgEl('rect', { rx: 10, height: 21, y: -11 }, chip), ct = svgEl('text', { y: 4 }, chip)
  ct.textContent = f.l
  const bw = Math.max(40, f.l.length * 7.2 + 16)
  cr.setAttribute('width', String(bw)); cr.setAttribute('x', String(-bw / 2))
  const put = (q: DOMPoint) => chip.setAttribute('transform', `translate(${clamp(q.x, bw / 2 + 6, AR.W - bw / 2 - 6)} ${q.y < 40 ? q.y + 26 : q.y - 24})`)
  const dur = clamp(L * 2.6, 600, 1700) / speed
  if (reducedMotion()) {
    put(path.getPointAtLength(L / 2))
    return sleep(sig, Math.min(dur, 700)).then(() => { chip.remove(); path.remove() })
  }
  const grp = svgEl('g', { class: 'pkt-glow k-' + f.k, style: 'color:var(--kc)' }, layer)
  const trail = [0, 1, 2, 3, 4].map(i => svgEl('circle', { r: 7.5 - i, fill: 'currentColor', opacity: 0.5 - i * 0.09 }, grp))
  const head = svgEl('circle', { r: 8.5, fill: 'var(--panel)', stroke: 'currentColor', 'stroke-width': 4 }, grp)
  const at = (u: number) => path.getPointAtLength(L * clamp(u, 0, 1))
  const t0 = performance.now()
  return new Promise<void>(res => {
    let raf = 0
    const end = () => { cancelAnimationFrame(raf); sig.removeEventListener('abort', end); chip.remove(); path.remove(); grp.remove(); res() }
    sig.addEventListener('abort', end)
    const tick = (now: number) => {
      const u = clamp((now - t0) / dur, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, q = at(e)
      head.setAttribute('cx', String(q.x)); head.setAttribute('cy', String(q.y))
      trail.forEach((c, i) => { const z = at(e - (i + 1) * 0.03 * Math.min(1, 1200 / L)); c.setAttribute('cx', String(z.x)); c.setAttribute('cy', String(z.y)) })
      put(q)
      if (u < 1) raf = requestAnimationFrame(tick)
      else end()
    }
    raf = requestAnimationFrame(tick)
  })
}

type EdgeLit = Record<string, { on: boolean; k: FlowKind }>
interface View { i: number; done: boolean; S: ClusterState; edges: EdgeLit; xOn: number; xDone: number[]; busy: boolean; fresh: string[]; ghosts: Pod[] }
const fresh = (sc: Scenario): View => ({ i: -1, done: false, S: stateAt(sc, 0), edges: {}, xOn: -1, xDone: [], busy: false, fresh: [], ghosts: [] })

function CompBox({ id, sel, act, busy, down, onPick, onHover }: { id: string; sel: boolean; act: boolean; busy: boolean; down: boolean; onPick: () => void; onHover: (on: boolean) => void }) {
  const C = COMP[id], r = RECTS[id], big = r.h >= 84, mid = r.h >= 60 && r.h < 84
  const ir = big ? 18 : mid ? 15 : 12, fn = big ? 17 : mid ? 15.5 : 13.5, fs = big ? 13 : mid ? 12.5 : 11.5
  const kc = id === 'kubectl', cy = kc ? r.y + 34 : r.y + r.h / 2, tx = r.x + 14 + ir * 2 + 10, room = r.x + r.w - 10 - tx
  const fit = (t: string, z: number, k: number) => Math.max(9, Math.min(z, room / (t.length * k)))
  const key = (e: RKE) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick() } }
  const cls = ['ac', C.g, C.g === 'cp' ? 'cp' : '', kc ? 'kc' : '', act ? 'act' : '', busy ? 'busy' : '', sel ? 'sel' : '', down ? 'down' : ''].filter(Boolean).join(' ')
  return <><g className={cls} data-c={id} tabIndex={0} role="button" aria-pressed={sel} aria-describedby={`ac-${id}-d`}
    onClick={onPick} onKeyDown={key} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)} onFocus={() => onHover(true)} onBlur={() => onHover(false)}>
    <rect className="ac-r" x={r.x} y={r.y} width={r.w} height={r.h} rx={14} />
    <circle className="ac-i" cx={r.x + 14 + ir} cy={cy} r={ir} />
    <use href={'#i-' + C.ic} x={r.x + 14 + ir - ir * 0.55} y={cy - ir * 0.55} width={ir * 1.1} height={ir * 1.1} />
    <text className="nm" x={tx} y={kc ? cy + 1 : cy - 2} style={{ fontSize: fit(C.n, fn, 0.54) }}>{C.n}</text>
    <text className="sb" x={tx} y={kc ? r.y + 51 : cy + fs + 2} style={{ fontSize: fit(C.sub, fs, 0.62) }}>{C.sub}</text>
  </g><text id={`ac-${id}-d`} display="none">{where(id)}{down ? ', not reporting' : ''}</text></>
}

function PodG({ p, S, isNew, gone }: { p: Pod; S: ClusterState; isNew: boolean; gone: boolean }) {
  const [x, y] = podXY(p.node!, p.slot!), ph = shownPhase(S, p)
  const pend = p.phase === 'Scheduled' || p.phase === 'Creating' || p.phase === 'Pending'
  const cls = ['pod', pend ? 'pend' : '', p.phase === 'Terminating' ? 'bad' : '', ph === 'Unknown' ? 'unk' : '', isNew ? 'new' : '', gone ? 'gone' : ''].filter(Boolean).join(' ')
  return <g transform={`translate(${x} ${y}) scale(.8)`}>
    <g className={cls} data-n={p.name}>
      <title>{`${p.name} · ${ph}${p.ip ? ' · ' + p.ip : ''}`}</title>
      <Cube />
      <circle className="badge-c" cx={24} cy={-20} r={8} />
      <text className="badge-t" x={24} y={-15.5} style={{ fontSize: 11 }}>{pend ? '…' : p.phase === 'Terminating' ? '✕' : ph === 'Unknown' ? '?' : '✓'}</text>
      <text className="b-m2" x={0} y={36} textAnchor="middle" style={{ fontSize: 12 }}>{p.name.slice(4)}</text>
    </g>
  </g>
}

export default function Architecture() {
  const [sc, setSc] = useState<Scenario>(SCENARIOS[0])
  const [v, setV] = useState<View>(() => fresh(SCENARIOS[0]))
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [lens, setLens] = useState<'all' | 'c' | 'n'>('all')
  const [labels, setLabels] = useState(true)
  const [sel, setSel] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [deep, setDeep] = useState(false)
  const [cmd, setCmd] = useState(SCENARIOS[0].cmd)
  const [note, setNote] = useState('')
  const ctrl = useRef(new AbortController())
  const playRef = useRef(false), speedRef = useRef(1), scRef = useRef(sc)
  const side = useRef<HTMLElement>(null)
  const pkts = useRef<SVGGElement>(null), scroller = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null)
  const praised = useRef(false)
  speedRef.current = speed

  const cancel = () => { ctrl.current.abort(); ctrl.current = new AbortController(); return ctrl.current.signal }
  const setPlay = (on: boolean) => { playRef.current = on; setPlaying(on) }

  const focusScroll = (id: string | undefined) => {
    const el = scroller.current, s = svg.current
    if (!id || !el || !s || el.scrollWidth <= el.clientWidth + 4) return
    const r = RECTS[id], k = s.clientWidth / AR.W
    el.scrollTo({ left: Math.max(0, (r.x + r.w / 2) * k - el.clientWidth / 2), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  const playStep = useCallback(async (s: Scenario, i: number): Promise<void> => {
    const sig = cancel(), st: Step = s.steps[i], N = s.steps.length
    const before = stateAt(s, i)
    before.hot = []
    setV({ i, done: false, S: before, edges: {}, xOn: -1, xDone: [], busy: true, fresh: [], ghosts: [] })
    focusScroll(st.act[0])
    const spd = () => speedRef.current
    const internals = (async () => {
      if (!st.x) return
      const done: number[] = []
      for (const k of st.x.hl) {
        if (sig.aborted) return
        setV(p => ({ ...p, xOn: k, xDone: [...done] })); sfx('hop', k)
        await sleep(sig, (st.fl.length ? 560 : 760) / spd())
        done.push(k)
      }
      if (!sig.aborted) setV(p => ({ ...p, xOn: -1, xDone: [...done] }))
    })()
    for (let a = 0; a < st.fl.length;) {
      let b = a + 1
      while (b < st.fl.length && st.fl[b].par) b++
      const grp = st.fl.slice(a, b)
      setV(p => { const edges = { ...p.edges }; for (const f of grp) edges[f.e] = { on: true, k: f.k }; return { ...p, edges } })
      await Promise.all(grp.map(f => pkts.current ? travel(pkts.current, f, spd(), sig).then(() => {
        if (sig.aborted || f.rev || !/^(rp|cp)\d_\d$/.test(f.e)) return
        const pod = before.pods.find(p => p.node === +f.e[2] && p.slot === +f.e[4])
        const g = pod && svg.current?.querySelector(`.pod[data-n="${pod.name}"]`)
        if (g) { g.classList.add('bump'); void sleep(sig, 420).then(() => g.classList.remove('bump')) }
      }) : Promise.resolve()))
      if (sig.aborted) return
      setV(p => { const edges = { ...p.edges }; for (const f of grp) edges[f.e] = { on: false, k: f.k }; return { ...p, edges } })
      a = b
    }
    await internals
    if (sig.aborted) return
    if (!st.fl.length && !st.x) await sleep(sig, 900 / spd())
    if (sig.aborted) return
    const after = stateAt(s, i + 1), was = new Set(before.pods.map(p => p.name)), now = new Set(after.pods.map(p => p.name))
    setV(p => ({ ...p, S: after, busy: false, done: true, fresh: after.pods.filter(x => !was.has(x.name)).map(x => x.name), ghosts: before.pods.filter(x => x.node !== null && !now.has(x.name)) }))
    if (!playRef.current) return
    await sleep(sig, 1100 / spd())
    if (sig.aborted || !playRef.current) return
    if (i + 1 < N) return playStep(s, i + 1)
    setPlay(false)
    if (s.id === 'apply' && !praised.current) { praised.current = true; toast('Nicely traced. Try the next scenario above.') }
  }, [])

  // Hold the panel at its tallest height in this scenario: if the page shrinks, the browser
  // clamps scroll and the step controls jump under the pointer.
  useLayoutEffect(() => {
    const el = side.current
    if (el) el.style.minHeight = Math.max(el.offsetHeight, parseFloat(el.style.minHeight) || 0) + 'px'
  })

  const load = useCallback((s: Scenario, play: boolean) => {
    const sig = cancel()
    scRef.current = s
    if (side.current) side.current.style.minHeight = ''
    setSc(s); setV(fresh(s)); setPlay(play)
    if (play) void sleep(sig, reducedMotion() ? 100 : 700).then(() => { if (!sig.aborted && playRef.current) void playStep(s, 0) })
  }, [playStep])

  const go = useCallback((i: number) => {
    const s = scRef.current
    if (i < 0 || i >= s.steps.length) return
    setPlay(false); void playStep(s, i)
  }, [playStep])

  const vRef = useRef(v)
  vRef.current = v
  const back = useCallback(() => { const cur = vRef.current.i; if (cur <= 0) load(scRef.current, false); else go(cur - 1) }, [go, load])
  const toggle = useCallback(() => {
    const s = scRef.current, { i, done } = vRef.current, N = s.steps.length
    if (playRef.current) { setPlay(false); return }
    if (i < 0 || (done && i >= N - 1)) { load(s, true); return }
    setPlay(true)
    if (done) void playStep(s, i + 1)
  }, [load, playStep])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const t = e.target as Element | null
      if (t?.closest('input,textarea,select,[contenteditable="true"]')) return
      if (e.key === 'ArrowRight') { e.preventDefault(); sfx('click'); go(vRef.current.i + 1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); sfx('click'); back() }
      else if (e.key === ' ' && !t?.closest('button,summary,a,[role="button"]')) { e.preventDefault(); toggle() }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [go, back, toggle])
  useEffect(() => () => ctrl.current.abort(), [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const m = matchCommand(cmd)
    if (!m) { setNote(cmd.trim() ? 'That command is not part of this simulation. Pick one of the scenario cards below, or type one of their commands.' : 'Type a kubectl command first, for example kubectl get pods.'); sfx('bad'); return }
    setNote(m.note ?? ''); setCmd(m.sc.cmd); sfx('click'); load(m.sc, true)
  }
  const pick = (id: string) => { sfx('click'); setSel(s => (s === id ? null : id)) }

  const { i, S, done } = v, N = sc.steps.length, st = i >= 0 ? sc.steps[i] : null
  const act = st ? new Set(st.act) : new Set<string>()
  const lit = sel ?? hover
  const shown = `$ ${sc.cmd}`
  const placed = S.pods.filter(p => p.node !== null)

  return <main className="wrap screen" id="main" tabIndex={-1}>
    <div className="hd"><div><h1>Inside the cluster</h1><p>Run a command and watch what really happens. Every arrow is a real connection: who asks, who answers, who watches, and where packets travel from the control plane or the internet to a Pod.</p></div></div>

    <section className="panel ar-cmd" aria-label="Command">
      <form className="ar-form" onSubmit={submit} autoComplete="off">
        <span aria-hidden="true">$</span>
        <input aria-label="kubectl command" value={cmd} onChange={e => setCmd(e.target.value)} placeholder="kubectl apply -f deployment.yaml" spellCheck={false} autoCapitalize="off" />
        <button className="btn go sm" type="submit"><Icon name="play" />Run</button>
      </form>
      <p className="ar-note" role="status">{note}</p>
      <div className="ar-scn" role="group" aria-label="Scenarios">
        {SCENARIOS.map(s => <button key={s.id} className={'scn' + (s.cls ? ' scn-' + s.cls : '')} aria-pressed={s.id === sc.id} onClick={() => { sfx('click'); setNote(''); setCmd(s.cmd); load(s, true) }}>
          <span className="si"><Icon name={s.ic} /></span><b>{s.title}</b><code>{s.cmd}</code>
        </button>)}
      </div>
    </section>

    <div className="ar-main">
      <section className="panel ar-stage" aria-label="Architecture map">
        <div className="ar-tools">
          <span className="ar-lab" aria-hidden="true">Show</span>
          <div className="seg" role="group" aria-label="Connection lens">
            {([['all', 'Everything'], ['c', 'Control plane'], ['n', 'Network']] as const).map(([k, t]) => <button key={k} aria-pressed={lens === k} onClick={() => setLens(k)}>{t}</button>)}
          </div>
          <button className="btn sm" aria-pressed={labels} onClick={() => setLabels(x => !x)}>Ports and protocols</button>
          <span className="ar-lab ar-hint">Click a component to inspect</span>
        </div>
        <div className="ar-scroll" ref={scroller}>
          <svg id="arSvg" ref={svg} viewBox={`0 0 ${AR.W} ${AR.H}`} className={[lens !== 'all' ? 'lens-' + lens : '', labels ? '' : 'no-lab'].filter(Boolean).join(' ') || undefined}
            role="group" aria-labelledby="arT" aria-describedby="arD">
            <title id="arT">Kubernetes architecture map</title>
            <desc id="arD">{`Control plane with kube-apiserver at the centre, connected to etcd, the scheduler and the controller manager, which never talk to each other. Two worker nodes each run a kubelet, kube-proxy, containerd and a CNI plugin. kubectl, a load balancer and an internet user sit outside. ${placed.length} Pods placed. ${NODE_NOS.map(n => `${NODES[n].name} ${S.down[n] ? 'not reporting' : 'Ready'}`).join(', ')}.`}</desc>
            <g aria-hidden="true">
              <g className="ar-g" style={{ ['--ca' as string]: 'var(--k8s)' }}>
                <rect className="grp-r" x={240} y={20} width={470} height={440} rx={22} />
                <text className="grp-t" x={258} y={48}>Control plane</text><text className="grp-s" x={694} y={48} textAnchor="end">decides what should run</text>
              </g>
              {NODE_NOS.map(n => <g key={n} className="ar-g" style={{ ['--ca' as string]: 'var(--c-watch)' }}>
                <rect className={'grp-r' + (S.down[n] ? ' down' : '')} x={780} y={NODES[n].y} width={310} height={310} rx={22} />
                <text className="grp-t" x={798} y={NODES[n].y + 28}>Worker node {n}</text><text className="grp-s" x={1074} y={NODES[n].y + 28} textAnchor="end">{S.down[n] ? 'not reporting' : NODES[n].name}</text>
              </g>)}
              {([[30, 34, 'Your machine'], [30, 424, 'Outside the cluster']] as const).map(([x, y, t]) => <g key={t} className="ar-g" style={{ ['--ca' as string]: 'var(--argo)' }}><text className="grp-t" x={x} y={y} style={{ fontSize: 13.5 }}>{t}</text></g>)}
              {NODE_NOS.map(n => { const t = RECTS['tray' + n]; return <rect key={n} className="tray" x={t.x} y={t.y} width={t.w} height={t.h} rx={14} /> })}
              <g className="edges">{Object.values(EDGES).map(e => {
                const l = v.edges[e.id], hl = !!lit && (e.from === lit || e.to === lit)
                return <path key={e.id} className={['ae', 'g-' + e.g, hl ? 'hl' : '', l ? (l.on ? 'on' : 'lit') + ' k-' + l.k : ''].filter(Boolean).join(' ')} d={D[e.id]} data-e={e.id}>
                  <title>{`${compName(e.from)} ↔ ${compName(e.to)}${e.lab ? ' · ' + e.lab : ''}`}</title>
                </path>
              })}</g>
              <g className="labels">{CHIPS.map(c => <g key={c.id} className="el" data-e={c.id}><g transform={`translate(${c.x} ${c.y})${c.rot ? ' rotate(-90)' : ''}`}>
                <rect x={-c.w / 2} y={-10} width={c.w} height={20} rx={10} /><text x={0} y={4}>{c.lab}</text>
              </g></g>)}</g>
            </g>
            <g className="comps">{Object.keys(COMP).map(id => <CompBox key={id} id={id} sel={sel === id} act={act.has(id)} busy={act.has(id) && v.busy} down={!!COMP[id].node && S.down[COMP[id].node!]} onPick={() => pick(id)} onHover={on => setHover(h => (on ? id : h === id ? null : h))} />)}</g>
            <text className="cmdtxt" x={44} y={140} style={{ fontSize: 11.5 }} aria-hidden="true">{shown.length > 26 ? shown.slice(0, 25) + '…' : shown}</text>
            <g className="pods" aria-hidden="true">
              {placed.map(p => <PodG key={p.name} p={p} S={S} isNew={v.fresh.includes(p.name)} gone={false} />)}
              {v.ghosts.filter(g => !placed.some(p => p.name === g.name)).map(p => <PodG key={'x' + p.name} p={p} S={S} isNew={false} gone />)}
            </g>
            <g className="pkts" ref={pkts} aria-hidden="true" />
          </svg>
        </div>
        <ul className="ar-legend" aria-label="Legend">{KINDS.map(([k, l]) => <li key={k} className={'k-' + k}><i aria-hidden="true" />{l}</li>)}</ul>
        <div className="ar-ctl">
          <button className="btn sm" aria-label="Previous step" onClick={() => { sfx('click'); back() }}><Icon name="step" className="ic flip" /></button>
          <button className="btn go sm ar-play" onClick={() => { sfx('click'); toggle() }}><Icon name={playing ? 'x' : 'play'} /><span>{playing ? 'Pause' : i >= 0 && done && i === N - 1 ? 'Replay' : 'Play'}</span></button>
          <button className="btn sm" aria-label="Next step" onClick={() => { sfx('click'); go(i + 1) }} disabled={i >= N - 1}><Icon name="step" /></button>
          <div className="ar-dots" role="group" aria-label="Steps">
            {sc.steps.map((s, k) => <button key={k} className={k < i || (k === i && done) ? 'on' + (k === i ? ' cur' : '') : k === i ? 'cur' : ''} aria-current={k === i ? 'step' : undefined} aria-label={`Step ${k + 1}: ${s.t}`} title={`${k + 1}. ${s.t}`} onClick={() => { sfx('click'); go(k) }} />)}
          </div>
          <span className="ar-count" aria-live="off">{i < 0 ? `${N} steps` : `${i + 1} / ${N}`}</span>
          <div className="seg" role="group" aria-label="Speed">
            {([[0.6, 'Slow'], [1, '1×'], [2, '2×']] as const).map(([x, t]) => <button key={x} aria-pressed={speed === x} onClick={() => setSpeed(x)}>{t}</button>)}
          </div>
        </div>
      </section>

      <aside className="ar-side" aria-label="Explanation" ref={side}>
        <section className="panel ar-card" aria-live="polite" aria-label="Narrator">
          {!st ? <>
            <div className="ar-n"><span>{sc.title}</span><span>{N} steps</span></div>
            <h2>{sc.cmd}</h2>
            <p>{sc.desc}. Press <b>Play</b> to watch it run, or step through with the arrow keys. The narration, the inside view and the cluster state follow along.</p>
          </> : <>
            <div className="ar-n"><span>Step {i + 1} of {N}</span><span>{sc.title}</span></div>
            <h2>{st.t}</h2>
            <p>{st.say}</p>
            {st.pl && <div className="pl">{st.pl}</div>}
            {st.deep && <details open={deep} onToggle={e => setDeep((e.currentTarget as HTMLDetailsElement).open)}><summary>Under the hood</summary><p>{st.deep}</p></details>}
          </>}
        </section>

        <section className="panel ar-card" aria-label="Inside the component">
          {!st?.x ? <>
            <div className="h"><span>Inside the component</span></div>
            <p className="ar-small">{st ? 'No component is doing internal work in this step. The story is in the connections.' : 'When a component does real work, its internal stages appear here and light up in order.'}</p>
          </> : (() => {
            const x = st.x, list = INTERNALS[x.c], cid = COMP[x.c + (x.n ?? '')] ? x.c + (x.n ?? '') : x.c
            return <>
              <div className="h"><span>Inside {compName(cid)}</span><span className="xpnum">{list.length} stages</span></div>
              <ol className="xr">{list.map(([nm, d], k) => {
                const used = x.hl.includes(k), on = v.xOn === k, ok = v.xDone.includes(k) || (done && used)
                return <li key={k} className={'xs' + (on ? ' on' : ok ? ' done' : '')} style={used ? undefined : { opacity: 0.4 }} aria-current={on ? 'step' : undefined}>
                  <span className="no" aria-hidden="true">{k + 1}</span><div><b>{nm}</b>{d && <span>{d}</span>}<span className="sr">{on ? ' (running now)' : ok ? ' (done)' : used ? ' (next)' : ' (not used in this step)'}</span></div>
                </li>
              })}</ol>
            </>
          })()}
        </section>

        <section className="panel ar-card" aria-label="Cluster state">
          <div className="h"><span>Cluster state</span><span className="xpnum">what the API server holds</span></div>
          <div className="ar-sub">etcd keys</div>
          <ul className="ar-keys" tabIndex={0} aria-label="etcd keys">{S.keys.map(k => <li key={k} className={S.hot.includes(k) ? 'hot' : undefined}>{k.replace('/registry/', '')}{S.hot.includes(k) && <span className="sr"> (just written)</span>}</li>)}</ul>
          <table className="ptab"><caption className="sr">Pods</caption><thead><tr><th>Pod</th><th>Node</th><th>Phase</th></tr></thead><tbody>
            {S.pods.length ? S.pods.map(p => { const ph = shownPhase(S, p); return <tr key={p.name}><td>{p.name}</td><td>{p.node ? NODES[p.node].name : 'none yet'}</td><td><span className={'ph ' + ph}>{ph}</span></td></tr> })
              : <tr><td colSpan={3} className="ar-small">No Pods yet</td></tr>}
          </tbody></table>
          <p className="ar-small ar-dep">Deployment <b>web</b>: wants {S.desired}, ready {readyCount(S)}</p>
        </section>

        <section className="panel ar-card" aria-label="Inspector">
          {!sel ? <>
            <div className="h"><span>Inspector</span></div>
            <p className="ar-small">Click any component on the map to see what it does, which ports it uses and what breaks if it stops. Its connections light up in gold.</p>
          </> : <>
            <div className="h"><span>{compName(sel)}</span><button className="btn sm ghost" onClick={() => setSel(null)}>Clear</button></div>
            <p className="ar-small">{INFO[COMP[sel].t].role}</p>
            <dl className="kv"><dt>Port</dt><dd>{INFO[COMP[sel].t].port}</dd><dt>If it fails</dt><dd>{INFO[COMP[sel].t].fail}</dd></dl>
            <div className="ar-sub">Connected to</div>
            <div className="cn">{neighbours(sel).length ? neighbours(sel).map(n => <button key={n} onClick={() => { sfx('click'); setSel(n) }}>{compName(n)}</button>) : <span className="ar-small">Pod network only</span>}</div>
          </>}
        </section>
      </aside>
    </div>
  </main>
}
