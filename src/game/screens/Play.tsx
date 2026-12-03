import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Board, type BoardLayers } from '../Board'
import { arc, ctrlBottom, LAY, nodeTop, route, trunk, type Mode } from '../layout'
import { availability, CARDS, endpoints, finalState, hint, LEARNED, MISSION_ID, needsCall, run, STEPS, type Effect, type Frame, type Line, type Shift } from '../shift'
import { useShift } from '../shiftStore'
import { NODE_NAME, STATION_INFO, HOPS, type NodeId, type Trace } from '../trace'
import { Passport, TraceLine } from '../TraceLine'
import { Icon } from '../Icon'
import { burst, lightPath, popX, retrigger, ring, sleep, travel, type Anim } from '../anim'
import { confetti, reducedMotion, sfx } from '../feedback'
import { bumpQuest, gainXP, giveBadge } from '../award'
import { profileStore, recordStars } from '../profile'

/** Coach text: `code` and **bold** only, rendered without HTML injection. */
export function fmt(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part, i) =>
    part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>)
}

const INTRO: Line[] = [{ t: 'night-shift ~ prod  ·  3 Pods, 2 workers', c: 'm' }, { t: 'Type a command or tap a card. help lists them.', c: 'm' }]
const IDLE_CAP = 'Every request you send leaves a trail here, station by station. Tap a station to learn what it does.'
const SPEEDS = [['Slow-mo', 0.5], ['1×', 1], ['2×', 2.2]] as const
type Ask = { opts: { id: string; label: string }[]; done: (id: string | undefined) => void }

export default function Play() {
  const nav = useNavigate()
  const stored = useShift(s => s.shift)
  const saved = useShift(s => s.saved)
  const [view, setView] = useState<Shift>(stored)
  const [log, setLog] = useState<Line[]>(() => stored.sent + stored.q > 0 ? [...INTRO, { t: `Shift restored from this tab: objective ${Math.min(7, stored.q + 1)} of 7.`, c: 'm' }] : INTRO)
  const [trace, setTrace] = useState<Trace | null>(null)
  const [p, setP] = useState(0)
  const [sel, setSel] = useState(-1)
  const [reqTxt, setReqTxt] = useState<ReactNode>(<>No request yet. Send one with the <b>curl</b> card.</>)
  const [cap, setCap] = useState<{ n: ReactNode; bad?: boolean }>({ n: IDLE_CAP })
  const [mode, setMode] = useState<Mode>('land')
  const [speed, setSpeed] = useState(1)
  const [step, setStep] = useState(false)
  const [gateOpen, setGateOpen] = useState(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [pager, setPager] = useState(false)
  const [reveal, setReveal] = useState<{ good: boolean; text: string } | null>(null)
  const [flash, setFlash] = useState(0)
  const [hit, setHit] = useState(-1)
  const [talk, setTalk] = useState(0)
  const [modal, setModal] = useState<'win' | 'lose' | null>(stored.done ? 'win' : stored.over ? 'lose' : null)
  const [cmd, setCmd] = useState('')
  const [busy, setBusy] = useState(0)
  const gen = useRef(0)

  const layers = useRef<BoardLayers | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const sayRef = useRef<HTMLDivElement>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const ctl = useRef(new AbortController())
  const queue = useRef(Promise.resolve())
  const gateRes = useRef<(() => void) | null>(null)
  const live = useRef({ speed, step, mode })
  live.current = { speed, step, mode }
  const timers = useRef(new Set<number>())
  const later = (fn: () => void, ms: number) => { const t = window.setTimeout(() => { timers.current.delete(t); fn() }, ms); timers.current.add(t) }

  useEffect(() => {
    const c = new AbortController(), ts = timers.current
    ctl.current = c
    return () => { c.abort(); ts.forEach(clearTimeout); ts.clear() }
  }, [])
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const fit = () => setMode(el.clientWidth && el.clientWidth < 640 ? 'port' : 'land')
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { const l = logRef.current; if (l) l.scrollTop = l.scrollHeight }, [log])

  const anim = (signal: AbortSignal): Anim => ({ layers: () => layers.current, speed: () => live.current.speed, signal, reduced: reducedMotion })

  const gate = (signal: AbortSignal) => {
    if (!live.current.step || signal.aborted) return Promise.resolve()
    setGateOpen(true)
    return new Promise<void>(res => {
      const done = () => { gateRes.current = null; setGateOpen(false); signal.removeEventListener('abort', done); res() }
      gateRes.current = done
      signal.addEventListener('abort', done)
    })
  }

  async function sendRequest(a: Anim, e: Extract<Effect, { k: 'request' }>, s: Shift) {
    const L = LAY[live.current.mode], tr = e.trace, [t0, t1] = trunk(L)
    const at = L.nodes[tr.node].slots[e.slot]
    const pod = s.pods.find(x => x.name === tr.pod)
    setTrace(tr); setP(0); setSel(-1)
    setReqTxt(<>Request #{tr.id} · <b>GET http://web</b></>)
    setCap({ n: <><b>curl</b> builds the request. It only knows a name.</> })
    await gate(a.signal)
    retrigger(a, '[data-n="client"] .station-c', 'hot', 500); sfx('hop', 0)
    await travel(a, t0, 700, { onP: setP })
    retrigger(a, '[data-n="DNS"] .station-c', 'hot', 500); setP(1); sfx('hop', 1)
    setCap({ n: <><b>CoreDNS</b> answers: <span className="mono">web</span> is <span className="mono">10.96.0.12</span>, the Service's virtual IP.</> })
    await gate(a.signal)
    await travel(a, t1, 650, { onP: v => setP(1 + v) })
    retrigger(a, '[data-n="svc/web"] .station-c', 'hot', 500); setP(2); sfx('hop', 2)
    setCap({ n: <><b>Service web</b> is only an address. Nothing listens here; kube-proxy is about to act.</> })
    await gate(a.signal)
    await sleep(a, 240); setP(3); sfx('hop', 3)
    setCap({ n: <><b>kube-proxy</b> picks endpoint {e.pick + 1} of {e.eps}: <b>{tr.pod}</b>, and rewrites the destination to <span className="mono">{tr.ip}:8080</span>.</> })
    await gate(a.signal)
    const d = route(L, tr.node, e.slot)
    lightPath(a, d, 1700)
    await travel(a, d, 1100, { onP: v => setP(3 + v) })
    setP(4); sfx('hop', 4)
    if (tr.ok) {
      if (pod) retrigger(a, `[data-id="${pod.id}"]`, 'bump', 420)
      setCap({ n: <><b>{tr.pod}</b> on {tr.nodeName} handled it in <b>{tr.podMs} ms</b>.</> })
      await gate(a.signal)
      await sleep(a, 260)
      await travel(a, d, 700, { rev: true, color: 'var(--pk-ok)', onP: v => setP(4 + v * 0.5) })
      await travel(a, t1, 420, { rev: true, color: 'var(--pk-ok)', onP: v => setP(4.5 + v * 0.25) })
      await travel(a, t0, 520, { rev: true, color: 'var(--pk-ok)', onP: v => setP(4.75 + v * 0.25) })
      setP(5); sfx('ok'); burst(a, L.client, 'var(--pk-ok)')
      setCap({ n: <><b>200 OK</b> in {tr.total} ms. The reply retraces the rails, and the client never learns which Pod answered.</> })
    } else {
      const r = ring(a, at); sfx('bad')
      setCap({ bad: true, n: <><b>{tr.nodeName} has stopped answering.</b> The packet arrived and nothing came back. kube-proxy still lists this Pod because the node controller has not caught up.</> })
      await gate(a.signal)
      await sleep(a, 1500)
      r?.remove(); popX(a, at); burst(a, at, 'var(--pk-bad)'); setP(5)
      setCap({ bad: true, n: <><b>504 after 5000 ms.</b> The train died at <b>{tr.pod}</b> on {tr.nodeName}. A red cross at the Pod station means the request reached the Pod and no reply came back.</> })
    }
  }

  async function ctrlFlight(a: Anim, from: NodeId | null, to: NodeId) {
    const L = LAY[live.current.mode], c = ctrlBottom(L), legs: string[] = []
    if (from) legs.push(arc(nodeTop(L, from), c, -40))
    legs.push(arc(c, nodeTop(L, to), -40))
    for (const d of legs) {
      const ghost = layers.current?.tmp && !a.signal.aborted ? document.createElementNS('http://www.w3.org/2000/svg', 'path') : null
      if (ghost) { ghost.setAttribute('class', 'b-ctl'); ghost.setAttribute('d', d); ghost.style.opacity = '.7'; layers.current!.tmp!.appendChild(ghost) }
      await travel(a, d, 650, { color: 'var(--pk-ctl)' })
      ghost?.remove()
    }
  }

  async function playFx(a: Anim, e: Effect, s: Shift) {
    const L = LAY[live.current.mode]
    switch (e.k) {
      case 'request': return sendRequest(a, e, s)
      case 'ctrl': return ctrlFlight(a, e.from, e.to)
      case 'pause': return sleep(a, e.ms)
      case 'spawned': {
        const pod = s.pods.find(x => x.id === e.pod)
        if (pod) { retrigger(a, `[data-id="${pod.id}"]`, 'bump', 420); burst(a, L.nodes[pod.node].slots[pod.slot], 'var(--pk-ok)', 8) }
        sfx('pop'); return
      }
      case 'incident':
        setFlash(f => f + 1); setPager(true); sfx('alarm')
        later(() => setPager(false), 6000)
        return
      case 'heart': sfx('bad'); setFlash(f => f + 1); setHit(s.hearts); return
      case 'reveal': setReveal({ good: e.good, text: e.text }); later(() => setReveal(null), 2800); if (e.good) sfx('ok'); return
      case 'xp': gainXP(e.n, sayRef.current); return
      case 'badge': giveBadge(e.id); return
      case 'daily': bumpQuest(e.key); return
      case 'objective': sfx('ok'); setTalk(t => t + 1); return
      case 'drained': burst(a, nodeTop(L, e.node), 'var(--pk-ctl)', 14); return
      case 'clear': setLog([]); return
      case 'win':
        profileStore.set(pr => recordStars(pr, MISSION_ID, s.stars))
        sfx('win'); confetti(90); setModal('win'); return
      case 'lose': await sleep(a, 700); setModal('lose'); return
    }
  }

  async function apply(frames: Frame[], signal: AbortSignal) {
    const a = anim(signal)
    for (const f of frames) {
      setView(f.state)
      for (const e of f.fx) await playFx(a, e, f.state)
      if (f.log.length) setLog(l => [...l, ...f.log].slice(-300))
    }
  }

  const pickPod = (opts: Ask['opts'], signal: AbortSignal) => new Promise<string | undefined>(res => {
    if (signal.aborted) return res(undefined)
    const done = (id: string | undefined) => { signal.removeEventListener('abort', cancel); setAsk(null); res(id) }
    const cancel = () => done(undefined)
    signal.addEventListener('abort', cancel)
    sfx('pop')
    setAsk({ opts, done })
  })

  const submit = useCallback((input: string) => {
    const signal = ctl.current.signal
    setBusy(b => b + 1)
    const g = gen.current, done = () => { if (g === gen.current) setBusy(b => b - 1) }
    queue.current = queue.current.then(async () => {
      if (signal.aborted) return
      const cur = useShift.getState().shift
      let frames = run(cur, input)
      if (needsCall(cur) && frames.some(f => f.fx.some(e => e.k === 'request'))) {
        const call = await pickPod(endpoints(cur).map(x => ({ id: x.id, label: x.name })), signal)
        if (signal.aborted) return
        frames = run(cur, input, call)
      }
      useShift.getState().set(finalState(cur, frames))
      await apply(frames, signal)
    }).catch(err => { setLog(l => [...l, { t: 'internal error: ' + String(err), c: 'e' }]) }).finally(done)
  }, [])

  const useHint = () => {
    sfx('click')
    const signal = ctl.current.signal
    setBusy(b => b + 1)
    const g = gen.current, done = () => { if (g === gen.current) setBusy(b => b - 1) }
    queue.current = queue.current.then(async () => {
      const cur = useShift.getState().shift, frames = hint(cur)
      useShift.getState().set(finalState(cur, frames))
      await apply(frames, signal)
    }).finally(done)
  }

  const reset = () => {
    ctl.current.abort()
    ctl.current = new AbortController()
    queue.current = Promise.resolve()
    gen.current++
    setBusy(0)
    useShift.getState().reset()
    const s = useShift.getState().shift
    setView(s); setLog(INTRO); setTrace(null); setP(0); setSel(-1); setModal(null); setAsk(null); setPager(false); setGateOpen(false)
    setReqTxt(<>No request yet. Send one with the <b>curl</b> card.</>); setCap({ n: IDLE_CAP })
  }

  const onPod = (id: string) => {
    if (ask) { ask.done(id); return }
    const pod = view.pods.find(x => x.id === id)
    if (!pod) return
    const dead = !view.nodes[pod.node].hb
    setLog(l => [...l, { t: `pod/${pod.name}  node=${NODE_NAME[pod.node]}  ip=${pod.ip}  ${pod.phase === 'Pending' ? 'Pending' : dead ? 'Running (node not reporting)' : 'Running'}`, c: dead ? 'w' : 'm' }])
  }

  const pickStation = (i: number) => {
    setSel(i)
    const I = STATION_INFO[i]
    setCap({ n: <><b>{HOPS[i].name}.</b> {I.what} <span className="faint">Try it yourself:</span> <code className="k8s-ink">{I.cmd.split('\n')[0]}</code></> })
    giveBadge('tracer')
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); const v = cmd; setCmd(''); submit(v) }
  const avail = availability(view)
  const q = Math.min(view.q, STEPS.length - 1)
  const traces = view.traces.slice(-14)

  return <main className="wrap screen" id="main" tabIndex={-1}>
    <h1 className="sr">Play: Living Cluster night shift</h1>
    <div className="obj">
      <div className={'mascot' + (talk ? ' talk' : '')} key={talk} aria-hidden="true"><Icon name="helm" /></div>
      <div className="say" ref={sayRef}>
        <div className="k"><span>{view.q >= STEPS.length ? 'Shift complete' : `Objective ${view.q + 1} of ${STEPS.length} · ${STEPS[q].k}`}</span>
          <span className="pips" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i < view.q ? 'on' : i === view.q ? 'cur' : ''} />)}</span></div>
        <div className="t" aria-live="polite">{fmt(view.say)}</div>
      </div>
      <div className="hud">
        <div><span className="lab">Error budget</span><span className="hearts" role="img" aria-label={`${view.hearts} of 3 hearts left`}>
          {[0, 1, 2].map(i => <svg key={i + (i === hit ? '-hit' + flash : '')} viewBox="0 0 24 24" className={(i >= view.hearts ? 'lost' : '') + (i === hit ? ' hit' : '')} aria-hidden="true"><use href="#i-heart" /></svg>)}
        </span></div>
        <div className={'slo' + (avail < 70 ? ' low' : '')}><span className="lab">Availability <b>{avail}%</b></span>
          <div className="bar" role="progressbar" aria-label="Availability of the last 8 requests" aria-valuenow={avail} aria-valuemin={0} aria-valuemax={100}><i style={{ '--w': avail + '%' } as CSSProperties} /></div></div>
        <div><span className="lab">Combo</span><span className="combo">×{view.combo}</span></div>
        <button className="btn sm" onClick={useHint} disabled={view.done || view.over}><Icon name="bulb" />Hint <span className="xpnum">−5 XP</span></button>
      </div>
    </div>
    {!saved && <p className="note-warn" role="status">This tab cannot save the shift (storage is blocked or full). It keeps running, but a reload starts over.</p>}
    <div className="play-main">
      <div>
        <div className="board-card" ref={cardRef}>
          <div className="board-tools">
            <div className="tool-row">
              <div className="seg" role="group" aria-label="Packet speed">
                {SPEEDS.map(([label, v]) => <button key={label} aria-pressed={speed === v} onClick={() => setSpeed(v)}>{label}</button>)}
              </div>
              <button className="btn sm" aria-pressed={step} onClick={() => { const on = !step; setStep(on); if (on) giveBadge('step'); else gateRes.current?.() }}><Icon name="step" />Step each hop</button>
              {gateOpen && <button className="btn sm go nexthop" autoFocus onClick={() => { sfx('click'); gateRes.current?.() }}>Next hop<Icon name="step" /></button>}
            </div>
            <span className="chip">{view.sent} {view.sent === 1 ? 'request' : 'requests'}</span>
          </div>
          <Board state={view} mode={mode} picking={!!ask} onPod={onPod} layers={layers} />
          <div className={'flash' + (flash ? ' on' : '')} key={'f' + flash} aria-hidden="true" />
          {pager && <div className="pager" role="alert" onClick={() => setPager(false)}><Icon name="bell" /><div><b>Pager: web availability dropping</b><span>Customers report random timeouts. Something just changed on the board.</span></div></div>}
          {ask && <div className="call" role="group" aria-label="Call it">
            <b>Call it: which Pod answers next?</b>
            <p>Tap a Pod on the board or pick a name. A correct call earns +25 XP.</p>
            <div className="opts">{ask.opts.map((o, i) => <button key={o.id} autoFocus={i === 0} onClick={() => ask.done(o.id)}>{o.label}</button>)}</div>
          </div>}
          {reveal && <div className={'rev ' + (reveal.good ? 'good' : 'bad')} role="status">{reveal.text}</div>}
        </div>
        <section className="panel trace" aria-label="Packet trace">
          <div className="trace-h"><h2 className="h3">Packet trace</h2><span className="req">{reqTxt}</span></div>
          <div className="trace-body">
            <TraceLine trace={trace} p={p} sel={sel} onPick={pickStation} />
            <Passport trace={trace} p={p} />
          </div>
          <div className={'cap' + (cap.bad ? ' bad' : '')} aria-live="polite">{cap.n}</div>
          <div className="hist"><span className="lbl">Trains so far</span>
            {traces.map(t => <button key={t.id} className={(t.ok ? '' : 'bad') + (trace?.id === t.id ? ' sel' : '')} aria-label={`Replay request ${t.id}, ${t.ok ? 'succeeded' : 'timed out'}`}
              onClick={() => { setTrace(t); setP(5); setSel(-1); setReqTxt(<>Request #{t.id} · replay</>); setCap(t.ok ? { n: <><b>{t.pod}</b> on {t.nodeName} answered 200 in {t.total} ms.</> } : { bad: true, n: <><b>Timed out</b> at {t.pod} on {t.nodeName}.</> }) }}>{t.id}</button>)}
          </div>
        </section>
      </div>
      <div className="side-play">
        <section className="panel term" aria-label="Terminal" aria-busy={busy > 0}>
          <div className="term-h"><span>night-shift ~ prod</span><span className="xpnum">type or tap a card</span></div>
          <div id="log" ref={logRef} role="log" aria-live="polite" tabIndex={0} aria-label="Terminal output">{log.map((l, i) => <div key={i} className={l.c}>{l.t}</div>)}</div>
          <form className="cli" autoComplete="off" onSubmit={onSubmit}>
            <span aria-hidden="true">$</span>
            <input aria-label="Command" placeholder="kubectl get pods" spellCheck={false} autoCapitalize="off" value={cmd} onChange={e => setCmd(e.target.value)} />
            <button className="btn sm" type="submit">Run</button>
          </form>
        </section>
        <section aria-label="Command deck">
          <div className="deck-h">Command deck <span>tap to play a card</span></div>
          <div className="cards">{CARDS.map(c => <button key={c.id} className={'cc ' + (c.write ? 'wr' : 'rd') + (view.glow === c.id ? ' glow' : '')} onClick={() => { sfx('click'); submit(c.cmd) }}>
            <span className="k"><Icon name={c.write ? 'zap' : 'eye'} />{c.write ? 'changes the cluster' : 'reads'}</span><code>{c.cmd}</code><small>{c.desc}</small>
          </button>)}</div>
        </section>
      </div>
    </div>
    {modal === 'win' && <Modal title="Shift complete">
      <p className="sub">worker-01 is out of the rotation and traffic is flowing again.</p>
      <div className="bigstars" role="img" aria-label={`${view.stars} of 3 stars`}>{[0, 1, 2].map(i => <svg key={i} viewBox="0 0 24 24" className={i < view.stars ? 'on' : ''} style={{ '--d': 0.25 + i * 0.25 + 's' } as CSSProperties} aria-hidden="true"><use href="#i-star" /></svg>)}</div>
      <div className="crit">{([['Fix the outage', true], ['No hints used', view.hints === 0], ['Full error budget', view.heartsLost === 0]] as const).map(([t, ok]) => <div key={t} className={ok ? 'ok' : 'x'}><Icon name={ok ? 'check' : 'x'} />{t}<span className="sr">{ok ? ' (met)' : ' (missed)'}</span></div>)}</div>
      <div className="xps"><span className="tag gold">+{view.xpEarned} XP this shift</span><span className="tag ok">{view.callsOk} of {view.calls} calls correct</span><span className="tag k8s">{view.sent} requests traced</span></div>
      <div className="learned"><b>What you just learned</b><ul>{LEARNED.map(t => <li key={t}>{t}</li>)}</ul></div>
      <div className="macts">
        <button className="btn go lg" autoFocus onClick={() => nav('/')}>Next stop: back to the map</button>
        <Link className="btn" to="/trace"><Icon name="route" />Review traces</Link>
        <button className="btn ghost" onClick={reset}><Icon name="replay" />Replay</button>
      </div>
    </Modal>}
    {modal === 'lose' && <Modal title="Error budget spent">
      <p className="sub">Three costly moves in one shift. Real teams hold a postmortem for this. Here, you get another go.</p>
      <div className="learned"><b>Postmortem</b><ul><li>Never drain or scale away your only healthy capacity.</li><li>Read the trace line first: it showed exactly which node was dark.</li></ul></div>
      <div className="macts">
        <button className="btn go lg" autoFocus onClick={reset}><Icon name="replay" />Try the shift again</button>
        <button className="btn ghost" onClick={() => nav('/')}>Back to the map</button>
      </div>
    </Modal>}
  </main>
}

function Modal({ title, children }: { title: string; children: ReactNode }) {
  return <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="mcard"><h2 id="modal-title">{title}</h2>{children}</div></div>
}
