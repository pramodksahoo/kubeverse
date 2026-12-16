import { describe, expect, it } from 'vitest'
import { apply, replay, startFrame, stateHash, whatIf, JOURNAL_VERSION, type Frame, type Op } from '../../src/sim/kernel'
import { tokenize } from '../../src/sim/cli'

const cmd = (input: string): Op => ({ type: 'command', input })
const steps = (n: number): Op[] => Array.from({ length: n }, () => ({ type: 'step' }))
const run = (f: Frame, ops: Op[]) => ops.reduce(apply, f)
const last = (f: Frame) => f.lines.at(-1)!

describe('terminal', () => {
  it('tokenizes quoted arguments', () => {
    expect(tokenize(`git commit -m "scale web to 3" --x='a b'`)).toEqual(['git', 'commit', '-m', 'scale web to 3', "--x=a b"])
  })

  it.each(['rm -rf /', 'kubectl port-forward svc/web 8080:80', 'curl https://example.com', 'helm repo add x https://charts.example'])('rejects unsupported "%s" without mutating state', input => {
    const before = startFrame('sandbox')
    const after = apply(before, cmd(input))
    expect(last(after).success).toBe(false)
    expect(stateHash(after.world)).toBe(stateHash(before.world))
  })
})

describe('kernel', () => {
  const ops = [cmd('kubectl apply -f deployment.yaml'), ...steps(4), cmd('kubectl expose deployment web --port=80'), cmd('curl http://web')]

  it('replays a journal to the identical state', () => {
    const live = run(startFrame('living-cluster'), ops)
    const replayed = replay({ version: JOURNAL_VERSION, ops, cursor: ops.length }, 'living-cluster')
    expect(stateHash(replayed.world)).toBe(stateHash(live.world))
    expect(replayed.progress).toEqual(live.progress)
  })

  it('seeks to an earlier cursor', () => {
    const early = replay({ version: JOURNAL_VERSION, ops, cursor: 1 }, 'living-cluster')
    expect(early.world.deployments.map(d => d.name)).toEqual(['web'])
    expect(early.world.services).toEqual([])
  })

  it('what-if compares branches without mutating the source frame', () => {
    const base = startFrame('scale-out')
    const snapshot = JSON.stringify(base)
    const result = whatIf(base, [cmd('kubectl scale deployment web --replicas=5')], 6)
    expect(JSON.stringify(base)).toBe(snapshot)
    expect(result.changed).toContain('deployment web')
    expect(result.alternate['deployment web']).toMatch(/^5\/5 ready/)
    expect(result.base['deployment web']).toMatch(/^1\/1 ready/)
  })
})

describe('helm', () => {
  it('applies chart defaults, then -f files, then --set', () => {
    const f = apply(startFrame('render-values'), cmd('helm template web charts/web -f values-prod.yaml --set image.tag=1.28'))
    const prov = Object.fromEntries(f.world.render!.provenance.map(p => [p.key, p]))
    expect(prov['image.tag']).toMatchObject({ value: '1.28', source: '--set image.tag=1.28' })
    expect(prov['replicaCount'].source).toBe('-f values-prod.yaml')
    expect(prov['image.repository'].source).toMatch(/chart default/)
  })

  it('fails explicitly for a missing chart and installs nothing', () => {
    const f = apply(startFrame('render-values'), cmd('helm install web charts/nope'))
    expect(last(f).success).toBe(false)
    expect(f.world.releases).toEqual([])
  })
})

describe('argo cd', () => {
  it('reports drift without self-heal and keeps workloads when the repo is down', () => {
    let f = run(startFrame('drift-self-heal'), [cmd('kubectl scale deployment web --replicas=5'), ...steps(2)])
    f = apply(f, cmd('argocd app get shop'))
    expect(last(f).output).toMatch(/OutOfSync/)
    expect(f.world.deployments.find(d => d.name === 'web')!.replicas).toBe(5)
    f = run(f, [{ type: 'fault', kind: 'repo-down', target: 'git' }, ...steps(2), cmd('argocd app get shop')])
    expect(last(f).output).toMatch(/Unknown/)
    expect(f.world.deployments.map(d => d.name)).toContain('web')
  })

  it('does not delete resources removed from Git unless prune is requested', () => {
    let f = run(startFrame('git-change-prune'), [cmd('git rm apps/shop/cache.yaml'), cmd('git commit -m "retire cache"'), cmd('git push'), ...steps(6)])
    expect(f.world.deployments.map(d => d.name)).toContain('cache')
    f = run(f, [cmd('argocd app sync shop --prune'), ...steps(3)])
    expect(f.world.deployments.map(d => d.name)).not.toContain('cache')
  })
})

describe('pod lifecycle and policy', () => {
  const web = (f: Frame) => f.world.pods.filter(p => p.app === 'web')
  const hang: Op = { type: 'fault', kind: 'hang', target: 'default/web' }

  it('replaces a deleted Pod with a new one', () => {
    let f = startFrame('self-healing-pods')
    const gone = web(f)[0].name
    f = run(f, [cmd('kubectl delete pod ' + gone), ...steps(6)])
    expect(web(f)).toHaveLength(3)
    expect(web(f).map(p => p.name)).not.toContain(gone)
  })

  it('restarts a hung container only when a liveness probe exists', () => {
    const guarded = run(startFrame('liveness-guard'), [hang, ...steps(6)])
    expect(web(guarded).map(p => p.restarts)).toEqual([1, 1, 1])
    expect(web(guarded).every(p => p.ready)).toBe(true)
    const bare = run(startFrame('frozen-container'), [hang, ...steps(6)])
    expect(web(bare).every(p => p.restarts === 0 && !p.ready && p.hung !== null)).toBe(true)
  })

  it('rollout restart replaces every Pod', () => {
    const before = web(startFrame('self-healing-pods')).map(p => p.name)
    const f = run(startFrame('self-healing-pods'), [cmd('kubectl rollout restart deployment/web'), ...steps(12)])
    expect(web(f)).toHaveLength(3)
    expect(web(f).some(p => before.includes(p.name))).toBe(false)
  })

  it('stops creating Pods at the quota and resumes when it is raised', () => {
    let f = run(startFrame('quota-wall'), [cmd('kubectl apply -f quota.yaml'), cmd('kubectl apply -f web.yaml'), ...steps(6)])
    expect(f.world.pods).toHaveLength(3)
    expect(f.world.events.some(e => e.type === 'FailedCreate')).toBe(true)
    f = run(f, [cmd('kubectl create quota team-quota --hard=pods=5 -n team-a')])
    expect(last(f).success).toBe(false)
    f = run(f, [cmd('kubectl delete resourcequota team-quota -n team-a'), ...steps(6)])
    expect(f.world.pods).toHaveLength(5)
  })

  it('drain cordons the node and moves its Pods', () => {
    const f = run(startFrame('drain-island'), [cmd('kubectl drain worker-02'), ...steps(6)])
    expect(f.world.nodes.find(n => n.name === 'worker-02')?.cordoned).toBe(true)
    expect(web(f)).toHaveLength(4)
    expect(web(f).every(p => p.node === 'worker-01')).toBe(true)
  })
})
