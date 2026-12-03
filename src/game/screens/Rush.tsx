import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../Icon'
import { confetti, sfx } from '../feedback'
import { gainXP, giveBadge } from '../award'

/** Alert drill. Option 0 is always the right first move; the order is shuffled per question. */
export const SCN = [
  { pg: 'Pods stuck in Pending', ev: 'web-7f9c   0/1   Pending   0   4m\n(no events shown yet)', q: 'web-7f9c has been Pending for 4 minutes. What do you run first?', o: ['kubectl describe pod web-7f9c', 'kubectl delete node worker-02', 'kubectl scale deployment web --replicas=0'], why: 'The Events section at the bottom of describe says why scheduling failed, for example Insufficient cpu.' },
  { pg: 'CrashLoopBackOff', ev: 'web-2k4n   0/1   CrashLoopBackOff   6 (45s ago)', q: 'The container restarts every few seconds. Where do you look?', o: ['kubectl logs web-2k4n --previous', 'kubectl drain worker-01', 'kubectl get nodes'], why: '--previous prints the logs of the container that just died. That is where the crash message is.' },
  { pg: 'Service with no endpoints', ev: 'kubectl get endpoints api\napi   <none>', q: 'Every api Pod is Running, yet the Service has no endpoints. What do you check?', o: ['kubectl describe svc api', 'kubectl rollout restart deployment api', 'kubectl delete svc api'], why: "Compare the Service's Selector with the Pod labels. A mismatch leaves the endpoint list empty." },
  { pg: 'ImagePullBackOff', ev: 'Failed to pull image "nginx:1.277": not found', q: 'The tag has a typo. Which command fixes the Deployment?', o: ['kubectl set image deployment/web web=nginx:1.27', 'kubectl scale deployment web --replicas=10', 'kubectl drain worker-01'], why: 'Setting the image to a tag that exists triggers a fresh rollout. More replicas would only repeat the failure.' },
  { pg: 'Bad rollout', ev: 'deployment web: 2 of 4 updated\nnew Pods failing readiness', q: 'The new version is failing and users see errors. Fastest safe move?', o: ['kubectl rollout undo deployment/web', 'kubectl delete deployment web', 'kubectl cordon worker-01'], why: 'rollout undo returns to the previous ReplicaSet, which was healthy. Deleting the Deployment makes it worse.' },
  { pg: 'Node NotReady', ev: 'worker-03   NotReady   41d', q: 'worker-03 is gone and its Pods must run elsewhere. What do you run?', o: ['kubectl drain worker-03 --ignore-daemonsets', 'kubectl cordon worker-03', 'kubectl delete pod --all'], why: 'Drain evicts the workloads. Cordon only stops new Pods from landing and leaves the broken ones in place.' },
  { pg: 'OOMKilled', ev: 'Last State: Terminated\nReason: OOMKilled (exit 137)', q: 'The container keeps getting OOMKilled. What changes?', o: ['kubectl set resources deployment/web --limits=memory=512Mi', 'kubectl scale deployment web --replicas=1', 'kubectl cordon worker-01'], why: 'OOMKilled means the memory limit is lower than what the process needs. Raise the limit or fix the leak.' },
  { pg: 'Argo CD says OutOfSync', ev: 'shop   OutOfSync   Healthy\nlive replicas: 5, Git says: 3', q: 'Someone scaled production by hand. Return it to what Git declares.', o: ['argocd app sync shop', 'argocd app delete shop', 'kubectl edit deployment web'], why: 'Sync re-applies the manifests from Git, so the cluster matches the declared state again.' },
]
const N = 6, LIMIT = 12000
const shuffle = <T,>(a: readonly T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[b[i], b[j]] = [b[j], b[i]] } return b }
export const rushStars = (score: number) => (score >= 5 ? 3 : score >= 3 ? 2 : score >= 1 ? 1 : 0)

type Q = { s: (typeof SCN)[number]; opts: { c: string; ok: boolean }[] }
type Run = { list: Q[]; i: number; score: number; streak: number; xp: number; hearts: number; picked: number | null | undefined; end: boolean }

export default function Rush() {
  const nav = useNavigate()
  const [r, setR] = useState<Run | null>(null)
  const tm = useRef(0)
  const [left, setLeft] = useState(LIMIT / 1000)
  const nextRef = useRef<HTMLButtonElement>(null)
  const optRefs = useRef<(HTMLButtonElement | null)[]>([])

  const answer = (k: number | null) => setR(cur => {
    if (!cur || cur.end || cur.picked !== undefined) return cur
    clearTimeout(tm.current)
    const ok = k !== null && cur.list[cur.i].opts[k].ok
    const n = { ...cur, picked: k }
    if (ok) { n.score++; n.streak++; const x = 10 + 2 * (n.streak - 1); n.xp += x; queueMicrotask(() => { gainXP(x, optRefs.current[k!]); sfx('ok') }) }
    else { n.streak = 0; n.hearts--; queueMicrotask(() => sfx('bad')) }
    return n
  })

  const q = r && !r.end ? r.list[r.i] : null
  const answered = r?.picked !== undefined

  useEffect(() => {
    if (!q || answered) return
    setLeft(LIMIT / 1000)
    tm.current = window.setTimeout(() => answer(null), LIMIT)
    const iv = setInterval(() => setLeft(v => Math.max(0, v - 1)), 1000)
    return () => { clearTimeout(tm.current); clearInterval(iv) }
  }, [q, answered])
  useEffect(() => { if (answered) nextRef.current?.focus() }, [answered])
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input,textarea,select') || !q || answered) return
      const k = +e.key - 1
      if (k >= 0 && k < q.opts.length) answer(k)
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [q, answered])

  const start = () => {
    sfx('click')
    setR({ list: shuffle(SCN).slice(0, N).map(s => ({ s, opts: shuffle(s.o.map((c, k) => ({ c, ok: k === 0 }))) })), i: 0, score: 0, streak: 0, xp: 0, hearts: 3, picked: undefined, end: false })
  }
  const next = () => {
    if (!r) return
    if (r.i + 1 >= N || r.hearts <= 0) {
      if (r.score >= 5) { giveBadge('rush'); confetti(60) }
      setR({ ...r, end: true })
    } else setR({ ...r, i: r.i + 1, picked: undefined })
  }

  let body
  if (!r) body = <div className="panel q rush-intro">
    <div className="bell-big" aria-hidden="true"><Icon name="bell" /></div>
    <h2>Pager Rush</h2>
    <p>Six alerts. Twelve seconds each. Pick the command you would run first. Streaks add bonus XP and wrong calls cost error budget. Keys 1 to 3 answer.</p>
    <button className="btn go lg" onClick={start} autoFocus><Icon name="play" />Start the rush</button>
  </div>
  else if (r.end) {
    const st = rushStars(r.score)
    body = <div className="panel q rush-intro">
      <h2>{r.hearts <= 0 ? 'Out of error budget' : 'Rush complete'}</h2>
      <div className="bigstars" role="img" aria-label={`${st} of 3 stars`}>{[0, 1, 2].map(i => <svg key={i} viewBox="0 0 24 24" className={i < st ? 'on' : ''} style={{ '--d': 0.25 + i * 0.25 + 's' } as CSSProperties} aria-hidden="true"><use href="#i-star" /></svg>)}</div>
      <div className="xps"><span className="tag ok">{r.score} of {N} correct</span><span className="tag gold">+{r.xp} XP</span></div>
      <p>{r.score >= 5 ? 'Calm hands on call. That is a Rush hour badge.' : 'Every miss came with its reason. Run it again and the same alerts will feel easier.'}</p>
      <div className="macts"><button className="btn go lg" onClick={start} autoFocus><Icon name="replay" />Go again</button><button className="btn ghost" onClick={() => nav('/')}>Back to the map</button></div>
    </div>
  } else {
    const { s, opts } = q!, ok = answered && r.picked !== null && opts[r.picked!].ok
    body = <>
      <div className="drill-top">
        <span className="chip">{r.i + 1} of {N}</span>
        <div className="timer" aria-hidden="true"><i style={{ transform: `scaleX(${left / (LIMIT / 1000)})` }} /></div>
        <span className="xpnum">{left}s<span className="sr"> left</span></span>
        <span className="hearts" role="img" aria-label={`${r.hearts} of 3 hearts left`}>{[0, 1, 2].map(i => <svg key={i} viewBox="0 0 24 24" className={i >= r.hearts ? 'lost' : ''} aria-hidden="true"><use href="#i-heart" /></svg>)}</span>
        {r.streak > 1 && <span className="combo"><Icon name="flame" />{r.streak}</span>}
      </div>
      <div className="panel q">
        <div className="pg"><Icon name="bell" /><h2>{s.pg}</h2></div>
        <div className="ev">{s.ev}</div>
        <p className="qq">{s.q}</p>
        <div className="opts-d" role="group" aria-label="Your first command">{opts.map((o, k) => <button key={k} ref={el => { optRefs.current[k] = el }} disabled={answered}
          className={'od' + (answered && o.ok ? ' ok' : '') + (answered && r.picked === k && !o.ok ? ' no' : '')} onClick={() => answer(k)}><kbd>{k + 1}</kbd><span>{o.c}</span></button>)}</div>
        {answered && <div role="status"><div className="why"><b>{ok ? 'Right.' : r.picked !== null ? 'Not that one.' : 'Time is up.'}</b> {s.why}</div>
          <div className="rush-next"><button className="btn go" ref={nextRef} onClick={next}>{r.i + 1 >= N || r.hearts <= 0 ? 'See results' : 'Next alert'}</button></div></div>}
      </div>
    </>
  }

  return <main className="wrap screen" id="main" tabIndex={-1}>
    <h1 className="sr">Pager Rush</h1>
    <div className="drill">{body}</div>
  </main>
}
