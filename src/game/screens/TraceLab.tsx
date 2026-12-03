import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../Icon'
import { Passport, TraceLine } from '../TraceLine'
import { HOPS, SAMPLE_TRACES, STATION_INFO, waterfall, type Trace } from '../trace'
import { useShift } from '../shiftStore'
import { reducedMotion, sfx } from '../feedback'
import { giveBadge } from '../award'

const key = (t: Trace) => (t.sample ? 's' : 'g') + t.id

function Row({ t, sel, onPick }: { t: Trace; sel: boolean; onPick: () => void }) {
  const parts = (t.ok ? [2, 0.4, 1, t.podMs, 2] : [2, 0.4, 1, 18]).filter(x => x > 0), sum = parts.reduce((a, b) => a + b, 0)
  return <li><button className={'tr-row' + (t.ok ? '' : ' bad') + (sel ? ' sel' : '')} aria-pressed={sel} onClick={onPick}>
    <span className="id"><span className="sr">{t.sample ? 'Sample request' : 'Request'} </span>{t.id}</span><span className="ti">{t.pod} · {t.nodeName}<span className="sr">, {t.ok ? `200 OK in ${t.total} ms` : 'timed out'}</span></span>
    <span className="mini" aria-hidden="true">{parts.map((x, i) => <i key={i} style={{ flex: x / sum * 100 }} />)}</span>
  </button></li>
}

export default function TraceLab() {
  const mine = useShift(s => s.shift.traces)
  const [cur, setCur] = useState<string | null>(null)
  const tr = [...mine, ...SAMPLE_TRACES].find(t => key(t) === cur) ?? mine[mine.length - 1] ?? SAMPLE_TRACES[3]
  const [p, setP] = useState(5)
  const [sel, setSel] = useState(4)
  const raf = useRef(0)

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const pick = (t: Trace) => { sfx('click'); cancelAnimationFrame(raf.current); setCur(key(t)); setP(5); setSel(4) }
  const play = () => {
    sfx('click'); cancelAnimationFrame(raf.current)
    const t0 = performance.now(), D = reducedMotion() ? 2500 : 5200
    let last = -1
    const f = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - t0) / D)), v = u * 5, i = Math.floor(v)
      setP(v)
      if (i !== last) { last = i; sfx('hop', i) }
      if (u < 1) raf.current = requestAnimationFrame(f)
    }
    raf.current = requestAnimationFrame(f)
  }
  const station = (i: number) => { setSel(i); giveBadge('tracer') }

  const I = STATION_INFO[sel], h = HOPS[sel], wf = waterfall(tr)
  const at = p >= 5 - 1e-6 ? 'end' : `hop ${Math.floor(p) + 1} of 6`

  return <main className="wrap screen" id="main" tabIndex={-1}>
    <div className="screen-h"><div><h1>Trace Lab</h1><p>Every request you sent on shift, replayed station by station. Scrub, compare and learn where the time went.</p></div></div>
    <div className="lab">
      <nav className="panel blist" aria-label="Traces">
        <h2>Your requests <span className="xpnum">{mine.length}</span></h2>
        {mine.length ? <ul className="plain">{mine.slice().reverse().map(t => <Row key={key(t)} t={t} sel={t === tr} onPick={() => pick(t)} />)}</ul>
          : <p className="faint lab-empty">None yet. <Link to="/play">Play Living Cluster</Link> and your requests show up here.</p>}
        <h2>Sample traces <span className="xpnum">{SAMPLE_TRACES.length}</span></h2>
        <ul className="plain">{SAMPLE_TRACES.map(t => <Row key={key(t)} t={t} sel={t === tr} onPick={() => pick(t)} />)}</ul>
      </nav>
      <section className="panel detail" aria-live="polite" aria-label="Trace detail">
        <h2>{tr.sample ? 'Sample ' : ''}Request #{tr.id} · {tr.ok ? '200 OK' : 'timed out'}</h2>
        <p className="sub">GET http://web → {tr.pod} on {tr.nodeName}{tr.ok ? ` in ${tr.total} ms` : ', no reply after 5000 ms'}</p>
        <TraceLine trace={tr} p={p} sel={sel} onPick={station} />
        <div className="scrub">
          <button className="btn sm" onClick={play}><Icon name="play" />Play</button>
          <input type="range" min={0} max={500} value={Math.round(p * 100)} aria-label="Scrub through the request" aria-valuetext={at}
            onChange={e => { cancelAnimationFrame(raf.current); setP(+e.target.value / 100) }} />
          <span className="xpnum" aria-hidden="true">{at}</span>
        </div>
        <div className="lab2">
          <div><div className="card-h">Where the time went</div>
            <div className="wf">{wf.map(r => <div key={r.name} className={'wf-r' + (r.fail ? ' fail' : '')}>
              <span>{r.name}</span><span className="b" aria-hidden="true"><i style={{ left: r.left + '%', width: r.width + '%' } as CSSProperties} /></span><span className="n">{r.ms < 1 ? '<1' : r.ms} ms</span>
            </div>)}</div></div>
          <Passport trace={tr} p={p} />
        </div>
        <div className="insp">
          <h3><Icon name={h.icon} />Station {sel + 1}: {sel === 4 ? tr.pod : h.name}</h3>
          <p>{I.what}</p>
          <div><div className="l">Look for it yourself</div><code>{I.cmd}</code></div>
          <div><div className="l">When it breaks</div><p>{I.fail}</p></div>
        </div>
      </section>
    </div>
  </main>
}
