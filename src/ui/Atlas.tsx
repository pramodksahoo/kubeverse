import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpRight, Compass, Search, Timer, Trophy } from 'lucide-react'
import { missions, worlds, type Mission, type WorldId } from '../content/catalog'
import { startFrame } from '../sim/kernel'
import { getProgress } from '../session'
import City from '../render/City'
import Railway from '../render/Railway'
import Factory from '../render/Factory'

const preview: Record<WorldId, string> = { kubernetes: 'living-cluster', gitops: 'drift-self-heal', helm: 'upgrade-rollback', integrated: 'chart-to-cluster' }
const noop = () => {}

/** Static previews are the real starting state of a mission, rendered by the same renderer used in play. */
function Preview({ world }: { world: WorldId }) {
  const w = useMemo(() => startFrame(preview[world]).world, [world])
  const p = { selected: '', onSelect: noop, xray: false, trace: false, focus: '', reduced: true }
  return <div className="preview" aria-hidden="true" inert>
    {world === 'gitops' ? <Railway world={w} {...p} /> : world === 'helm' ? <Factory world={w} {...p} /> : <City world={w} request={null} {...p} />}
  </div>
}

function progressLabel(m: Mission) {
  const p = getProgress(m.id)
  if (!p) return 'Not started'
  const n = p.filter(Boolean).length
  return n === p.length ? 'Complete' : n + '/' + p.length + ' objectives'
}

export function MissionCards({ list }: { list: Mission[] }) {
  if (!list.length) return <p className="muted">No missions match.</p>
  return <ul className="missions">{list.map(m => <li key={m.id}>
    <Link to={'/mission/' + m.id} className={'mission ' + m.world}>
      <div className="op-head"><small>{worlds.find(w => w.id === m.world)!.name.toUpperCase()} · {m.difficulty.toUpperCase()}</small><ArrowUpRight size={16} aria-hidden="true" /></div>
      <h3>{m.title}</h3>
      <p>{m.summary}</p>
      <div className="meta"><span><Timer size={13} aria-hidden="true" /> {m.durationMinutes} min</span><span>{m.steps.length} objectives</span><span className="progress">{progressLabel(m)}</span></div>
      <div className="concepts">{m.concepts.slice(0, 4).map(c => <span key={c}>{c}</span>)}</div>
    </Link>
  </li>)}</ul>
}

export default function Atlas() {
  return <main className="page" id="main">
    <div className="section-heading">
      <div><div className="crumb"><Compass size={15} aria-hidden="true" /> KUBEVERSE ATLAS</div><h1>Operate a living platform</h1>
        <p>Three connected worlds run on one deterministic simulation. Every building, train and crate on the map is an object you can inspect, change from the terminal and break on purpose.</p></div>
    </div>
    <ul className="worlds">{worlds.map(w => {
      const list = missions.filter(m => m.world === w.id)
      return <li key={w.id} className={'world-card ' + w.accent}>
        <Link to={'/world/' + w.id}>
          <Preview world={w.id} />
          <div className="world-copy"><h2>{w.name}</h2><p>{w.tagline}</p><span className="meta">{list.length} mission{list.length === 1 ? '' : 's'} · {list.filter(m => getProgress(m.id)?.every(Boolean)).length} complete</span></div>
        </Link>
      </li>
    })}</ul>
    <div className="subheading"><h2>Practice arena</h2><Link to="/practice"><Trophy size={15} aria-hidden="true" /> Take the readiness check <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
    <p className="muted">Concept questions with partial credit plus practical scores read from your completed simulation objectives. No account, no tracking; results live only in this tab.</p>
  </main>
}

export function WorldIndex() {
  const { world = '' } = useParams()
  const info = worlds.find(w => w.id === world)
  if (!info) return <main className="page"><h1>Unknown world</h1><Link to="/atlas">Return to the atlas</Link></main>
  return <main className="page" id="main">
    <Link className="back" to="/atlas">← Atlas</Link>
    <div className={'world-hero ' + info.accent}><div><div className="crumb">WORLD</div><h1>{info.name}</h1><p>{info.tagline}</p></div><Preview world={info.id} /></div>
    <MissionCards list={missions.filter(m => m.world === world)} />
  </main>
}

export function MissionIndex() {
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
