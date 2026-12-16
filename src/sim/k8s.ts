import { event, key, type Deployment, type Pod, type ReplicaSet, type Request, type Service, type Template, type World } from './model'
import type { ResourceSpec } from './manifest'
import { fail, fnv, kubeSuffix, stableStringify } from './util'

export const DETECT_AFTER = 2
export const EVICT_AFTER = 4
export const LIVENESS_AFTER = 2

export const templateHash = (t: Template) => kubeSuffix(stableStringify(t), 5)
export const sameTemplate = (a: Template, b: Template) => stableStringify(a) === stableStringify(b)

export function nodeOf(w: World, pod: Pod) {
  return w.nodes.find(n => n.name === pod.node)
}

/** Ready as reported by the control plane: the Pod condition and its node's observed status. */
export function isReady(w: World, pod: Pod) {
  const node = nodeOf(w, pod)
  return pod.ready && !!node && !node.notReady
}

export const podsOf = (w: World, d: Deployment) => w.pods.filter(p => p.namespace === d.namespace && p.app === d.name)
export const replicaSetsOf = (w: World, d: Deployment) => w.replicaSets.filter(r => r.namespace === d.namespace && r.deployment === d.name)
export const findDeployment = (w: World, ns: string, name: string) => w.deployments.find(d => d.namespace === ns && d.name === name)
export const findService = (w: World, ns: string, name: string) => w.services.find(s => s.namespace === ns && s.name === name)

export function currentReplicaSet(w: World, d: Deployment) {
  return replicaSetsOf(w, d).find(r => r.hash === templateHash(d.template))
}

export function deploymentStatus(w: World, d: Deployment) {
  const pods = podsOf(w, d)
  const current = currentReplicaSet(w, d)
  const updated = current ? pods.filter(p => p.replicaSet === current.name) : []
  const ready = pods.filter(p => isReady(w, p))
  return {
    desired: d.replicas,
    current: pods.length,
    updated: updated.length,
    ready: ready.length,
    available: updated.filter(p => isReady(w, p)).length,
    complete: updated.length === d.replicas && pods.length === d.replicas && updated.every(p => isReady(w, p)),
    failing: pods.some(p => p.phase === 'ImagePullBackOff'),
  }
}

export function endpoints(w: World, svc: Service) {
  return w.pods
    .filter(p => p.namespace === svc.namespace && p.app === svc.selector && isReady(w, p))
    .sort((a, b) => a.name.localeCompare(b.name))
}

function clusterIP(ns: string, name: string) {
  const h = fnv(ns + '/' + name)
  return '10.96.' + (h % 200 + 10) + '.' + ((h >>> 8) % 250 + 2)
}

function ensureNamespace(w: World, ns: string) {
  if (!w.namespaces.includes(ns)) fail('Error from server (NotFound): namespaces "' + ns + '" not found')
}

export function createNamespace(w: World, name: string) {
  if (w.namespaces.includes(name)) fail('Error from server (AlreadyExists): namespaces "' + name + '" already exists')
  if (w.namespaces.length >= 8) fail('Namespace limit reached for this simulated cluster')
  w.namespaces.push(name)
  event(w, 'kubernetes', 'NamespaceCreated', 'control-plane', 'API server stored namespace ' + name)
  return 'namespace/' + name + ' created'
}

/** Applies one validated object as the API server would store it. Returns kubectl-style result text. */
export function applySpec(w: World, spec: ResourceSpec, defaultNs: string, managedBy: string | null, mode: 'create' | 'apply' = 'apply'): string {
  if (spec.kind === 'Namespace') {
    if (w.namespaces.includes(spec.name)) { if (mode === 'create') fail('namespaces "' + spec.name + '" already exists'); return 'namespace/' + spec.name + ' unchanged' }
    return createNamespace(w, spec.name).replace('created', 'created')
  }
  const ns = spec.namespace ?? defaultNs
  ensureNamespace(w, ns)
  if (spec.kind === 'ResourceQuota') {
    const existing = w.quotas.find(q => q.namespace === ns && q.name === spec.name)
    const hard = { pods: spec.pods, cpu: spec.cpu }
    if (existing) {
      if (mode === 'create') fail('Error from server (AlreadyExists): resourcequotas "' + spec.name + '" already exists')
      if (existing.pods === hard.pods && existing.cpu === hard.cpu) return 'resourcequota/' + spec.name + ' unchanged'
      Object.assign(existing, hard)
      event(w, 'kubernetes', 'QuotaUpdated', 'control-plane', 'ResourceQuota ' + spec.name + ' in ' + ns + ' now limits ' + quotaText(existing) + '. Blocked controllers retry on the next tick.')
      return 'resourcequota/' + spec.name + ' configured'
    }
    if (w.quotas.length >= 4) fail('ResourceQuota limit reached for this simulated cluster')
    w.quotas.push({ name: spec.name, namespace: ns, ...hard })
    event(w, 'kubernetes', 'QuotaCreated', 'control-plane', 'ResourceQuota ' + spec.name + ' in ' + ns + ' limits ' + quotaText({ ...hard }) + '. Admission checks every new Pod against it.')
    return 'resourcequota/' + spec.name + ' created'
  }
  if (spec.kind === 'Deployment') {
    const existing = findDeployment(w, ns, spec.name)
    if (existing) {
      if (mode === 'create') fail('Error from server (AlreadyExists): deployments.apps "' + spec.name + '" already exists')
      const incoming = existing.template.restartedAt ? { ...spec.template, restartedAt: existing.template.restartedAt } : spec.template
      const templateChanged = !sameTemplate(existing.template, incoming)
      const changed = templateChanged || existing.replicas !== spec.replicas || existing.wave !== spec.wave || existing.managedBy !== managedBy
      if (!changed) return 'deployment.apps/' + spec.name + ' unchanged'
      if (templateChanged || existing.replicas !== spec.replicas) existing.generation++
      existing.replicas = spec.replicas
      existing.template = { ...incoming }
      existing.wave = spec.wave
      existing.managedBy = managedBy
      event(w, 'kubernetes', 'ApiAccepted', 'deploy/' + key(ns, spec.name), 'API server stored Deployment ' + spec.name + ' generation ' + existing.generation + (templateChanged ? ' with a new Pod template' : ''))
      return 'deployment.apps/' + spec.name + ' configured'
    }
    if (w.deployments.length >= 12) fail('Deployment limit reached for this simulated cluster')
    w.deployments.push({ name: spec.name, namespace: ns, replicas: spec.replicas, template: { ...spec.template }, generation: 1, revision: 0, managedBy, wave: spec.wave })
    event(w, 'kubernetes', 'ApiAccepted', 'deploy/' + key(ns, spec.name), 'API server stored desired state for Deployment ' + spec.name)
    return 'deployment.apps/' + spec.name + ' created'
  }
  const existing = findService(w, ns, spec.name)
  if (existing) {
    if (mode === 'create') fail('Error from server (AlreadyExists): services "' + spec.name + '" already exists')
    const changed = existing.selector !== spec.selector || existing.port !== spec.port || existing.targetPort !== spec.targetPort || existing.wave !== spec.wave || existing.managedBy !== managedBy
    if (!changed) return 'service/' + spec.name + ' unchanged'
    Object.assign(existing, { selector: spec.selector, port: spec.port, targetPort: spec.targetPort, wave: spec.wave, managedBy })
    event(w, 'kubernetes', 'ServiceUpdated', 'svc/' + key(ns, spec.name), 'Service ' + spec.name + ' now selects app=' + spec.selector + ' on port ' + spec.port + '→' + spec.targetPort)
    return 'service/' + spec.name + ' configured'
  }
  if (w.services.length >= 12) fail('Service limit reached for this simulated cluster')
  w.services.push({ name: spec.name, namespace: ns, selector: spec.selector, port: spec.port, targetPort: spec.targetPort, clusterIP: clusterIP(ns, spec.name), managedBy, wave: spec.wave })
  event(w, 'kubernetes', 'ServiceCreated', 'svc/' + key(ns, spec.name), 'Service ' + spec.name + ' selects app=' + spec.selector + ' and forwards ' + spec.port + '→' + spec.targetPort)
  return 'service/' + spec.name + ' created'
}

export function deleteResource(w: World, kind: 'Deployment' | 'Service' | 'Pod' | 'ResourceQuota', ns: string, name: string): string {
  if (kind === 'ResourceQuota') {
    const q = w.quotas.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): resourcequotas "' + name + '" not found')
    w.quotas = w.quotas.filter(x => x !== q)
    event(w, 'kubernetes', 'QuotaDeleted', 'control-plane', 'ResourceQuota ' + name + ' removed from namespace ' + ns + '. Admission no longer limits new Pods.')
    return 'resourcequota "' + name + '" deleted'
  }
  if (kind === 'Deployment') {
    const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
    w.deployments = w.deployments.filter(x => x !== d)
    const owned = new Set(replicaSetsOf(w, d).map(r => r.name))
    w.replicaSets = w.replicaSets.filter(r => !owned.has(r.name) || r.namespace !== ns)
    const removed = w.pods.filter(p => p.namespace === ns && owned.has(p.replicaSet))
    w.pods = w.pods.filter(p => !removed.includes(p))
    event(w, 'kubernetes', 'DeploymentDeleted', 'deploy/' + key(ns, name), 'Garbage collector removed Deployment ' + name + ', its ReplicaSets and ' + removed.length + ' Pods (foreground cascade simplified)')
    return 'deployment.apps "' + name + '" deleted'
  }
  if (kind === 'Service') {
    const s = findService(w, ns, name) ?? fail('Error from server (NotFound): services "' + name + '" not found')
    w.services = w.services.filter(x => x !== s)
    event(w, 'kubernetes', 'ServiceDeleted', 'svc/' + key(ns, name), 'Service ' + name + ' and its EndpointSlice were removed')
    return 'service "' + name + '" deleted'
  }
  const p = w.pods.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): pods "' + name + '" not found')
  w.pods = w.pods.filter(x => x !== p)
  w.evidence.deletes.push(key(ns, name))
  if (w.evidence.deletes.length > 30) w.evidence.deletes.shift()
  event(w, 'kubernetes', 'PodDeleted', 'pod/' + key(ns, name), 'Pod ' + name + ' deleted. Its ReplicaSet will notice the missing replica.')
  return 'pod "' + name + '" deleted'
}

function used(w: World, node: string) {
  return w.pods.filter(p => p.node === node).reduce((acc, p) => {
    const t = w.replicaSets.find(r => r.name === p.replicaSet && r.namespace === p.namespace)?.template
    return { cpu: acc.cpu + (t?.cpu ?? 0), memory: acc.memory + (t?.memory ?? 0), count: acc.count + 1 }
  }, { cpu: 0, memory: 0, count: 0 })
}

export function schedulingReport(w: World, t: Template) {
  return w.nodes.map(n => {
    const u = used(w, n.name)
    const reason = n.notReady ? 'node is NotReady' : n.cordoned ? 'node is cordoned (unschedulable)'
      : u.cpu + t.cpu > n.cpu ? 'insufficient cpu (' + (n.cpu - u.cpu) + 'm free, ' + t.cpu + 'm requested)'
        : u.memory + t.memory > n.memory ? 'insufficient memory' : ''
    return { node: n.name, reason, pods: u.count, freeCpu: n.cpu - u.cpu }
  })
}

function nodeLifecycle(w: World) {
  for (const n of w.nodes) {
    if (n.disconnected === null) {
      if (n.notReady) {
        n.notReady = false
        n.evicted = false
        event(w, 'kubernetes', 'NodeReady', 'node/' + n.name, n.name + ' kubelet reports Ready again. Existing Pods are not rebalanced.')
      }
      continue
    }
    const age = w.tick - n.disconnected
    if (age === DETECT_AFTER) {
      n.notReady = true
      for (const p of w.pods.filter(p => p.node === n.name)) p.ready = false
      event(w, 'kubernetes', 'NodeNotReady', 'node/' + n.name, 'Node controller missed heartbeats from ' + n.name + ' and marked it NotReady. Its Pods are removed from EndpointSlices.')
    }
    if (age === EVICT_AFTER && !n.evicted) {
      n.evicted = true
      const lost = w.pods.filter(p => p.node === n.name)
      w.pods = w.pods.filter(p => p.node !== n.name)
      if (lost.length) event(w, 'kubernetes', 'PodsEvicted', 'node/' + n.name, 'Taint-based eviction removed ' + lost.length + ' Pods from ' + n.name + ' (illustrative delay)')
    }
  }
}

function kubelet(w: World) {
  const readinessFaults = new Set(w.faults.filter(f => f.kind === 'readiness').map(f => f.target))
  for (const p of w.pods) {
    const node = nodeOf(w, p)
    if (!node || node.disconnected !== null || node.notReady) continue
    const target = 'pod/' + key(p.namespace, p.name)
    if (p.phase === 'ContainerCreating') {
      if (w.images.includes(p.image)) {
        p.phase = 'Running'
        event(w, 'kubernetes', 'ContainerStarted', target, p.name + ' pulled ' + p.image + ' and started on ' + p.node)
      } else {
        p.phase = 'ImagePullBackOff'
        event(w, 'kubernetes', 'ImagePullFailed', target, p.name + ' cannot pull ' + p.image + ': not found in the virtual registry. Back-off retry continues.')
      }
    } else if (p.phase === 'Running' && p.hung !== null) {
      if (p.ready) {
        p.ready = false
        event(w, 'kubernetes', 'ReadinessChanged', target, p.name + ' stopped answering its readiness probe and leaves Service endpoints. The process is still alive.')
      }
      const rs = w.replicaSets.find(r => r.name === p.replicaSet && r.namespace === p.namespace)
      if (rs?.template.liveness && w.tick - p.hung >= LIVENESS_AFTER) {
        p.restarts++
        p.hung = null
        event(w, 'kubernetes', 'LivenessFailed', target, p.name + ' failed its liveness probe. The kubelet killed the container and restarted it (restart ' + p.restarts + ').')
      }
    } else if (p.phase === 'Running') {
      const failing = readinessFaults.has(key(p.namespace, p.app))
      if (!p.ready && !failing) {
        p.ready = true
        event(w, 'kubernetes', 'ReadinessChanged', target, p.name + ' passed its readiness probe and joins Service endpoints')
      } else if (p.ready && failing) {
        p.ready = false
        event(w, 'kubernetes', 'ReadinessChanged', target, p.name + ' failed its readiness probe and leaves Service endpoints. The container keeps running.')
      }
    }
  }
}

function scheduler(w: World, pending: Pod[]) {
  for (const p of pending) {
    if (!w.pods.includes(p) || p.node) continue
    const rs = w.replicaSets.find(r => r.name === p.replicaSet && r.namespace === p.namespace)
    if (!rs) continue
    const report = schedulingReport(w, rs.template)
    const fit = report.filter(r => !r.reason).sort((a, b) => a.pods - b.pods || a.node.localeCompare(b.node))[0]
    const target = 'pod/' + key(p.namespace, p.name)
    if (!fit) {
      const reasons = report.map(r => r.node + ': ' + r.reason).join('; ')
      const last = w.events.findLast(e => e.target === target)
      if (last?.type !== 'SchedulingFailed') event(w, 'kubernetes', 'SchedulingFailed', target, '0/' + w.nodes.length + ' nodes available for ' + p.name + ' (' + reasons + ')')
      continue
    }
    const index = w.nodes.findIndex(n => n.name === fit.node)
    p.node = fit.node
    p.phase = 'ContainerCreating'
    p.ip = '10.244.' + (index + 1) + '.' + (fnv(p.name) % 250 + 2)
    event(w, 'kubernetes', 'PodScheduled', target, 'Scheduler bound ' + p.name + ' to ' + fit.node)
  }
}

function deploymentController(w: World) {
  for (const d of w.deployments) {
    const hash = templateHash(d.template)
    const sets = replicaSetsOf(w, d)
    const maxRevision = Math.max(0, ...sets.map(r => r.revision))
    let current = sets.find(r => r.hash === hash)
    const target = 'deploy/' + key(d.namespace, d.name)
    if (!current) {
      current = { name: d.name + '-' + hash, namespace: d.namespace, deployment: d.name, hash, revision: maxRevision + 1, template: { ...d.template }, replicas: 0 }
      w.replicaSets.push(current)
      event(w, 'kubernetes', sets.length ? 'RolloutStarted' : 'ReplicaSetCreated', target,
        sets.length ? 'Deployment controller started revision ' + current.revision + ' with ReplicaSet ' + current.name : 'Deployment controller created ReplicaSet ' + current.name)
    } else if (current.revision < maxRevision) {
      current.revision = maxRevision + 1
      event(w, 'kubernetes', 'RolloutStarted', target, 'Template matches ReplicaSet ' + current.name + '; it becomes revision ' + current.revision)
    }
    d.revision = current.revision
    const old = sets.filter(r => r !== current && r.replicas > 0)
    if (!old.length) {
      if (current.replicas !== d.replicas) {
        event(w, 'kubernetes', 'ReplicaSetScaled', 'rs/' + key(d.namespace, current.name), 'Scaled ReplicaSet ' + current.name + ' from ' + current.replicas + ' to ' + d.replicas)
        current.replicas = d.replicas
      }
      continue
    }
    // RollingUpdate defaults: maxSurge 25% rounded up, maxUnavailable 25% rounded down.
    let surge = Math.ceil(d.replicas * 0.25)
    const unavailable = Math.floor(d.replicas * 0.25)
    if (surge === 0 && unavailable === 0) surge = 1
    const total = sets.reduce((sum, r) => sum + r.replicas, 0)
    const up = Math.min(d.replicas - current.replicas, d.replicas + surge - total)
    if (up > 0) {
      current.replicas += up
      event(w, 'kubernetes', 'RolloutProgress', 'rs/' + key(d.namespace, current.name), 'Surge: scaled new ReplicaSet ' + current.name + ' to ' + current.replicas)
    }
    if (current.replicas > d.replicas) current.replicas = d.replicas
    let budget = podsOf(w, d).filter(p => isReady(w, p)).length - (d.replicas - unavailable)
    for (const r of old.sort((a, b) => a.revision - b.revision)) {
      const pods = w.pods.filter(p => p.replicaSet === r.name && p.namespace === r.namespace)
      const unhealthy = Math.min(r.replicas, pods.filter(p => !isReady(w, p)).length)
      let take = unhealthy
      const healthy = Math.max(0, Math.min(r.replicas - take, budget))
      take += healthy
      budget -= healthy
      if (take > 0) {
        r.replicas -= take
        event(w, 'kubernetes', 'RolloutProgress', 'rs/' + key(r.namespace, r.name), 'Scaled old ReplicaSet ' + r.name + ' down to ' + r.replicas)
      }
    }
  }
}

export const quotaText = (q: { pods?: number; cpu?: number }) => [q.pods !== undefined ? 'pods=' + q.pods : '', q.cpu !== undefined ? 'requests.cpu=' + q.cpu + 'm' : ''].filter(Boolean).join(', ')

export function quotaUsage(w: World, ns: string) {
  const pods = w.pods.filter(p => p.namespace === ns)
  const cpu = pods.reduce((sum, p) => sum + (w.replicaSets.find(r => r.name === p.replicaSet && r.namespace === ns)?.template.cpu ?? 0), 0)
  return { pods: pods.length, cpu }
}

function quotaBlock(w: World, rs: ReplicaSet) {
  const used = quotaUsage(w, rs.namespace)
  for (const q of w.quotas.filter(x => x.namespace === rs.namespace)) {
    if (q.pods !== undefined && used.pods + 1 > q.pods) return 'exceeded quota ' + q.name + ': requested pods=1, used pods=' + used.pods + ', limited pods=' + q.pods
    if (q.cpu !== undefined && used.cpu + rs.template.cpu > q.cpu) return 'exceeded quota ' + q.name + ': requested requests.cpu=' + rs.template.cpu + 'm, used requests.cpu=' + used.cpu + 'm, limited requests.cpu=' + q.cpu + 'm'
  }
  return ''
}

function replicaSetController(w: World) {
  for (const rs of w.replicaSets) {
    const owned = w.pods.filter(p => p.replicaSet === rs.name && p.namespace === rs.namespace)
    for (let i = owned.length; i < rs.replicas; i++) {
      const blocked = quotaBlock(w, rs)
      if (blocked) {
        const target = 'deploy/' + key(rs.namespace, rs.deployment)
        if (w.events.findLast(e => e.target === target)?.type !== 'FailedCreate') event(w, 'kubernetes', 'FailedCreate', target, 'Error creating Pod for ReplicaSet ' + rs.name + ': ' + blocked)
        break
      }
      if (w.pods.length >= 60) { event(w, 'kubernetes', 'QuotaExceeded', 'control-plane', 'Simulator Pod limit reached'); break }
      const name = rs.name + '-' + kubeSuffix(rs.name + ':' + w.seq + ':' + i, 5)
      w.pods.push({ name, namespace: rs.namespace, app: rs.deployment, replicaSet: rs.name, revision: rs.revision, image: rs.template.image, node: null, phase: 'Pending', ready: false, ip: '', restarts: 0, hung: null })
      event(w, 'kubernetes', 'PodCreated', 'pod/' + key(rs.namespace, name), 'ReplicaSet ' + rs.name + ' created Pod ' + name + ' (Pending)')
    }
    if (owned.length > rs.replicas) {
      const rank = (p: Pod) => (p.node ? 1 : 0) + (p.phase === 'Running' ? 1 : 0) + (isReady(w, p) ? 2 : 0)
      const victims = [...owned].sort((a, b) => rank(a) - rank(b) || owned.indexOf(b) - owned.indexOf(a)).slice(0, owned.length - rs.replicas)
      w.pods = w.pods.filter(p => !victims.includes(p))
      for (const v of victims) event(w, 'kubernetes', 'PodTerminating', 'pod/' + key(v.namespace, v.name), 'ReplicaSet ' + rs.name + ' deleted Pod ' + v.name)
    }
  }
  // Retain at most ten old ReplicaSets per Deployment (revisionHistoryLimit default).
  for (const d of w.deployments) {
    const old = replicaSetsOf(w, d).filter(r => r.replicas === 0 && r.hash !== templateHash(d.template)).sort((a, b) => a.revision - b.revision)
    if (old.length > 10) w.replicaSets = w.replicaSets.filter(r => !old.slice(0, old.length - 10).includes(r))
  }
}

export function stepKubernetes(w: World) {
  const pending = w.pods.filter(p => !p.node)
  nodeLifecycle(w)
  kubelet(w)
  scheduler(w, pending)
  deploymentController(w)
  replicaSetController(w)
}

export function parseServiceUrl(w: World, url: string, defaultNs: string) {
  const m = /^http:\/\/([a-z0-9-]+)(?:\.([a-z0-9-]+)(?:\.svc(?:\.cluster\.local)?)?)?(?::(\d{1,5}))?(\/[\w./-]*)?$/.exec(url)
  if (!m) fail('curl: (6) Only http://SERVICE[.NAMESPACE][:PORT] virtual hosts are available. External URLs are blocked.')
  return { name: m[1], namespace: m[2] ?? defaultNs, port: m[3] ? Number(m[3]) : 80, path: m[4] ?? '/' }
}

export function route(w: World, url: string, defaultNs: string): Request {
  const target = parseServiceUrl(w, url, defaultNs)
  const fqdn = target.name + '.' + target.namespace + '.svc.cluster.local'
  const svc = findService(w, target.namespace, target.name)
  const faultTick = w.faults.find(f => f.kind === 'disconnect')?.tick
  const detected = w.nodes.some(n => n.notReady)
  const base = { id: ++w.requestCount, tick: w.tick, service: target.name, namespace: target.namespace, afterFault: faultTick !== undefined, afterDetection: detected }
  if (!svc) return { ...base, hops: ['DNS ' + fqdn + ' → NXDOMAIN'], pod: null, node: null, image: null, ok: false, reason: 'Could not resolve host ' + target.name }
  const hops = ['DNS ' + fqdn + ' → ' + svc.clusterIP]
  if (svc.port !== target.port) return { ...base, hops, pod: null, node: null, image: null, ok: false, reason: 'Connection refused: Service ' + svc.name + ' listens on port ' + svc.port }
  const backends = endpoints(w, svc)
  hops.push('Service ' + svc.name + ':' + svc.port + ' → EndpointSlice with ' + backends.length + ' ready endpoint' + (backends.length === 1 ? '' : 's'))
  if (!backends.length) return { ...base, hops, pod: null, node: null, image: null, ok: false, reason: 'No ready endpoints for Service ' + svc.name }
  const pod = backends[(base.id - 1) % backends.length]
  const node = nodeOf(w, pod)!
  hops.push('Proxy rule → ' + pod.name + ' (' + pod.ip + ':' + svc.targetPort + ') on ' + pod.node)
  const rs = w.replicaSets.find(r => r.name === pod.replicaSet && r.namespace === pod.namespace)
  const req = { ...base, hops, pod: pod.name, node: pod.node, image: pod.image }
  if (node.disconnected !== null) return { ...req, ok: false, reason: 'Connection timed out: ' + node.name + ' is unreachable but still advertised' }
  if (rs && rs.template.port !== svc.targetPort) return { ...req, ok: false, reason: 'Connection refused: container listens on ' + rs.template.port + ', Service targets ' + svc.targetPort }
  hops.push('HTTP/1.1 200 OK · served by ' + pod.image)
  return { ...req, ok: true, reason: '' }
}

export function liveOf(w: World, kind: 'Deployment' | 'Service', ns: string, name: string): ResourceSpec | null {
  if (kind === 'Deployment') {
    const d = findDeployment(w, ns, name)
    return d ? { kind, name, namespace: ns, replicas: d.replicas, template: d.template, wave: d.wave } : null
  }
  const s = findService(w, ns, name)
  return s ? { kind, name, namespace: ns, selector: s.selector, port: s.port, targetPort: s.targetPort, wave: s.wave } : null
}

export type { ReplicaSet }
