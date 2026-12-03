import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { missionSummaries as missions, worlds, type WorldId } from '../content/summaries'
import { Icon } from '../game/Icon'
import { useProfile } from '../game/profile'
import { lineFor, lockInfo, stopStates } from '../game/lines'
import { MissionTicket } from './MissionIndex'

// The previews need the simulator; fetching it after the first paint lets the page text show first.
const WorldPreview = lazy(() => import('./WorldPreview'))
function Preview({ world }: { world: WorldId }) {
  const [painted, setPainted] = useState(false)
  useEffect(() => {
    // Wait until the page text (and its web fonts) has painted before requesting the simulator chunk.
    let r = 0, t = 0
    r = requestAnimationFrame(() => { r = requestAnimationFrame(() => { t = window.setTimeout(() => setPainted(true), 400) }) })
    return () => { cancelAnimationFrame(r); clearTimeout(t) }
  }, [])
  const hold = <div className="preview" aria-hidden="true" />
  return painted ? <Suspense fallback={hold}><WorldPreview world={world} /></Suspense> : hold
}

function MiniLine({ world }: { world: WorldId }) {
  const p = useProfile()
  const line = missions.filter(m => m.world === world), st = stopStates(line, p)
  return <ol className="mini-line" aria-hidden="true">{line.map((m, i) => <li key={m.id} className={st[i]} />)}</ol>
}

export default function Atlas() {
  const p = useProfile()
  return <main className="wrap screen" id="main" tabIndex={-1}>
    <p className="crumbs"><Link to="/"><Icon name="compass" />Campaign</Link></p>
    <div className="hd"><div><h1>World atlas</h1>
      <p>Three connected worlds and the junction where they meet, all running on one deterministic simulation. Every building, train and crate is an object you can inspect, change from the terminal and break on purpose.</p></div>
      <Link className="btn" to="/missions"><Icon name="flag" />All missions</Link></div>
    <ul className="atlas">{worlds.map(w => {
      const ln = lineFor(w.id), list = missions.filter(m => m.world === w.id), done = list.filter(m => p.stars[m.id] !== undefined).length
      return <li key={w.id}>
        <Link to={'/world/' + w.id} className={'atlas-card ' + ln.id}>
          <div className="atlas-map"><Preview world={w.id} /></div>
          <div className="atlas-copy">
            <span className={'tag ' + ln.id}>{ln.name}</span>
            <h2>{w.name}</h2>
            <p>{w.tagline}</p>
            <div className="atlas-foot"><MiniLine world={w.id} /><span className="meta">{list.length} stop{list.length === 1 ? '' : 's'} · {done} finished</span></div>
          </div>
        </Link>
      </li>
    })}</ul>
    <section className="panel callout">
      <div className="gold-ink"><Icon name="trophy" /></div>
      <div><h2>Practice arena</h2><p>Concept questions with partial credit, plus practical scores read from the objectives the simulation verified in this tab. No account and no tracking.</p></div>
      <Link className="btn go" to="/practice"><Icon name="target" />Take the readiness check</Link>
    </section>
  </main>
}

export function WorldIndex() {
  const { world = '' } = useParams()
  const p = useProfile()
  const info = worlds.find(w => w.id === world)
  if (!info) return <main className="wrap screen" id="main" tabIndex={-1}><h1>Unknown line</h1><p><Link to="/atlas">Return to the atlas</Link></p></main>
  const ln = lineFor(info.id), list = missions.filter(m => m.world === info.id), st = stopStates(list, p)
  const done = list.filter(m => p.stars[m.id] !== undefined).length
  const next = list.find(m => p.stars[m.id] === undefined) ?? list[0]
  const minutes = list.reduce((s, m) => s + m.durationMinutes, 0)
  return <main className="wrap screen" id="main" tabIndex={-1}>
    <p className="crumbs"><Link to="/"><Icon name="compass" />Campaign</Link><span aria-hidden="true">/</span><Link to="/atlas">Atlas</Link></p>
    <section className={'line-hero ' + ln.id} aria-labelledby="line-title">
      <div className="lh-copy">
        <span className={'tag ' + ln.id}>{ln.name}</span>
        <h1 id="line-title">{info.name}</h1>
        <p>{info.tagline}</p>
        <div className="facts"><span className="chip">{list.length} stop{list.length === 1 ? '' : 's'}</span><span className="chip">about {minutes} min</span><span className="chip">{done} of {list.length} finished</span></div>
        <Link className="btn go lg" to={'/mission/' + next.id}><Icon name="play" />{done === list.length ? 'Replay ' : done ? 'Next stop: ' : 'Start: '}{next.title}</Link>
      </div>
      <div className="lh-map"><span className="lh-cap">Live start state of {next.title}</span><Preview world={info.id} /></div>
    </section>
    <h2 className="route-h">Stops on this line</h2>
    <ol className={'route ' + ln.id}>{list.map((m, i) => <li key={m.id} className={st[i]}>
      <span className="route-dot" aria-hidden="true"><Icon name={st[i] === 'done' ? 'check' : st[i] === 'lock' ? 'lock' : 'play'} /></span>
      <MissionTicket m={m} n={i + 1} hint={st[i] === 'lock' ? lockInfo(m, p) : null} />
    </li>)}</ol>
  </main>
}
