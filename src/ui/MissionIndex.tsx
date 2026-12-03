import { useState } from 'react'
import { Link } from 'react-router-dom'
import { missionSummaries as missions, type MissionSummary } from '../content/summaries'
import { getProgress } from '../sessionStore'
import { Icon, Stars } from '../game/Icon'
import { useProfile } from '../game/profile'
import { BOSS, LEVEL, LINES, lineOf } from '../game/lines'

function progressOf(m: MissionSummary) {
  const p = getProgress(m.id)
  const n = p ? p.filter(Boolean).length : 0
  return { n, total: m.objectives, label: !p ? 'Not started' : n === p.length ? 'Complete' : n + '/' + p.length + ' objectives' }
}

/** One mission as a station ticket: line colour, level, length, concepts, verified progress and stars. */
export function MissionTicket({ m, n: stop, hint }: { m: MissionSummary; n?: number; hint?: string | null }) {
  const p = useProfile()
  const ln = lineOf(m), pr = progressOf(m), stars = p.stars[m.id]
  return <Link to={'/mission/' + m.id} className={'ticket ' + ln.id}>
    <div className="tk-h">
      <span className={'tag ' + ln.id}>{ln.short}{stop !== undefined ? ' · stop ' + stop : ''}</span>
      {BOSS.has(m.id) && <span className="tag bad"><Icon name="bell" />incident</span>}
      <span className="tk-go" aria-hidden="true"><Icon name="play" /></span>
    </div>
    <h3>{m.title}</h3>
    <p>{m.summary}</p>
    <div className="tk-facts"><span className="chip">{LEVEL[m.difficulty]}</span><span className="chip">{m.durationMinutes} min</span><span className="chip">{m.objectives} objectives</span>
      {stars !== undefined && <span className="chip"><Stars n={stars} /><span className="sr">{stars} stars</span></span>}</div>
    <div className="tk-prog"><div className="bar" aria-hidden="true"><i style={{ width: (pr.n / pr.total) * 100 + '%' }} /></div><span className="progress">{pr.label}</span></div>
    <div className="concepts">{m.concepts.slice(0, 4).map(c => <span key={c}>{c}</span>)}</div>
    {hint && <p className="tk-hint"><Icon name="lock" /><span>{hint}</span></p>}
  </Link>
}

export function MissionCards({ list }: { list: MissionSummary[] }) {
  if (!list.length) return <p className="muted">No missions match.</p>
  return <ul className="tickets">{list.map(m => <li key={m.id}><MissionTicket m={m} /></li>)}</ul>
}

export default function MissionIndex() {
  const [q, setQ] = useState('')
  const [line, setLine] = useState('')
  const needle = q.toLowerCase()
  const list = missions.filter(m => (!line || m.world === line) && [m.title, m.summary, ...m.concepts, m.world].join(' ').toLowerCase().includes(needle))
  return <main className="wrap screen" id="main" tabIndex={-1}>
    <p className="crumbs"><Link to="/"><Icon name="compass" />Campaign</Link></p>
    <div className="hd"><div><h1>Every stop on the map</h1><p>{missions.length} missions across Kubernetes City, GitOps Railway, Helm Factory and the Junction. Each one is a live simulation you operate from a terminal.</p></div></div>
    <div className="filters">
      <label className="search"><Icon name="search" /><input aria-label="Search missions" placeholder="Search by title or concept" value={q} onChange={e => setQ(e.target.value)} /></label>
      <div className="seg" role="group" aria-label="Line">
        <button aria-pressed={!line} onClick={() => setLine('')}>All</button>
        {LINES.map(l => <button key={l.id} aria-pressed={line === l.world} onClick={() => setLine(l.world)}>{l.short}</button>)}
      </div>
    </div>
    <h2 className="sr">Results</h2>
    <MissionCards list={list} />
  </main>
}
