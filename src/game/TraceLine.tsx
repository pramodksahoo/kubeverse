import type { CSSProperties } from 'react'
import { Icon } from './Icon'
import { HOPS, hopLabel, hopTime, passport, type Trace } from './trace'

const EPS = 1e-6

/** Six-station metro of one request. `p` is progress from 0 (client) to 5 (reply received). */
export function TraceLine({ trace, p, sel, onPick }: { trace: Trace | null; p: number; sel: number; onPick?: (i: number) => void }) {
  const bad = !!trace && !trace.ok, done = p >= 5 - EPS
  return <div className="tl-wrap"><ol className="tl" aria-label="Request path">
    {HOPS.map((h, i) => {
      const on = !!trace && p >= i - EPS
      const failing = bad && (i === 4 || i === 5) && on
      const fail = !!(on && bad && (i === 4 || (i === 5 && done)))
      const cls = ['st', on && !(bad && i >= 4) ? 'on' : '', fail ? 'fail' : '', on && Math.floor(p + EPS) === i && !done ? 'cur' : '', i === sel ? 'sel' : ''].filter(Boolean).join(' ')
      const { name, sub } = hopLabel(trace, i)
      const state = !trace ? 'waiting for a request' : fail ? 'failed' : on ? 'reached' : 'not reached yet'
      const fill = bad && i === 4 ? 0 : Math.min(1, Math.max(0, p - i)) * 100
      return <li key={i} style={{ display: 'contents' }}>
        <button type="button" className={cls} aria-pressed={i === sel} onClick={() => onPick?.(i)} >
          <div className="nd"><Icon name={failing ? 'x' : h.icon} /></div>
          <div className="tx"><span className="nm"><span className="sr">Station {i + 1}: </span>{name}</span><span className="sb">{sub}</span><span className="ms">{on ? hopTime(trace, i) : ''}</span><span className="sr">, {state}</span></div>
          {i < 5 && <span className={'sg' + (bad && i === 4 ? ' dead' : '')} style={{ '--fill': fill + '%' } as CSSProperties}><i /></span>}
        </button>
      </li>
    })}
  </ol></div>
}

export function Passport({ trace, p, className = 'pass' }: { trace: Trace | null; p: number; className?: string }) {
  const v = passport(trace, p)
  return <div className={className} aria-label="Packet passport">
    <h4><span>Packet passport</span><span>{v.id}</span></h4>
    <dl>
      <dt>src</dt><dd>{v.src}</dd>
      <dt>dst</dt><dd key={v.dst} className={v.dnat ? 'hot' : ''}>{v.dst}</dd>
      <dt>via</dt><dd>{v.via}</dd>
      <dt>ttl</dt><dd>{v.ttl}</dd>
      <dt>state</dt><dd className={v.tone}>{v.state}</dd>
    </dl>
    {v.dnat && <div className="dnat">DNAT: destination rewritten</div>}
  </div>
}
