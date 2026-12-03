import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getExam, getProgress, getWarning, saveExam } from '../sessionStore'
import { summaryById } from '../content/summaries'
import { Icon } from '../game/Icon'

interface Question { id: string; area: string; prompt: string; choices: string[]; correct: number[]; explanation: string; mission: string }

/** Original practice questions. Multi-answer questions earn partial credit: (right picks − wrong picks) / right answers, floored at 0. */
export const questions: Question[] = [
  { id: 'svc-ready', area: 'Kubernetes networking', mission: 'packet-patrol', prompt: 'A Deployment has three Running Pods and only one passes its readiness probe. Which Pods receive new Service traffic?', choices: ['All three Running Pods', 'Only the Ready Pod', 'None until all three are Ready'], correct: [1], explanation: 'Only Ready Pods are published as ready endpoints in the EndpointSlice.' },
  { id: 'node-detect', area: 'Kubernetes control plane', mission: 'living-cluster', prompt: 'A worker loses its network. Which statements are true right afterwards? (choose all that apply)', choices: ['The node immediately shows NotReady', 'Its Pods may still be listed as endpoints for a while', 'The node controller waits for missed heartbeats before acting', 'The ReplicaSet instantly creates replacements'], correct: [1, 2], explanation: 'Detection waits for the node-monitor grace period; eviction comes later still, and replacement Pods are only created after the old Pods are deleted.' },
  { id: 'rollout', area: 'Kubernetes workloads', mission: 'rolling-update', prompt: 'You change the container image of a Deployment. What does the Deployment controller create?', choices: ['A new ReplicaSet, scaling it up while the old one scales down', 'New containers inside the existing Pods', 'A new Deployment revision without new Pods'], correct: [0], explanation: 'A changed Pod template hashes to a new ReplicaSet; the rolling update shifts replicas between ReplicaSets.' },
  { id: 'selfheal', area: 'GitOps', mission: 'drift-self-heal', prompt: 'Someone runs kubectl scale on an Argo CD managed Deployment with automated sync but self-heal off. What happens?', choices: ['Argo CD reverts it immediately', 'The app shows OutOfSync and the manual change stays until a sync', 'Argo CD deletes the Deployment'], correct: [1], explanation: 'Automated sync reacts to new Git revisions. Reverting live drift additionally needs selfHeal.' },
  { id: 'repo-down', area: 'GitOps', mission: 'drift-self-heal', prompt: 'The Git repository becomes unreachable. Which are true? (choose all that apply)', choices: ['Argo CD deletes resources it can no longer see in Git', 'Sync status becomes Unknown with a ComparisonError', 'Running workloads keep serving', 'Pods restart'], correct: [1, 2], explanation: 'Without desired state Argo CD cannot compare, but it never treats a fetch failure as an instruction to delete.' },
  { id: 'prune', area: 'GitOps', mission: 'git-change-prune', prompt: 'A manifest is removed from Git and the app syncs without prune. What happens to the live resource?', choices: ['It is deleted', 'It keeps running and is flagged as requiring pruning', 'Sync fails'], correct: [1], explanation: 'Pruning is opt-in. Without it the orphan stays and the app remains OutOfSync.' },
  { id: 'precedence', area: 'Helm', mission: 'render-values', prompt: 'Which source wins for the same key: chart values.yaml, -f prod.yaml, or --set?', choices: ['values.yaml', '-f prod.yaml', '--set'], correct: [2], explanation: 'Precedence is chart defaults, then each -f file in order, then --set flags.' },
  { id: 'helm-status', area: 'Helm', mission: 'upgrade-rollback', prompt: 'helm upgrade (without --wait) ships an image that cannot be pulled. Which are true? (choose all that apply)', choices: ['The new release revision is marked deployed', 'Helm marks the revision failed', 'kubectl rollout status shows the Deployment is not progressing', 'helm rollback creates a new revision number'], correct: [0, 2, 3], explanation: 'Helm records what the API accepted; workload health is visible through the Deployment. Rollback appends a revision.' },
  { id: 'argo-helm', area: 'Integration', mission: 'chart-to-cluster', prompt: 'Argo CD deploys a Helm chart from Git. What does helm list show?', choices: ['A release per Application', 'No release: Argo CD renders the chart and applies manifests itself', 'Only failed releases'], correct: [1], explanation: 'Argo CD uses Helm as a renderer; Git history, not Helm release history, is the rollback path.' },
]

export const practical = ['living-cluster', 'selector-mismatch', 'drift-self-heal', 'upgrade-rollback']

export function score(q: Question, picks: number[]) {
  const right = picks.filter(p => q.correct.includes(p)).length, wrong = picks.length - right
  return Math.max(0, (right - wrong) / q.correct.length)
}

export default function Exam() {
  const [state, setState] = useState(() => getExam() ?? { answers: {}, submitted: false })
  const update = (next: typeof state) => { setState(next); saveExam(next) }
  const toggle = (q: Question, i: number) => {
    const cur = state.answers[q.id] ?? []
    const picks = q.correct.length === 1 ? [i] : cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i].sort()
    update({ ...state, answers: { ...state.answers, [q.id]: picks } })
  }
  const theory = questions.reduce((s, q) => s + score(q, state.answers[q.id] ?? []), 0)
  const prac = practical.map(id => { const p = getProgress(id); const m = summaryById(id); return { m, done: p ? p.filter(Boolean).length : 0, total: m.objectives } })
  const pracScore = prac.reduce((s, x) => s + x.done / x.total, 0)
  const answered = questions.filter(q => (state.answers[q.id] ?? []).length).length
  const pct = Math.round(((theory + pracScore) / (questions.length + practical.length)) * 100)
  return <main className="wrap screen exam" id="main" tabIndex={-1}>
    <p className="crumbs"><Link to="/"><Icon name="compass" />Campaign</Link><span aria-hidden="true">/</span><Link to="/atlas">Atlas</Link></p>
    <div className="hd"><div><span className="tag gold"><Icon name="trophy" />Practice arena</span><h1>Readiness check</h1>
      <p>Untimed and unproctored. {questions.length} concept questions (multi-answer questions earn partial credit) and {practical.length} practical recoveries graded from your simulation state in this tab.</p></div>
      <div className="exam-meter" aria-hidden="true"><b>{answered}</b>/{questions.length}<span>answered</span></div></div>
    <form onSubmit={e => { e.preventDefault(); update({ ...state, submitted: true }) }} className="exam-grid">
      <div className="exam-qs">{questions.map((q, n) => {
        const picks = state.answers[q.id] ?? [], multi = q.correct.length > 1
        return <fieldset key={q.id} className="question panel" disabled={state.submitted}>
          <legend><span className="q-n">{n + 1}</span><small>{q.area}{multi ? ' · choose all that apply' : ''}</small><span className="q-p">{q.prompt.replace(' (choose all that apply)', '')}</span></legend>
          <div className="choices">{q.choices.map((c, i) => <label key={c} className={'choice ' + (state.submitted ? (q.correct.includes(i) ? 'right' : picks.includes(i) ? 'wrong' : '') : '')}>
            <input type={multi ? 'checkbox' : 'radio'} name={q.id} checked={picks.includes(i)} onChange={() => toggle(q, i)} /><span>{c}</span>
          </label>)}</div>
          {state.submitted && <p role="note" className="q-note"><b>{Math.round(score(q, picks) * 100)}%</b> · {q.explanation} <Link to={'/mission/' + q.mission}>Explore in {summaryById(q.mission).title}</Link></p>}
        </fieldset>
      })}</div>
      <aside className="exam-side">
        <section className="panel practical">
          <h2>Practical recoveries</h2>
          <p className="muted">Scored from objectives the simulation verified in your missions. Open a mission, complete it, then return.</p>
          <ul>{prac.map(x => <li key={x.m.id}><Link to={'/mission/' + x.m.id}>{x.m.title}</Link><div className="bar" aria-hidden="true"><i style={{ width: (x.done / x.total) * 100 + '%' }} /></div><span className="mono">{x.done}/{x.total} objectives verified</span></li>)}</ul>
        </section>
        {state.submitted ? <section className="panel result" role="status">
          <h2>Score: {pct}%</h2>
          <p>Concepts {theory.toFixed(1)}/{questions.length} · Practical {pracScore.toFixed(1)}/{practical.length}. Practice scores show where to explore next. They are not a certification.</p>
          <button type="button" className="btn" onClick={() => update({ answers: {}, submitted: false })}><Icon name="replay" />Retry</button>
        </section> : <button className="btn go lg submit" disabled={answered < questions.length}>Submit for grading ({answered}/{questions.length} answered)</button>}
        {getWarning() && <p role="alert" className="warn-note">{getWarning()}</p>}
      </aside>
    </form>
  </main>
}
