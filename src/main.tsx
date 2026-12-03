import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import { BookOpen, Compass, Moon, Sun, Trophy, X } from 'lucide-react'
import Atlas, { MissionIndex, WorldIndex } from './ui/Atlas'
import { StageRoute } from './ui/Stage'
import Exam from './ui/Exam'
import Tokens from './ui/Tokens'
import Logo from './brand/Logo'
import { resetSession } from './session'
import { setPrefs, usePrefs } from './ui/prefs'
import '@fontsource-variable/unbounded/wght.css'
import '@fontsource-variable/figtree/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './styles/tokens.css'
import './styles/night.css'
import './styles/classic.css'
import { toggleTheme, useTheme } from './theme'

function App() {
  const [session, toggle] = useState(false)
  const { reduced } = usePrefs()
  const light = useTheme() === 'light'
  return <div className={'app classic' + (reduced ? ' reduced' : '')}>
    <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
    <header><div className="header-inner">
      <Link className="brand" to="/" aria-label="KubeVerse home"><Logo variant="lockup" size={30} animated /></Link>
      <nav aria-label="Main">
        <NavLink end to="/"><Compass aria-hidden="true" /> Atlas</NavLink>
        <NavLink to="/missions"><BookOpen aria-hidden="true" /> Missions</NavLink>
        <NavLink to="/practice"><Trophy aria-hidden="true" /> Practice</NavLink>
      </nav>
      <div className="header-tools">
        <label className="toggle"><input type="checkbox" checked={reduced} onChange={e => setPrefs({ reduced: e.target.checked })} /> Reduce motion</label>
        <button className="session-btn" aria-expanded={session} onClick={() => toggle(!session)}><i aria-hidden="true" /> Tab session</button>
        <button aria-label={light ? 'Use dark theme' : 'Use light theme'} className="ghost" onClick={() => toggleTheme()}>{light ? <Moon size={17} /> : <Sun size={17} />}</button>
      </div>
    </div></header>
    {session && <section className="session-panel" aria-label="Tab session">
      <button className="ghost" onClick={() => toggle(false)} aria-label="Close session information"><X size={15} /></button>
      <h2>Tab session</h2>
      <p>Progress is a replayable journal of operations saved in this tab's sessionStorage. Refreshing resumes; closing the tab ends the session. A duplicated tab copies progress and then diverges. Nothing is sent to a server.</p>
      <button className="danger" onClick={() => confirm('Erase all KubeVerse progress in this tab?') && resetSession()}>Reset session</button>
    </section>}
    <Routes>
      <Route path="/" element={<Atlas />} />
      <Route path="/missions" element={<MissionIndex />} />
      <Route path="/world/:world" element={<WorldIndex />} />
      <Route path="/mission/:id" element={<StageRoute />} />
      <Route path="/practice" element={<Exam />} />
      <Route path="/tokens" element={<Tokens />} />
      <Route path="*" element={<main className="page" id="main"><h1>Unknown location</h1><Link to="/">Return to the atlas</Link></main>} />
    </Routes>
  </div>
}

createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>)
