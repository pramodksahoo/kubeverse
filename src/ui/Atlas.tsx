import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpRight, Compass, Trophy } from 'lucide-react'
import { missionSummaries as missions, worlds, type WorldId } from '../content/summaries'
import { getProgress } from '../sessionStore'
import { MissionCards } from './MissionIndex'

// The previews need the simulator; fetching it after the first paint lets the page text show first.
const WorldPreview = lazy(() => import('./WorldPreview'))
function Preview({ world }: { world: WorldId }) {
  const [painted, setPainted] = useState(false)
  useEffect(() => {
    let t = 0
    const r = requestAnimationFrame(() => { t = window.setTimeout(() => setPainted(true)) })
    return () => { cancelAnimationFrame(r); clearTimeout(t) }
  }, [])
  const hold = <div className="preview" aria-hidden="true" />
  return painted ? <Suspense fallback={hold}><WorldPreview world={world} /></Suspense> : hold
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
    <h2 className="sr-only">Missions</h2>
    <MissionCards list={missions.filter(m => m.world === world)} />
  </main>
}
