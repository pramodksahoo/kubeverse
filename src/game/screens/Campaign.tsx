import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { missionSummaries as missions, type MissionSummary as Mission } from '../../content/summaries'
import { BADGES, DAILY, DAILY_XP, RANKS, rankOf, useProfile, type Profile } from '../profile'
import { Icon, Stars } from '../Icon'
import { sfx } from '../feedback'
import { useShift } from '../shiftStore'

export const LINES = [
  { id: 'k8s', world: 'kubernetes', name: 'Kubernetes City line', sub: 'Nodes, Pods, Services and packet roads', short: 'Kubernetes City' },
  { id: 'argo', world: 'gitops', name: 'GitOps Railway line', sub: 'Git is the timetable, Argo CD drives the train', short: 'GitOps Railway' },
  { id: 'helm', world: 'helm', name: 'Helm Factory line', sub: 'Charts, values and release history', short: 'Helm Factory' },
  { id: 'junc', world: 'integrated', name: 'Junction', sub: 'Where the three lines meet', short: 'Junction' },
] as const
const lineOf = (m: Mission) => LINES.find(l => l.world === m.world)!
const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const
const BOSS = new Set(['selector-mismatch'])

/** Recommended order only (DECISIONS D3): explains why a stop is suggested later, never blocks it. */
export function lockInfo(m: Mission, p: Profile) {
  const done = (id: string) => p.stars[id] !== undefined
  const line = missions.filter(x => x.world === m.world), i = line.indexOf(m)
  if (m.world === 'integrated') return (['kubernetes', 'gitops', 'helm'] as const).every(w => missions.some(x => x.world === w && done(x.id))) ? null : 'Recommended after you finish a stop on each of the three lines.'
  if (i === 0) return m.world === 'kubernetes' || done('packet-patrol') ? null : 'Recommended after Packet Patrol on the Kubernetes line.'
  return done(line[i - 1].id) ? null : `Recommended after ${line[i - 1].title}.`
}

function stopStates(line: Mission[], p: Profile) {
  let first = true
  return line.map(m => {
    if (p.stars[m.id] !== undefined) return 'done'
    if (lockInfo(m, p) || !first) return 'lock'
    first = false
    return 'cur'
  })
}

export default function Campaign() {
  const p = useProfile()
  const nav = useNavigate()
  const [sel, setSel] = useState('living-cluster')
  const m = missions.find(x => x.id === sel)!
  const ln = lineOf(m), lk = lockInfo(m, p), done = p.stars[m.id] !== undefined
  const shift = useShift(s => s.shift)
  const inShift = !shift.done && !shift.over && shift.sent + shift.q > 0
  const cleared = p.stars['living-cluster'] !== undefined
  const r = rankOf(p.xp)
  const start = () => { sfx('click'); if (shift.done || shift.over) useShift.getState().reset(); nav('/play') }

  return <main className="wrap screen" id="main" tabIndex={-1}>
    <div className="hd"><div>
      <h1>Pick a line. Ride to the next stop.</h1>
      <p>Every mission is a station on a metro map. Finish a stop to earn up to three stars, and collect badges for habits that make you good on call. The order is a suggestion: you can open any stop.</p>
    </div></div>
    <div className="camp">
      <div>
        <div className="resume">
          {cleared && !inShift
            ? <><div className="gold-ink"><Icon name="trophy" /></div><div><b>Living Cluster cleared</b><span>Review your requests in Trace Lab, or ride the next stop on the map.</span></div>
              <Link className="btn" to="/trace"><Icon name="route" />Review traces</Link><button className="btn go" onClick={start}><Icon name="replay" />Replay shift</button></>
            : <><div className="k8s-ink"><Icon name="bell" /></div><div><b>Tonight's shift: Living Cluster</b><span>{inShift ? `Objective ${Math.min(7, shift.q + 1)} of 7 · your shift is still running` : '7 objectives · lose a worker, keep the site up · about 6 minutes'}</span></div>
              <button className="btn go lg" onClick={start}><Icon name="play" />{inShift ? 'Resume the shift' : 'Start the shift'}</button></>}
        </div>
        {LINES.map(l => {
          const line = missions.filter(x => x.world === l.world), st = stopStates(line, p)
          const n = line.filter(x => p.stars[x.id] !== undefined).length
          return <section key={l.id} className={'line ' + (l.id === 'k8s' ? '' : l.id)} aria-label={l.name}>
            <div className="line-h"><h2>{l.name}</h2><span className="sub">{l.sub}</span><span className="cnt">{n} of {line.length}</span></div>
            <div className="stops">
              {line.map((x, i) => {
                const s = st[i]
                return <button key={x.id} className={`stop ${s}${sel === x.id ? ' sel' : ''}`} aria-pressed={sel === x.id}
                  onClick={() => { sfx('click'); setSel(x.id) }}>
                  <span className="dot"><Icon name={s === 'done' ? 'check' : s === 'lock' ? 'lock' : BOSS.has(x.id) ? 'bell' : 'play'} /></span>
                  <span className="nm">{x.title}</span>
                  <span className="mt">{x.durationMinutes} min{BOSS.has(x.id) ? ' · incident' : ''}</span>
                  {s === 'done' && <Stars n={p.stars[x.id]} />}
                  <span className="sr">, {s === 'done' ? 'finished' : s === 'lock' ? 'recommended later' : 'next stop'}</span>
                </button>
              })}
            </div>
          </section>
        })}
        <p className="camp-more"><Link to="/atlas">World atlas</Link><Link to="/missions">All missions</Link><Link to="/practice">Practice assessment</Link></p>
      </div>
      <aside className="side" aria-label="Mission briefing and progress">
        <div className="panel brief">
          <span className={'tag ' + ln.id}>{ln.short}</span>
          <h2>{m.title}</h2>
          <p>{m.summary}</p>
          <div className="facts"><span className="chip">{LEVEL[m.difficulty]}</span><span className="chip">{m.durationMinutes} min</span>
            {done ? <span className="chip"><Stars n={p.stars[m.id]} /></span> : <span className="chip">Up to 3 stars</span>}</div>
          {m.id === 'living-cluster'
            ? <>
              <div className="rules">
                <div><Icon name="heart" /><span>Three hearts of error budget. Risky commands cost one.</span></div>
                <div><Icon name="target" /><span>Call the Pod before a request flies for bonus XP.</span></div>
                <div><Icon name="route" /><span>Every request leaves a trail on the trace line.</span></div>
              </div>
              <button className="btn go lg block" onClick={start}><Icon name="play" />{inShift ? 'Resume the shift' : done ? 'Replay the shift' : 'Start the shift'}</button>
              <p className="brief-alt"><Link to="/mission/living-cluster">Open the full simulator version</Link> with the world map, X-ray, timeline and fault injection.</p>
            </>
            : <>
              <div className="rules">
                <div><Icon name="term" /><span>Modelled commands in a terminal drawer. Alternate valid commands count.</span></div>
                <div><Icon name="target" /><span>Predict before you act. Correct calls earn stars.</span></div>
                <div><Icon name="replay" /><span>Pause, step, rewind and inject faults on the timeline.</span></div>
              </div>
              {lk && <p className="brief-lock"><Icon name="lock" /><span>{lk}</span></p>}
              <Link className={'btn lg block' + (lk ? '' : ' go')} to={'/mission/' + m.id}><Icon name="play" />{lk ? 'Play anyway' : done ? 'Replay mission' : 'Start mission'}</Link>
            </>}
        </div>
        <div className="panel daily">
          <div className="card-h">Daily quest <span className="tag gold">+{DAILY_XP} XP</span></div>
          <div className="dq"><ul>{DAILY.map(d => {
            const v = Math.min(d.goal, p.daily[d.key]), ok = v >= d.goal
            return <li key={d.key}><span className={ok ? 'ok-ink' : 'faint'}><Icon name={ok ? 'check' : 'target'} /></span><span>{d.label}</span><span className="xpnum">{v}/{d.goal}</span>
              <div className="bar" role="progressbar" aria-label={d.label} aria-valuemin={0} aria-valuemax={d.goal} aria-valuenow={v} style={{ '--w': (v / d.goal) * 100 + '%' } as CSSProperties}><i /></div></li>
          })}</ul></div>
        </div>
        <div className="panel badges">
          <div className="card-h">Badges <span className="xpnum">{p.badges.length} of {BADGES.length}</span></div>
          <ul className="bgrid">{BADGES.map(b => {
            const on = p.badges.includes(b.id)
            return <li key={b.id} className={'bd' + (on ? ' on' : '')} title={b.desc}><div className="em"><Icon name={on ? b.icon : 'lock'} /></div>{b.name}<span className="sr">{on ? ' (earned)' : ' (not earned yet)'}: {b.desc}</span></li>
          })}</ul>
        </div>
        <div className="panel ladder">
          <div className="card-h">Ranks <span className="xpnum">{p.xp} XP</span></div>
          <ol className="rl">{RANKS.map(([name, min], i) => <li key={name} className={'r' + (i === r ? ' on' : '')} title={min + ' XP'} aria-current={i === r ? 'step' : undefined}>{name}</li>)}</ol>
        </div>
      </aside>
    </div>
  </main>
}
