import { describe, expect, it } from 'vitest'
import { applyOp, initial, matchCommand, readyCount, SCENARIOS, shownPhase, stateAt, validate } from '../../src/game/arch'
import { EDGES } from '../../src/data/architecture/map'
import type { ClusterState, ScenarioId } from '../../src/data/architecture/types'

const sc = (id: ScenarioId) => SCENARIOS.find(s => s.id === id)!
const final = (id: ScenarioId) => stateAt(sc(id), sc(id).steps.length)
const pods = (S: ClusterState) => S.pods.map(p => `${p.name}@${p.node}/${p.slot}:${shownPhase(S, p)}`).sort()

describe('architecture data', () => {
  it('has the seven scenarios with the documented step counts', () => {
    expect(SCENARIOS.map(s => s.id)).toEqual(['apply', 'scale', 'delete', 'get', 'logs', 'ext', 'hb'])
    expect(sc('apply').steps).toHaveLength(17)
  })

  it.each(SCENARIOS.map(s => [s.id, s] as const))('%s: every step references real edges, components, internal stages and valid operations', (_, s) => {
    expect(validate(s)).toEqual([])
  })

  it('reports bad references', () => {
    const bad = { ...sc('get'), steps: [{ ...sc('get').steps[0], fl: [{ e: 'etcd_sched', k: 'req' as const, l: '', rev: false, par: false }], x: { c: 'api' as const, hl: [9] } }] }
    expect(validate(bad).join('\n')).toMatch(/unknown edge etcd_sched[\s\S]*stage 9 out of range/)
  })

  it('keeps the control plane hub and spoke: etcd, scheduler and controller manager only connect to the API server', () => {
    for (const e of Object.values(EDGES)) {
      const ends = [e.from, e.to]
      if (ends.some(x => ['etcd', 'sched', 'cm'].includes(x))) expect(ends).toContain('api')
    }
  })

  it('labels the documented ports', () => {
    expect(EDGES.kc_api.lab).toBe('HTTPS :6443')
    expect(EDGES.api_etcd.lab).toBe('gRPC :2379')
    expect(EDGES.api_kl1.lab).toBe('kubelet :10250')
    expect(EDGES.kl_rt1.lab).toBe('CRI')
    expect(EDGES.cni_ovl.lab).toBe('VXLAN UDP :8472')
    expect(EDGES.lb_kp2.lab).toBe('NodePort :30080')
    expect(EDGES.user_lb.lab).toBe('HTTPS :443')
  })
})

describe('replay', () => {
  it.each(SCENARIOS.map(s => [s.id, s] as const))('%s: state at step N equals replaying steps 0..N, forward and backward', (_, s) => {
    const forward = s.steps.map((__, i) => stateAt(s, i + 1))
    for (let i = s.steps.length - 1; i >= 0; i--) expect(stateAt(s, i + 1)).toEqual(forward[i])
    const S = initial(s)
    s.steps.forEach((st, i) => { S.hot = []; st.ops.forEach(o => applyOp(S, o)); expect(S).toEqual(forward[i]) })
  })

  it('does not share state between replays', () => {
    const a = stateAt(sc('scale'), 4)
    a.pods.length = 0
    expect(stateAt(sc('scale'), 4).pods).toHaveLength(5)
  })

  it('throws on a bind into a taken slot', () => {
    const S = stateAt(sc('scale'), 4)
    expect(() => applyOp(S, { op: 'bind', binds: [['web-t5hc', 1, 0]] })).toThrow(/taken/)
  })
})

describe('final states', () => {
  it('apply: from nothing to three Running Pods across both nodes', () => {
    const S = final('apply')
    expect(stateAt(sc('apply'), 0).pods).toEqual([])
    expect(pods(S)).toEqual(['web-4glq@1/0:Running', 'web-k9d3@2/0:Running', 'web-x7m2@1/1:Running'])
    expect(S.desired).toBe(3)
    expect(S.keys).toEqual(expect.arrayContaining(['/registry/deployments/default/web', '/registry/replicasets/default/web-7d9c']))
    expect(S.pods.every(p => p.ip.startsWith('10.244.'))).toBe(true)
  })
  it('scale: five Running, two new on worker-02', () => {
    const S = final('scale')
    expect(S.desired).toBe(5)
    expect(readyCount(S)).toBe(5)
    expect(S.pods.filter(p => p.node === 2)).toHaveLength(3)
  })
  it('delete: web-x7m2 is gone and a replacement runs on worker-02', () => {
    const S = final('delete'), mid = stateAt(sc('delete'), 2)
    expect(mid.pods.find(p => p.name === 'web-x7m2')!.phase).toBe('Terminating')
    expect(S.pods.map(p => p.name)).not.toContain('web-x7m2')
    expect(S.keys).not.toContain('/registry/pods/default/web-x7m2')
    expect(pods(S)).toContain('web-t5hc@2/1:Running')
    expect(readyCount(S)).toBe(3)
  })
  it.each(['get', 'logs', 'ext'] as const)('%s: read and data paths change nothing', id => {
    expect(final(id)).toEqual({ ...initial(sc(id)), hot: [] })
  })
  it('hb: worker-01 goes down, its Pods show Unknown, are evicted and replaced on worker-02', () => {
    const silent = stateAt(sc('hb'), 3)
    expect(pods(silent).filter(p => p.includes('@1/'))).toEqual(['web-4glq@1/0:Unknown', 'web-x7m2@1/1:Unknown'])
    expect(readyCount(silent)).toBe(1)
    const S = final('hb')
    expect(S.down[1]).toBe(true)
    expect(S.pods.every(p => p.node === 2)).toBe(true)
    expect(readyCount(S)).toBe(3)
  })
})

describe('command matcher', () => {
  it.each([
    ['kubectl apply -f deployment.yaml', 'apply', null], ['kubectl create -f web.yaml', 'apply', /deployment\.yaml/],
    ['kubectl scale deployment web --replicas=5', 'scale', null], ['kubectl  scale deploy/web --replicas=7', 'scale', /3 to 5/],
    ['kubectl delete pod web-x7m2', 'delete', null], ['kubectl delete pod web-4glq', 'delete', /web-x7m2/],
    ['kubectl get pods', 'get', null], ['kubectl get po -o wide', 'get', null],
    ['kubectl logs web-x7m2', 'logs', null], ['kubectl exec -it web-x7m2 -- sh', 'logs', /exec/],
    ['curl https://shop.example.com', 'ext', null], ['kubelet heartbeat', 'hb', null],
  ])('%s → %s', (cmd, id, note) => {
    const m = matchCommand(cmd)!
    expect(m.sc.id).toBe(id)
    if (note) expect(m.note).toMatch(note as RegExp)
    else expect(m.note).toBeNull()
  })
  it.each(['', '   ', 'rm -rf /', 'kubectl get svc', 'helm install web'])('%j is unsupported', cmd => {
    expect(matchCommand(cmd)).toBeNull()
  })
})
