import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Box, ChevronLeft, Crosshair, Eye, FastForward, FileCode, GitCompareArrows, Keyboard, Layers3, Pause, Play, Radio, Rewind, RotateCcw, ScanLine, SkipBack, SkipForward, SquareTerminal, TriangleAlert, Waypoints, X } from 'lucide-react'
import { act, clearNotice, getPrediction, reset, seek, useConnection, useWorld } from '../session'
import { starsFor } from '../game/profile'
import { finishMission } from '../game/award'
import { missionById, missions, worlds, type Mission } from '../content/catalog'
import City from '../render/City'
import Railway from '../render/Railway'
import Factory from '../render/Factory'
import MissionCard from './MissionCard'
import Inspector from './Inspector'
import Resources from './Resources'
import { clearKind, entityLabel, faultActive, focusTarget } from './entities'
import { usePrefs } from './prefs'
import { Icon } from '../game/Icon'
import { lineFor } from '../game/lines'
import type { SimEvent } from '../sim/model'

const Scene = lazy(() => import('../render/Scene3D'))
const Terminal = lazy(() => import('./Terminal'))
const Editor = lazy(() => import('./Editor'))
const WhatIf = lazy(() => import('./WhatIf'))

type View = 'city' | 'railway' | 'factory' | 'resources' | '3d'
const viewNames: Record<View, string> = { city: 'Kubernetes City', railway: 'GitOps Railway', factory: 'Helm Factory', resources: 'Resources', '3d': '3D city' }
const viewsFor: Record<Mission['world'], View[]> = {
  kubernetes: ['city', 'resources', '3d'], gitops: ['railway', 'city', 'resources'], helm: ['factory', 'city', 'resources'], integrated: ['city', 'railway', 'factory', 'resources'],
}
const viewOfEvent = (e: SimEvent): View => e.world === 'gitops' ? 'railway' : e.world === 'helm' ? 'factory' : 'city'
type Drawer = '' | 'terminal' | 'files' | 'events' | 'whatif' | 'inspector' | 'faults' | 'keys'
const drawerTitle: Record<Exclude<Drawer, ''>, string> = { terminal: 'Terminal', files: 'Files', events: 'Events', whatif: 'What-if comparison', inspector: 'Inspector', faults: 'Fault injection', keys: 'Keyboard shortcuts' }

export function StageRoute() {
  const { id = '' } = useParams()
  if (!missions.some(m => m.id === id)) return <main className="wrap screen" id="main" tabIndex={-1}><h1>Unknown mission</h1><p>No mission is called “{id}”.</p><Link to="/atlas">Return to the atlas</Link></main>
  return <Stage key={id} mission={missionById(id)} />
}

function Stage({ mission }: { mission: Mission }) {
  useConnection(mission.id)
  const { frame, journal, ready, notice, busy, hash } = useWorld()
  const w = frame.world
  const reduced = usePrefs(s => s.reduced)
  const views = viewsFor[mission.world]
  const [view, setView] = useState<View>(views[0])
  const [drawer, setDrawer] = useState<Drawer>('')
  const [selected, setSelected] = useState('')
  const [focus, setFocus] = useState('')
  const [xray, setXray] = useState(false)
  const [trace, setTrace] = useState(mission.id === 'packet-patrol')
  const [follow, setFollow] = useState(false)
  const [play, setPlay] = useState(true)
  const [suggestion, setSuggestion] = useState('')
  const [requestId, setRequestId] = useState<number | null>(null)
  const [fallback, setFallback] = useState('')
  const [card, setCard] = useState(false)
  const opener = useRef<HTMLElement | null>(null)
  const lastSeq = useRef(-1)

  const live = journal.cursor === journal.ops.length
  const running = play && ready && busy && live && journal.cursor < 2000
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => { if (!document.hidden) act({ type: 'step' }) }, reduced ? 1100 : 850)
    return () => clearInterval(t)
  }, [running, reduced])

  // Event-linked camera: while following, focus the entity named by each new event.
  const latest = w.events.at(-1)
  useEffect(() => {
    if (!ready) return
    const seq = latest?.seq ?? 0
    if (seq === lastSeq.current) return
    const first = lastSeq.current < 0
    lastSeq.current = seq
    if (!follow || first || !latest) return
    const v = viewOfEvent(latest)
    if (v !== view && views.includes(v) && view !== 'resources' && view !== '3d') setView(v)
    setFocus(focusTarget(w, latest.target))
  }, [latest, follow, w, ready, view, views])

  const openDrawer = (d: Drawer) => { opener.current = document.activeElement as HTMLElement; setDrawer(cur => cur === d ? '' : d) }
  const close = () => { setDrawer(''); setSelected(''); opener.current?.focus() }
  const select = (id: string) => { opener.current = document.activeElement as HTMLElement; setSelected(id); setDrawer('inspector') }
  const suggest = (cmd: string) => { setSuggestion(''); setTimeout(() => setSuggestion(cmd), 0); setDrawer('terminal') }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (t.closest('input,textarea,select,[contenteditable],.cm-editor')) { if (e.key === 'Escape') close(); return }
      if (e.key === 'Escape') close()
      else if (e.key === ' ' && (t === document.body || t.classList.contains('stage-canvas'))) { e.preventDefault(); setPlay(p => !p) }
      else if (e.key === '.') { setPlay(false); act({ type: 'step' }) }
      else if (e.key === ',') { const c = useWorld.getState().journal.cursor; if (c > 0) { setPlay(false); seek(c - 1) } }
      else if (e.key === '`') { e.preventDefault(); openDrawer('terminal') }
      else if (e.key === 'x') setXray(v => !v)
      else if (e.key === 'p') setTrace(v => !v)
      else if (e.key === 'f') setFollow(v => !v)
      else if (e.key === '?') openDrawer('keys')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const request = (requestId !== null ? w.requests.find(r => r.id === requestId) : undefined) ?? w.requests.at(-1) ?? null
  const rp = { selected, onSelect: select, xray, trace, focus, reduced }
  const world = worlds.find(x => x.id === mission.world)!
  const done = frame.progress.filter(Boolean).length
  const activeFaults = mission.faults.filter(f => faultActive(w, f))
  const complete = ready && live && mission.id !== 'sandbox' && done === mission.steps.length
  useEffect(() => {
    if (!complete) return
    const stars = starsFor(mission.steps.flatMap((s, i) => s.prediction ? [{ answer: s.prediction.answer, choice: getPrediction(mission.id, i) }] : []))
    finishMission(mission.id, stars)
  }, [complete, mission])
  const status = !ready ? 'loading' : running ? 'reconciling' : !live ? 'rewound (viewing the past)' : busy ? 'paused, work pending' : 'converged'

  const ln = lineFor(mission.world)
  const pips = mission.steps.map((_, i) => frame.progress[i] ? 'on' : i === done && !complete ? 'cur' : '')
  const traceCard = trace && view === 'city' && <section className="panel trace-card" aria-label="Packet trace">
    <h2 className="card-h"><span><Icon name="route" />Packet trace</span></h2>
    {request ? <>
      <label className="field">Request <select value={request.id} onChange={e => setRequestId(+e.target.value)}>{w.requests.slice(-8).reverse().map(r => <option key={r.id} value={r.id}>#{r.id} · T{r.tick} · {r.service} · {r.ok ? 'served' : 'failed'}</option>)}</select></label>
      <ol className="hops">{request.hops.map((h, i) => <li key={i}>{h}</li>)}{!request.ok && <li className="bad">✕ {request.reason}</li>}</ol>
    </> : <p className="muted">No requests yet. Run <code>curl http://SERVICE</code> in the terminal.</p>}
  </section>

  return <main className={'wrap screen stage ' + ln.id} id="main" tabIndex={-1}>
    <div className="obj stage-hud">
      <span className={'line-tile ' + ln.id} aria-hidden="true"><Icon name={ln.id === 'argo' ? 'loop' : ln.id === 'helm' ? 'helm' : ln.id === 'junc' ? 'hub' : 'cluster'} /></span>
      <div className="say">
        <div className="k"><Link className="back" to={'/world/' + mission.world}><ChevronLeft size={14} aria-hidden="true" />{world.name}</Link>{mission.id !== 'sandbox' && <span className="pips" aria-hidden="true">{pips.map((c, i) => <i key={i} className={c} />)}</span>}</div>
        <h1 className="t">{mission.title}</h1>
      </div>
      <span className="tag gold pill" aria-label={`${done} of ${mission.steps.length} objectives complete`}>{mission.id === 'sandbox' ? 'Sandbox' : done + '/' + mission.steps.length + ' objectives'}</span>
      <div className="hud-tools">
        <div className="seg view-tabs" role="tablist" aria-label="World view">
          {views.map(v => <button key={v} role="tab" aria-selected={view === v} onClick={() => { setView(v); setFallback(''); setFocus('') }}>{v === '3d' ? <Box size={14} /> : v === 'resources' ? <Layers3 size={14} /> : <Waypoints size={14} />} {viewNames[v]}</button>)}
        </div>
        <div className="seg lenses" role="group" aria-label="Lenses">
          <button aria-pressed={xray} onClick={() => setXray(!xray)} title="X-ray: show IPs, revisions, diffs and provenance (x)"><ScanLine size={15} /> X-ray</button>
          <button aria-pressed={trace} onClick={() => setTrace(!trace)} title="Packet trace (p)"><Radio size={15} /> Trace</button>
          <button aria-pressed={follow} onClick={() => { setFollow(!follow); if (follow) setFocus('') }} title="Camera follows events (f)"><Crosshair size={15} /> Follow</button>
        </div>
      </div>
    </div>
    {notice && <p role="alert" className="notice">{notice} <button className="btn ghost sm" aria-label="Dismiss notice" onClick={clearNotice}><X size={14} /></button></p>}

    <div className="stage-main">
      <div className="stage-col">
        <div className="canvas-wrap">
        <section className="board-card stage-canvas" tabIndex={-1} aria-label={viewNames[view] + ' view'}>
          <div className={'canvas-host' + (view === 'resources' ? ' scroll' : '')}>
            {view === 'city' && <City world={w} request={request} {...rp} />}
            {view === 'railway' && <Railway world={w} {...rp} />}
            {view === 'factory' && <Factory world={w} {...rp} />}
            {view === 'resources' && <Resources world={w} />}
            {view === '3d' && <Suspense fallback={<p className="muted center">Loading 3D renderer…</p>}>
              <Scene nodes={w.nodes.map(n => ({ name: n.name, online: n.disconnected === null, pods: w.pods.filter(p => p.node === n.name).length }))} onSelect={name => select('node/' + name)} onFallback={() => { setView('city'); setFallback('WebGL is unavailable here, so the 2.5D city is shown instead. Every mission works in 2.5D.') }} />
            </Suspense>}
          </div>
          <div className="overlay-stack">
            {fallback && <p className="overlay-note" role="status">{fallback}</p>}
            {focus && <button className="btn sm overlay-focus" onClick={() => setFocus('')}><Eye size={14} /> Focused on {entityLabel(focus)}. Show all</button>}
          </div>
          {latest && <button className="ticker" onClick={() => { const v = viewOfEvent(latest); if (views.includes(v)) setView(v); setFocus(focusTarget(w, latest.target)) }} title="Focus the object of the latest event">
            <code>T{latest.tick}</code> <b>{latest.type}</b> <span>{latest.text}</span>
          </button>}
          <p className="sr" aria-live="polite">{follow && latest ? `Tick ${latest.tick}: ${latest.text}` : ''}</p>
        </section>
      {drawer && <section className={'panel drawer drawer-' + drawer} aria-label={drawer === 'inspector' ? 'Inspector: ' + entityLabel(selected) : drawerTitle[drawer]}>
        <div className="drawer-title">
          <h2>{drawer === 'inspector' ? entityLabel(selected) : drawerTitle[drawer]}</h2>
          <button className="iconbtn" aria-label="Close drawer" onClick={close}><X size={18} /></button>
        </div>
        <div className="drawer-body">
          <Suspense fallback={<p className="muted">Opening…</p>}>
            {drawer === 'terminal' && <Terminal suggestion={suggestion} />}
            {drawer === 'files' && <Editor onRun={suggest} />}
            {drawer === 'whatif' && <WhatIf faults={mission.faults} />}
          </Suspense>
          {drawer === 'inspector' && selected && <Inspector world={w} id={selected} onFocus={() => setFocus(selected)} onTerminal={suggest} />}
          {drawer === 'events' && <ol className="events">{w.events.slice().reverse().map(e => <li key={e.seq}>
            <button onClick={() => { const v = viewOfEvent(e); if (views.includes(v)) setView(v); setFocus(focusTarget(w, e.target)) }}><code>T{e.tick}</code> <span className={'tag ' + lineFor(e.world).id}>{e.world}</span> <b>{e.type}</b> <span className="ev-t">{e.text}</span></button>
          </li>)}{!w.events.length && <li className="muted">No events yet.</li>}</ol>}
          {drawer === 'faults' && <ul className="faults">{mission.faults.map(f => {
            const on = faultActive(w, f)
            return <li key={f.label} className={on ? 'on' : ''}>
              <div><b>{f.label}</b>{on && <span className="tag bad">active</span>}<p className="muted">{f.explain}</p></div>
              {on ? <button className="btn sm" disabled={!ready} onClick={() => act({ type: 'fault', kind: clearKind[f.kind], target: f.target })}>Clear fault</button>
                : <button className="btn sm danger" disabled={!ready} onClick={() => act({ type: 'fault', kind: f.kind, target: f.target })}><Icon name="zap" />Inject</button>}
            </li>
          })}</ul>}
          {drawer === 'keys' && <dl className="keys">
            {[['Space', 'Play or pause the clock'], ['.', 'Advance one tick'], [',', 'Back one operation'], ['`', 'Open the terminal'], ['x', 'Toggle X-ray labels'], ['p', 'Toggle packet trace'], ['f', 'Toggle camera follow'], ['Tab, Enter', 'Move between and select objects on the map'], ['Escape', 'Close the drawer'], ['↑ ↓, Tab', 'Terminal history and completion']].map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}
          </dl>}
        </div>
      </section>}
        </div>

        <div className="panel timeline" role="group" aria-label="Timeline controls">
          <button className="btn sm" aria-label="Rewind to start" disabled={!ready || journal.cursor === 0} onClick={() => { setPlay(false); seek(0) }}><Rewind size={15} /></button>
          <button className="btn sm" aria-label="Back one operation" disabled={!ready || journal.cursor === 0} onClick={() => { setPlay(false); seek(journal.cursor - 1) }}><SkipBack size={15} /></button>
          <button className="btn sm go" disabled={!ready} onClick={() => setPlay(!play)}>{play ? <Pause size={15} /> : <Play size={15} />} <span className="btn-label">{play ? 'Pause clock' : 'Play clock'}</span></button>
          <button className="btn sm" disabled={!ready} onClick={() => { setPlay(false); act({ type: 'step' }) }}><SkipForward size={15} /> <span className="btn-label">Step tick</span></button>
          <input aria-label="Timeline position (operations)" type="range" min={0} max={journal.ops.length} value={journal.cursor} onChange={e => { setPlay(false); seek(+e.target.value) }} />
          <span className="mono tl-status" aria-live="off"><i className={'tl-dot ' + (running ? 'run' : !live ? 'past' : busy ? 'hold' : 'ok')} aria-hidden="true" />op {journal.cursor}/{journal.ops.length} · tick {w.tick} · {status} · state #{hash || '…'}</span>
          {!live && <button className="btn sm" onClick={() => seek(journal.ops.length)}><FastForward size={15} /> <span className="btn-label">Return to latest</span></button>}
        </div>

        <nav className="dock" aria-label="Tools">
          <button className="btn sm" aria-pressed={drawer === 'terminal'} onClick={() => openDrawer('terminal')}><SquareTerminal size={16} /> Terminal</button>
          <button className="btn sm" aria-pressed={drawer === 'files'} onClick={() => openDrawer('files')}><FileCode size={16} /> Files</button>
          <button className="btn sm" aria-pressed={drawer === 'events'} onClick={() => openDrawer('events')}><Radio size={16} /> Events</button>
          {mission.faults.length > 0 && <button className={'btn sm' + (activeFaults.length ? ' hot' : '')} aria-pressed={drawer === 'faults'} onClick={() => openDrawer('faults')}><TriangleAlert size={16} /> Faults{activeFaults.length ? ' (' + activeFaults.length + ' active)' : ''}</button>}
          <button className="btn sm" aria-pressed={drawer === 'whatif'} onClick={() => openDrawer('whatif')}><GitCompareArrows size={16} /> What-if</button>
          <button className="btn sm" aria-pressed={drawer === 'keys'} onClick={() => openDrawer('keys')}><Keyboard size={16} /> Keys</button>
          <button className="btn sm ghost" onClick={() => { if (confirm('Reset this mission to its starting state? The timeline is discarded.')) { setPlay(false); setSelected(''); setFocus(''); reset() } }}><RotateCcw size={15} /> Reset world</button>
        </nav>
      </div>

      <aside className="stage-side">
        <MissionCard mission={mission} frame={frame} onSuggest={suggest} collapsed={card} setCollapsed={setCard} line={ln.id} />
        {traceCard}
      </aside>
    </div>

  </main>
}
