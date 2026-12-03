import { useEffect, useRef, useState } from 'react'
import { act, useWorld } from '../session'
import { completions } from '../sim/cli'

export default function Terminal({ suggestion }: { suggestion: string }) {
  const lines = useWorld(s => s.frame.lines), world = useWorld(s => s.frame.world), ready = useWorld(s => s.ready)
  const [value, set] = useState(suggestion)
  const [cursor, setCursor] = useState(-1)
  const [hint, setHint] = useState('')
  const input = useRef<HTMLInputElement>(null), log = useRef<HTMLDivElement>(null)
  useEffect(() => { set(suggestion); input.current?.focus() }, [suggestion])
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }) }, [lines])
  const history = lines.map(l => l.input)
  const names = [...world.nodes.map(n => n.name), ...world.pods.map(p => p.name), ...world.deployments.map(d => d.name), ...world.services.map(s => s.name), ...world.apps.map(a => a.name), ...world.releases.map(r => r.name),
    ...Object.keys(world.files).filter(f => f.startsWith(world.cwd + '/')).map(f => f.slice(world.cwd.length + 1))]
  const complete = () => {
    const words = value.split(' '), last = words.at(-1) ?? ''
    const pool = words.length === 1 || value.split(' ').length <= 3 ? [...completions.filter(c => c.startsWith(value)).map(c => c + ' '), ...names.filter(n => n.startsWith(last) && last).map(n => [...words.slice(0, -1), n].join(' '))] : names.filter(n => n.startsWith(last)).map(n => [...words.slice(0, -1), n].join(' '))
    const unique = [...new Set(pool)].filter(c => c !== value)
    if (unique.length === 1) { set(unique[0]); setHint('') } else if (unique.length > 1) setHint(unique.slice(0, 8).join('   '))
  }
  return <div className="terminal">
    <div ref={log} className="term-log" role="log" aria-label="Terminal transcript" aria-live="polite" tabIndex={0}>
      {!lines.length && <p className="muted">Virtual terminal. Commands mutate the simulated world only. Try <code>help</code>.</p>}
      {lines.map((l, i) => <div key={i} className={'term-entry' + (l.success ? '' : ' failed')}>
        <div className="term-input"><span aria-hidden="true">T{l.tick} $</span> {l.input}</div>
        {l.output && <pre>{l.success ? '' : 'error: '}{l.output}</pre>}
      </div>)}
    </div>
    {hint && <p className="term-hint" aria-live="polite">{hint}</p>}
    <form className="command" onSubmit={e => { e.preventDefault(); if (value.trim() && ready) { act({ type: 'command', input: value.trim() }); set(''); setCursor(-1); setHint('') } }}>
      <span aria-hidden="true">{world.cwd.replace('/workspace', '~')} $</span>
      <input ref={input} aria-label="Command" value={value} maxLength={512} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="kubectl get pods" onChange={e => { set(e.target.value); setHint('') }}
        onKeyDown={e => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            if (!history.length) return
            const next = e.key === 'ArrowUp' ? (cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1)) : (cursor < 0 ? -1 : cursor + 1)
            if (next < 0 || next >= history.length) { setCursor(-1); set('') } else { setCursor(next); set(history[next]) }
          }
          if (e.key === 'Tab' && value) { e.preventDefault(); complete() }
          if (e.ctrlKey && e.key === 'l') { e.preventDefault(); act({ type: 'command', input: 'clear' }) }
        }} />
      <button className="btn sm" disabled={!ready}>Run</button>
    </form>
  </div>
}
