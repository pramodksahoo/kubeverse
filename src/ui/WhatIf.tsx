import { useState } from 'react'
import { runWhatIf, useWorld } from '../session'
import type { Op } from '../sim/kernel'
import type { FaultOffer } from '../content/schema'

export default function WhatIfPanel({ faults }: { faults: FaultOffer[] }) {
  const result = useWorld(s => s.whatif), ready = useWorld(s => s.ready)
  const [commands, setCommands] = useState('')
  const [fault, setFault] = useState(-1)
  const [ticks, setTicks] = useState(6)
  const ops: Op[] = [...(fault >= 0 ? [{ type: 'fault' as const, kind: faults[fault].kind, target: faults[fault].target }] : []), ...commands.split('\n').map(c => c.trim()).filter(Boolean).map(input => ({ type: 'command' as const, input }))].slice(0, 6)
  return <div className="whatif">
    <p className="muted">Runs two copies of the current world forward by the same number of ticks: one unchanged and one with your changes. Your real timeline is not touched.</p>
    <label>Commands for the alternate branch (one per line, up to 6)<textarea rows={3} value={commands} onChange={e => setCommands(e.target.value)} placeholder="kubectl scale deployment web --replicas=5" spellCheck={false} /></label>
    <div className="row">
      {faults.length > 0 && <label>Fault <select value={fault} onChange={e => setFault(+e.target.value)}><option value={-1}>none</option>{faults.map((f, i) => <option key={f.label} value={i}>{f.label}</option>)}</select></label>}
      <label>Ticks <input type="number" min={1} max={20} value={ticks} onChange={e => setTicks(Math.max(1, Math.min(20, +e.target.value || 1)))} /></label>
      <button className="btn sm go" disabled={!ready || !ops.length} onClick={() => runWhatIf(ops, ticks)}>Compare branches</button>
    </div>
    {result && <div>
      {result.output.length > 0 && <ul className="plain">{result.output.map((o, i) => <li key={i}><code>{o}</code></li>)}</ul>}
      {result.error && <p role="alert">{result.error}</p>}
      <table className="compare">
        <caption>After {result.ticks} ticks · {result.changed.length} difference(s)</caption>
        <thead><tr><th scope="col">Object</th><th scope="col">Current branch</th><th scope="col">What-if branch</th></tr></thead>
        <tbody>{[...new Set([...Object.keys(result.base), ...Object.keys(result.alternate)])].sort().map(k => <tr key={k} className={result.changed.includes(k) ? 'changed' : ''}><th scope="row">{k}</th><td>{result.base[k] ?? '—'}</td><td>{result.alternate[k] ?? '—'}</td></tr>)}</tbody>
      </table>
    </div>}
  </div>
}
