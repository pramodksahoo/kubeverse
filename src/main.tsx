import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import Logo from './brand/Logo'
import { setPrefs, usePrefs } from './ui/prefs'
import { Icon, IconSprite, type IconName } from './game/Icon'
import Campaign from './game/screens/Campaign'
import { profileStore, rankProgress, useProfile } from './game/profile'
import { setSound, useSound } from './game/feedback'
import { useShift } from './game/shiftStore'
import '@fontsource-variable/unbounded/wght.css'
import '@fontsource-variable/figtree/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './styles/tokens.css'
import './styles/night.css'
import './styles/classic.css'
import { toggleTheme, useTheme } from './theme'

const Play = lazy(() => import('./game/screens/Play'))
const TraceLab = lazy(() => import('./game/screens/TraceLab'))
const Rush = lazy(() => import('./game/screens/Rush'))
const Architecture = lazy(() => import('./game/screens/Architecture'))
const Atlas = lazy(() => import('./ui/Atlas'))
const MissionIndex = lazy(() => import('./ui/Atlas').then(m => ({ default: m.MissionIndex })))
const WorldIndex = lazy(() => import('./ui/Atlas').then(m => ({ default: m.WorldIndex })))
const StageRoute = lazy(() => import('./ui/Stage').then(m => ({ default: m.StageRoute })))
const Exam = lazy(() => import('./ui/Exam'))
const Tokens = lazy(() => import('./ui/Tokens'))

const NAV: [string, string, IconName][] = [['/', 'Campaign', 'compass'], ['/play', 'Play', 'term'], ['/trace', 'Trace Lab', 'route'], ['/architecture', 'Architecture', 'cluster'], ['/rush', 'Pager Rush', 'zap']]

function Me() {
  const p = useProfile()
  const r = rankProgress(p.xp)
  return <div className="rank">
    <div className="rank-badge" aria-hidden="true"><Icon name="helm" /></div>
    <div><b>{r.rank}</b><div className="xpbar" role="progressbar" aria-label={r.next ? `XP to ${r.next}` : 'Top rank reached'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.pct)}><i style={{ '--w': r.pct + '%' } as CSSProperties} /></div></div>
    <span className="xpnum">{p.xp} XP</span>
    <span className="streak" title="Days in a row with at least one finished objective"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-flame" /></svg>{p.streak.days}<span className="sr"> day streak</span></span>
  </div>
}

function Settings() {
  const { reduced } = usePrefs()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('pointerdown', off); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', off); removeEventListener('keydown', esc) }
  }, [open])
  return <div className="settings" ref={ref}>
    <button className="iconbtn" aria-expanded={open} aria-controls="settings-panel" aria-label="Settings and tab session" onClick={() => setOpen(!open)}><Icon name="sliders" /></button>
    {open && <section className="panel settings-panel" id="settings-panel" aria-label="Settings">
      <label className="set-row"><input type="checkbox" checked={reduced} onChange={e => setPrefs({ reduced: e.target.checked })} /> Reduce motion</label>
      <h2 className="h3">Tab session</h2>
      <p>Mission journals, the night shift and your reduce-motion choice live in this tab's sessionStorage: refresh resumes, closing the tab ends them, and a duplicated tab copies them and then diverges.</p>
      <p>XP, stars and badges are kept in this browser's localStorage so a new tab still knows your rank. Nothing is sent to a server.</p>
      <div className="set-acts">
        <button className="btn sm" onClick={() => { if (confirm('Erase mission journals and the night shift in this tab?')) { useShift.getState().reset(); void import('./session').then(m => m.resetSession()) } }}>Reset tab session</button>
        <button className="btn sm danger" onClick={() => { if (confirm('Erase XP, stars and badges in this browser?')) profileStore.reset() }}>Reset progress</button>
      </div>
    </section>}
  </div>
}

function Shell({ children }: { children: ReactNode }) {
  const { reduced } = usePrefs()
  const sound = useSound(s => s.on)
  const light = useTheme() === 'light'
  const top = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = top.current
    if (!el) return
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', el.offsetHeight + 'px'))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return <div className={'app night' + (reduced ? ' reduced' : '')}>
    <IconSprite />
    <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header className="top" ref={top}><div className="wrap top-in">
      <Link className="logo" to="/" aria-label="KubeVerse home"><Logo variant="lockup" size={30} animated /></Link>
      <nav className="nav" aria-label="Screens">
        {NAV.map(([to, t, ic]) => <NavLink key={to} to={to} end={to === '/'}><Icon name={ic} /><span className="t">{t}</span></NavLink>)}
      </nav>
      <div className="me">
        <Me />
        <button className="iconbtn" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => toggleTheme()}><Icon name={light ? 'moon' : 'sun'} /></button>
        <button className="iconbtn" aria-pressed={sound} aria-label="Sound effects" onClick={() => setSound(!sound)}><Icon name={sound ? 'snd' : 'mute'} /></button>
        <Settings />
      </div>
    </div></header>
    {children}
  </div>
}

const Loading = () => <main className="wrap screen" id="main" tabIndex={-1} aria-busy="true"><p className="muted">Loading…</p></main>

const classic = (el: ReactNode) => <div className="classic">{el}</div>

function App() {
  return <Shell>
    <Suspense fallback={<Loading />}><Routes>
      <Route path="/" element={<Campaign />} />
      <Route path="/campaign" element={<Campaign />} />
      <Route path="/play" element={<Play />} />
      <Route path="/trace" element={<TraceLab />} />
      <Route path="/rush" element={<Rush />} />
      <Route path="/architecture" element={<Architecture />} />
      <Route path="/atlas" element={classic(<Atlas />)} />
      <Route path="/missions" element={classic(<MissionIndex />)} />
      <Route path="/world/:world" element={classic(<WorldIndex />)} />
      <Route path="/mission/:id" element={classic(<StageRoute />)} />
      <Route path="/practice" element={classic(<Exam />)} />
      <Route path="/tokens" element={classic(<Tokens />)} />
      <Route path="*" element={<main className="wrap screen" id="main" tabIndex={-1}><h1>Unknown stop</h1><p><Link to="/">Back to the campaign map</Link></p></main>} />
    </Routes></Suspense>
  </Shell>
}

createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>)
