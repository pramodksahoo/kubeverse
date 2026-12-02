import { useState } from 'react'
import { Check, ChevronDown, ChevronUp, Code2, Flag, Lightbulb } from 'lucide-react'
import type { Mission } from '../content/catalog'
import type { Frame } from '../sim/kernel'
import { getPrediction, savePrediction, usePredictions } from '../session'

export default function MissionCard({ mission, frame, onSuggest, collapsed, setCollapsed }: { mission: Mission; frame: Frame; onSuggest: (cmd: string) => void; collapsed: boolean; setCollapsed: (v: boolean) => void }) {
  usePredictions(s => s.version)
  const [showAll, setShowAll] = useState(false)
  const done = frame.progress.map(Boolean)
  const next = done.findIndex(d => !d)
  const step = next >= 0 ? mission.steps[next] : null
  const choice = next >= 0 ? getPrediction(mission.id, next) : undefined
  const sandbox = mission.id === 'sandbox'
  return <section className={'mission-card' + (collapsed ? ' collapsed' : '')} aria-label="Mission">
    <header>
      <span className="icon-tile" aria-hidden="true">{step ? <Flag size={16} /> : <Check size={16} />}</span>
      <div>
        <small>{sandbox ? 'FREE EXPLORATION' : step ? `OBJECTIVE ${next + 1} OF ${mission.steps.length}` : 'DEBRIEF'}</small>
        <h2>{step ? step.title : 'Mission complete'}</h2>
      </div>
      <button className="ghost" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand mission card' : 'Collapse mission card'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
    </header>
    {!collapsed && <div className="mission-body">
      {done.every(d => !d) && <p className="narrative">{mission.narrative}</p>}
      {step ? <>
        <p>{step.instruction}</p>
        {step.prediction && <fieldset className="prediction">
          <legend><Lightbulb size={14} /> Predict first: {step.prediction.prompt}</legend>
          {step.prediction.choices.map((c, i) => <label key={c} className={choice !== undefined ? (i === step.prediction!.answer ? 'right' : i === choice ? 'wrong' : '') : ''}>
            <input type="radio" name={'pred' + next} checked={choice === i} onChange={() => savePrediction(mission.id, next, i)} /> {c}
          </label>)}
          {choice !== undefined && <p role="status">{choice === step.prediction.answer ? 'Correct. ' : 'Not quite. '}{step.prediction.explanation} Now run it and check the world.</p>}
        </fieldset>}
        {step.command && <div className="row"><button onClick={() => onSuggest(step.command!)}><Code2 size={15} /> Put <code>{step.command}</code> in the terminal</button></div>}
        {step.alternatives?.length ? <p className="muted">Also valid: {step.alternatives.map(a => <code key={a}>{a}</code>)}</p> : null}
      </> : <p>{mission.debrief}</p>}
      <button className="link" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Hide' : 'Show'} all objectives</button>
      {showAll && <ol className="objectives">{mission.steps.map((s, i) => <li key={s.title} className={done[i] ? 'done' : i === next ? 'current' : ''}><span>{done[i] ? '✓' : i === next ? '▸' : '○'}</span> {s.title}{done[i] && frame.progress[i] ? <small> · tick {frame.progress[i]!.tick}</small> : null}</li>)}</ol>}
    </div>}
  </section>
}
