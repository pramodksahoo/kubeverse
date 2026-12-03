import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Search, Timer } from 'lucide-react'
import { missionSummaries as missions, worlds, type MissionSummary } from '../content/summaries'
import { getProgress } from '../sessionStore'

function progressLabel(m: MissionSummary) {
  const p = getProgress(m.id)
  if (!p) return 'Not started'
  const n = p.filter(Boolean).length
  return n === p.length ? 'Complete' : n + '/' + p.length + ' objectives'
}

export function MissionCards({ list }: { list: MissionSummary[] }) {
  if (!list.length) return <p className="muted">No missions match.</p>
  return <ul className="missions">{list.map(m => <li key={m.id}>
    <Link to={'/mission/' + m.id} className={'mission ' + m.world}>
      <div className="op-head"><small>{worlds.find(w => w.id === m.world)!.name.toUpperCase()} · {m.difficulty.toUpperCase()}</small><ArrowUpRight size={16} aria-hidden="true" /></div>
      <h3>{m.title}</h3>
      <p>{m.summary}</p>
      <div className="meta"><span><Timer size={13} aria-hidden="true" /> {m.durationMinutes} min</span><span>{m.objectives} objectives</span><span className="progress">{progressLabel(m)}</span></div>
      <div className="concepts">{m.concepts.slice(0, 4).map(c => <span key={c}>{c}</span>)}</div>
    </Link>
  </li>)}</ul>
}

export default function MissionIndex() {
  const [q, setQ] = useState('')
  const needle = q.toLowerCase()
  const list = missions.filter(m => [m.title, m.summary, ...m.concepts, m.world].join(' ').toLowerCase().includes(needle))
  return <main className="page" id="main">
    <div className="section-heading"><div><div className="crumb">ALL MISSIONS</div><h1>Mission index</h1><p>{missions.length} missions across Kubernetes City, GitOps Railway, Helm Factory and the Junction.</p></div></div>
    <label className="search"><Search size={18} aria-hidden="true" /><input aria-label="Search missions" placeholder="Search by title or concept" value={q} onChange={e => setQ(e.target.value)} /></label>
    <h2 className="sr-only">Results</h2>
    <MissionCards list={list} />
  </main>
}
