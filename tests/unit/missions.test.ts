import { describe, expect, it } from 'vitest'
import { apply, startFrame, type Frame, type Op } from '../../src/sim/kernel'
import { chart } from '../../src/content/fixtures'
import { missions } from '../../src/content/catalog'
import { missionSummaries } from '../../src/content/summaries'

type Script = (string | number | Op | ((f: Frame) => string))[]

function run(id: string, script: Script) {
  let f: Frame = startFrame(id)
  const log: string[] = []
  for (const raw of script) {
    const s = typeof raw === 'function' ? raw(f) : raw
    const ops: Op[] = typeof s === 'number' ? Array.from({ length: s }, () => ({ type: 'step' as const })) : typeof s === 'string' ? [{ type: 'command', input: s }] : [s]
    for (const op of ops) {
      f = apply(f, op)
      if (op.type === 'command') { const l = f.lines.at(-1)!; log.push((l.success ? '$ ' : '! ') + l.input + '\n' + l.output) }
    }
  }
  return { f, log }
}

const values = chart('x')['x/values.yaml']
const web = (n: number) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: ${n}
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 200m
              memory: 128Mi
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 80
`

export const walkthroughs: Record<string, Script> = {
  'living-cluster': ['kubectl get nodes', 'kubectl apply -f deployment.yaml', 6, 'kubectl expose deployment web --port=80', 'curl http://web',
    { type: 'fault', kind: 'disconnect', target: 'worker-01' }, 2, 'kubectl get nodes', 6, 'curl http://web'],
  'scale-out': ['kubectl scale deployment web --replicas=4', 5, 'curl http://web', 'curl http://web', 'curl http://web'],
  'packet-patrol': ['kubectl get endpointslices', 'curl http://web', 'curl http://web', { type: 'fault', kind: 'readiness', target: 'default/web' }, 1, 'curl http://web',
    { type: 'fault', kind: 'readiness-clear', target: 'default/web' }, 1, 'curl http://web'],
  'rolling-update': ['kubectl set image deployment/web nginx=nginx:1.28', 14, 'kubectl rollout history deployment/web', 'kubectl set image deployment/web nginx=nginx:9.9', 4, 'curl http://web', 'curl http://web', 'curl http://web', 'kubectl rollout undo deployment/web', 10],
  'selector-mismatch': ['curl http://api', 'kubectl describe service api', 'kubectl delete service api', 'kubectl expose deployment api --port=80', 'curl http://api'],
  'namespaces': ['kubectl get namespaces', 'kubectl create namespace staging', 'kubectl create deployment web --image=nginx:1.27 --replicas=2 -n staging', 5, 'kubectl expose deployment web --port=80 -n staging', 'curl http://web.staging'],
  'image-pull-backoff': ['kubectl get pods', 'kubectl get events', 'curl http://web', 'kubectl set image deployment/web nginx=nginx:1.27', 10, 'curl http://web'],
  'port-mismatch': ['curl http://api', 'kubectl get endpointslices', 'kubectl describe service api', 'kubectl delete service api', 'kubectl expose deployment api --port=80', 'curl http://api'],
  'pending-pods': ['kubectl get pods -o wide', 'kubectl get events', { type: 'save', path: '/workspace/web.yaml', text: web(3) }, 'kubectl apply -f web.yaml', 10],
  'cordon-maintenance': ['kubectl cordon worker-01', 'kubectl set image deployment/web nginx=nginx:1.28', 14, 'curl http://web', 'kubectl uncordon worker-01'],
  'self-healing-pods': ['kubectl get pods -o wide', f => 'kubectl delete pod ' + f.world.pods[0].name, 6, 'curl http://web', 'kubectl delete deployment web'],
  'frozen-container': [{ type: 'fault', kind: 'hang', target: 'default/web' }, 5, 'kubectl get pods', 'curl http://web', 'kubectl rollout restart deployment/web', 10, 'curl http://web'],
  'liveness-guard': ['kubectl get deployment web -o yaml', { type: 'fault', kind: 'hang', target: 'default/web' }, 3, 'kubectl get pods', 3, 'curl http://web'],
  'quota-wall': ['kubectl apply -f quota.yaml', 'kubectl apply -f web.yaml', 5, 'kubectl describe resourcequota team-quota -n team-a',
    { type: 'save', path: '/workspace/quota.yaml', text: 'apiVersion: v1\nkind: ResourceQuota\nmetadata:\n  name: team-quota\n  namespace: team-a\nspec:\n  hard:\n    pods: "5"\n' }, 'kubectl apply -f quota.yaml', 8],
  'drain-island': ['kubectl get pods -o wide', 'kubectl drain worker-02 --ignore-daemonsets', 8, 'curl http://web', 'kubectl scale deployment web --replicas=6', 5, 'kubectl uncordon worker-02', 6],
  'first-sync': ['argocd app get shop', 'argocd app diff shop', 'argocd app sync shop', 10, 'curl http://web'],
  'drift-self-heal': ['kubectl scale deployment web --replicas=5', 1, 'argocd app diff shop', 'argocd app set shop --self-heal', 8,
    { type: 'fault', kind: 'repo-down', target: 'git' }, 1, { type: 'fault', kind: 'repo-up', target: 'git' }, 3],
  'git-change-prune': [{ type: 'save', path: '/workspace/repo/apps/shop/web.yaml', text: web(3) }, 'git add -A', 'git commit -m "scale web to 3"', 'git push', 8,
    'git rm apps/shop/cache.yaml', 'git commit -m "retire cache"', 'git push', 2, 'argocd app sync shop --prune', 2],
  'render-values': ['helm template web charts/web', 'helm template web charts/web -f values-prod.yaml', 'helm template web charts/web -f values-prod.yaml --set image.tag=1.28', 'helm install web charts/web -f values-prod.yaml', 6],
  'upgrade-rollback': ['helm upgrade web charts/web --set image.tag=1.28', 10, 'helm upgrade web charts/web --set image.tag=9.9', 3, 'helm history web', 'helm rollback web 2', 10],
  'chart-to-cluster': ['argocd app get web', 'helm list -A', { type: 'save', path: '/workspace/repo/charts/web/values.yaml', text: values.replace('replicaCount: 2', 'replicaCount: 3') },
    'git add -A', 'git commit -m "web: 3 replicas"', 'git push', 10],
  sandbox: ['kubectl get pods'],
}

describe('mission walkthroughs', () => {
  for (const m of missions) {
    it(m.id + ' is completable through the engine', () => {
      const start = startFrame(m.id)
      expect(start.progress.every(p => p === null)).toBe(true)
      expect(walkthroughs[m.id], 'missing walkthrough').toBeDefined()
      const { f, log } = run(m.id, walkthroughs[m.id])
      const missing = m.steps.map((s, i) => (f.progress[i] ? '' : s.title)).filter(Boolean)
      if (missing.length) console.log(log.slice(-6).join('\n\n'), '\nEVENTS\n', f.world.events.slice(-15).map(e => e.tick + ' ' + e.type + ' ' + e.text).join('\n'))
      expect(missing).toEqual([])
    })
  }
})

describe('campaign mission summaries', () => {
  it('match the validated catalog', () => {
    expect(missionSummaries).toEqual(missions.map(({ id, world, title, summary, difficulty, durationMinutes, concepts, steps }) => ({ id, world, title, summary, difficulty, durationMinutes, concepts, objectives: steps.length })))
  })
})
