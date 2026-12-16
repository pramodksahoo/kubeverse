import { stringify } from 'yaml'
import { event, key, repoRoot, workspace, type Deployment, type Pod, type World } from './model'
import { parseManifests, type ResourceSpec } from './manifest'
import {
  applySpec, createNamespace, currentReplicaSet, deleteResource, deploymentStatus, endpoints, findDeployment, findService,
  isReady, nodeOf, quotaText, quotaUsage, replicaSetsOf, route, schedulingReport,
} from './k8s'
import { git } from './git'
import { helm } from './helm'
import { argocd } from './argocd'
import { isDir, list, readFile, resolvePath } from './vfs'
import { fail, nameRule } from './util'

/* ---------- tokenizer and flags ---------- */

export function tokenize(input: string): string[] {
  if (input.length > 512) fail('Command exceeds 512 characters')
  if (/[\x00-\x1f\x7f]/.test(input)) fail('Control characters are not accepted')
  const out: string[] = []
  let cur = '', quote = '', has = false
  for (const ch of input.trim()) {
    if (quote) { if (ch === quote) quote = ''; else cur += ch; continue }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue }
    if (/\s/.test(ch)) { if (has || cur) out.push(cur); cur = ''; has = false; continue }
    if (';|&$`<>(){}\\*'.includes(ch)) fail('Unsupported shell syntax "' + ch + '": KubeVerse runs one virtual command at a time without pipes, redirection, globbing or expansion.')
    cur += ch
  }
  if (quote) fail('Unclosed quote')
  if (has || cur) out.push(cur)
  return out
}

interface FlagSpec { value: string[]; bool: string[]; multi?: string[]; alias?: Record<string, string> }
interface Parsed { pos: string[]; flags: Map<string, string>; multi: Map<string, string[]> }

function parseFlags(args: string[], spec: FlagSpec): Parsed {
  const pos: string[] = [], flags = new Map<string, string>(), multi = new Map<string, string[]>()
  for (let i = 0; i < args.length; i++) {
    const token = args[i]
    if (!token.startsWith('-') || token === '-' || /^-\d+$/.test(token)) { pos.push(token); continue }
    const eq = token.indexOf('=')
    let name = eq > 0 ? token.slice(0, eq) : token
    name = spec.alias?.[name] ?? name
    if (spec.bool.includes(name)) {
      if (eq > 0) fail('Flag ' + name + ' does not take a value')
      flags.set(name, 'true')
      continue
    }
    if (!spec.value.includes(name)) fail('Unknown or unsupported flag: ' + token.split('=')[0])
    const value = eq > 0 ? token.slice(eq + 1) : args[++i]
    if (value === undefined || (eq < 0 && value.startsWith('-') && !/^-\d/.test(value))) fail('Flag ' + name + ' needs a value')
    if (spec.multi?.includes(name)) multi.set(name, [...(multi.get(name) ?? []), value])
    else if (flags.has(name)) fail('Flag ' + name + ' was given more than once')
    flags.set(name, value)
  }
  return { pos, flags, multi }
}

function integer(raw: string | undefined, label: string, min: number, max: number) {
  if (raw === undefined || !/^\d+$/.test(raw) || +raw < min || +raw > max) fail(label + ' requires an integer from ' + min + ' to ' + max)
  return +raw
}

function table(rows: string[][]) {
  if (rows.length === 1) return 'No resources found.'
  const widths = rows[0].map((_, i) => Math.max(...rows.map(r => (r[i] ?? '').length)))
  return rows.map(r => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(widths[i]))).join('   ')).join('\n')
}

const read = (w: World, what: string) => {
  w.evidence.reads.push(what)
  if (w.evidence.reads.length > 60) w.evidence.reads.splice(0, w.evidence.reads.length - 60)
}

/* ---------- kubectl ---------- */

const kinds: Record<string, string> = {
  no: 'nodes', node: 'nodes', nodes: 'nodes', po: 'pods', pod: 'pods', pods: 'pods', deploy: 'deployments', deployment: 'deployments', deployments: 'deployments',
  'deployment.apps': 'deployments', rs: 'replicasets', replicaset: 'replicasets', replicasets: 'replicasets', svc: 'services', service: 'services', services: 'services',
  endpointslice: 'endpointslices', endpointslices: 'endpointslices', ep: 'endpointslices', endpoints: 'endpointslices', ev: 'events', event: 'events', events: 'events',
  ns: 'namespaces', namespace: 'namespaces', namespaces: 'namespaces', all: 'all',
  quota: 'resourcequotas', resourcequota: 'resourcequotas', resourcequotas: 'resourcequotas',
}

const kubectlFlags: FlagSpec = {
  value: ['-n', '-o', '-l', '--image', '--replicas', '--port', '--target-port', '--name', '-f', '--to-revision', '--sort-by', '--tail', '-c', '--hard'],
  bool: ['-A', '-w', '--show-labels', '--ignore-daemonsets', '--delete-emptydir-data', '--force'],
  alias: { '--namespace': '-n', '--output': '-o', '--selector': '-l', '--filename': '-f', '--all-namespaces': '-A', '--watch': '-w', '--container': '-c' },
}

const ready = (w: World, p: Pod) => (isReady(w, p) ? '1/1' : '0/1')
const podNode = (p: Pod) => p.node ?? '<none>'

function scope(w: World, f: Map<string, string>) {
  const ns = f.get('-n') ?? 'default'
  if (!f.has('-A') && !w.namespaces.includes(ns)) fail('Error from server (NotFound): namespaces "' + ns + '" not found')
  return (x: { namespace: string }) => f.has('-A') || x.namespace === ns
}

function labelFilter(f: Map<string, string>) {
  const sel = f.get('-l')
  if (!sel) return () => true
  const m = /^app=([a-z0-9-]+)$/.exec(sel)
  if (!m) fail('Only -l app=NAME selectors are modeled')
  return (app: string) => app === m[1]
}

function podStatus(w: World, p: Pod) {
  const node = nodeOf(w, p)
  if (node?.evicted) return 'Terminating'
  if (node?.notReady && p.phase === 'Running') return 'Running'
  return p.phase
}

function getRows(w: World, kind: string, f: Map<string, string>): string[][] {
  const inScope = scope(w, f), wide = f.get('-o') === 'wide', all = f.has('-A'), match = labelFilter(f)
  const nsCol = (ns: string) => (all ? [ns] : [])
  const nsHead = all ? ['NAMESPACE'] : []
  switch (kind) {
    case 'nodes':
      return [['NAME', 'STATUS', 'ROLES', 'CPU', 'MEMORY', 'PODS'], ...w.nodes.map(n => [n.name, (n.notReady ? 'NotReady' : 'Ready') + (n.cordoned ? ',SchedulingDisabled' : ''), 'worker', n.cpu + 'm', n.memory + 'Mi', String(w.pods.filter(p => p.node === n.name).length)])]
    case 'pods':
      return [[...nsHead, 'NAME', 'READY', 'STATUS', 'RESTARTS', ...(wide ? ['IP', 'NODE', 'IMAGE'] : [])],
        ...w.pods.filter(p => inScope(p) && match(p.app)).map(p => [...nsCol(p.namespace), p.name, ready(w, p), podStatus(w, p), String(p.restarts), ...(wide ? [p.ip || '<none>', podNode(p), p.image] : [])])]
    case 'deployments':
      return [[...nsHead, 'NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', ...(wide ? ['IMAGES', 'SELECTOR', 'MANAGED-BY'] : [])],
        ...w.deployments.filter(d => inScope(d) && match(d.name)).map(d => { const s = deploymentStatus(w, d); return [...nsCol(d.namespace), d.name, s.ready + '/' + d.replicas, String(s.updated), String(s.available), ...(wide ? [d.template.image, 'app=' + d.name, d.managedBy ?? 'kubectl'] : [])] })]
    case 'replicasets':
      return [[...nsHead, 'NAME', 'DESIRED', 'CURRENT', 'READY', ...(wide ? ['IMAGES', 'REVISION'] : [])],
        ...w.replicaSets.filter(r => inScope(r) && match(r.deployment)).map(r => { const pods = w.pods.filter(p => p.replicaSet === r.name && p.namespace === r.namespace); return [...nsCol(r.namespace), r.name, String(r.replicas), String(pods.length), String(pods.filter(p => isReady(w, p)).length), ...(wide ? [r.template.image, String(r.revision)] : [])] })]
    case 'services':
      return [[...nsHead, 'NAME', 'TYPE', 'CLUSTER-IP', 'PORT(S)', ...(wide ? ['SELECTOR'] : [])],
        ...w.services.filter(s => inScope(s) && match(s.selector)).map(s => [...nsCol(s.namespace), s.name, 'ClusterIP', s.clusterIP, s.port + '/TCP', ...(wide ? ['app=' + s.selector] : [])])]
    case 'endpointslices':
      return [[...nsHead, 'NAME', 'ADDRESSTYPE', 'PORTS', 'ENDPOINTS'],
        ...w.services.filter(inScope).map(s => { const e = endpoints(w, s); return [...nsCol(s.namespace), s.name + '-slice', 'IPv4', e.length ? String(s.targetPort) : '<unset>', e.map(p => p.ip).join(',') || '<none>'] })]
    case 'events':
      return [['TICK', 'TYPE', 'OBJECT', 'MESSAGE'], ...w.events.filter(e => e.world === 'kubernetes' && (all || !e.target.includes('/') || e.target.split('/')[1] === (f.get('-n') ?? 'default') || e.target.startsWith('node/') || e.target === 'control-plane')).map(e => [String(e.tick), /Fail|NotReady|Evict|BackOff/.test(e.type) ? 'Warning' : 'Normal', e.target.replace(/^(\w+)\/[^/]+\//, '$1/'), e.text])]
    case 'namespaces':
      return [['NAME', 'STATUS'], ...w.namespaces.map(n => [n, 'Active'])]
    case 'resourcequotas':
      return [[...nsHead, 'NAME', 'USED', 'HARD'], ...w.quotas.filter(inScope).map(q => { const u = quotaUsage(w, q.namespace); return [...nsCol(q.namespace), q.name, [q.pods !== undefined ? 'pods=' + u.pods : '', q.cpu !== undefined ? 'requests.cpu=' + u.cpu + 'm' : ''].filter(Boolean).join(', '), quotaText(q)] })]
    default:
      return fail('error: the server doesn\'t have a resource type "' + kind + '"')
  }
}

function objectYaml(w: World, kind: string, ns: string, name: string): unknown {
  if (kind === 'deployments') {
    const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
    const s = deploymentStatus(w, d)
    return {
      apiVersion: 'apps/v1', kind: 'Deployment',
      metadata: { name, namespace: ns, generation: d.generation, annotations: { 'deployment.kubernetes.io/revision': String(d.revision), ...(d.managedBy ? { 'kubeverse.dev/managed-by': d.managedBy } : {}) } },
      spec: { replicas: d.replicas, selector: { matchLabels: { app: name } }, strategy: { type: 'RollingUpdate', rollingUpdate: { maxSurge: '25%', maxUnavailable: '25%' } }, template: { metadata: { labels: { app: name } }, spec: { containers: [{ name: d.template.container, image: d.template.image, ports: [{ containerPort: d.template.port }], resources: { requests: { cpu: d.template.cpu + 'm', memory: d.template.memory + 'Mi' } }, ...(d.template.liveness ? { livenessProbe: { httpGet: { path: '/healthz', port: d.template.port } } } : {}) }] } } },
      status: { replicas: s.current, updatedReplicas: s.updated, readyReplicas: s.ready, availableReplicas: s.available },
    }
  }
  if (kind === 'services') {
    const s = findService(w, ns, name) ?? fail('Error from server (NotFound): services "' + name + '" not found')
    return { apiVersion: 'v1', kind: 'Service', metadata: { name, namespace: ns }, spec: { type: 'ClusterIP', clusterIP: s.clusterIP, selector: { app: s.selector }, ports: [{ port: s.port, targetPort: s.targetPort, protocol: 'TCP' }] } }
  }
  if (kind === 'pods') {
    const p = w.pods.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): pods "' + name + '" not found')
    return { apiVersion: 'v1', kind: 'Pod', metadata: { name, namespace: ns, labels: { app: p.app }, ownerReferences: [{ kind: 'ReplicaSet', name: p.replicaSet }] }, spec: { nodeName: p.node, containers: [{ image: p.image }] }, status: { phase: p.phase === 'ContainerCreating' || p.phase === 'ImagePullBackOff' ? 'Pending' : p.phase, podIP: p.ip || undefined, conditions: [{ type: 'Ready', status: isReady(w, p) ? 'True' : 'False' }] } }
  }
  return fail('-o yaml|json is modeled for pods, deployments and services')
}

function eventsFor(w: World, target: string) {
  const list = w.events.filter(e => e.target === target).slice(-8)
  return ['Events:', ...(list.length ? list.map(e => '  tick ' + e.tick + '  ' + e.type + '  ' + e.text) : ['  <none>'])]
}

function describe(w: World, kind: string, name: string, ns: string): string {
  if (kind === 'nodes') {
    const n = w.nodes.find(x => x.name === name) ?? fail('Error from server (NotFound): nodes "' + name + '" not found')
    read(w, 'describe:node/' + name)
    const pods = w.pods.filter(p => p.node === name)
    const req = pods.reduce((s, p) => s + (w.replicaSets.find(r => r.name === p.replicaSet)?.template.cpu ?? 0), 0)
    const taints = [n.notReady ? 'node.kubernetes.io/unreachable:NoExecute' : '', n.cordoned ? 'node.kubernetes.io/unschedulable:NoSchedule' : ''].filter(Boolean)
    return [
      'Name:          ' + n.name, 'Roles:         worker', 'Taints:        ' + (taints.join(', ') || '<none>'), 'Unschedulable: ' + n.cordoned,
      'Conditions:', '  Ready         ' + (n.notReady ? 'Unknown  NodeStatusUnknown  Kubelet stopped posting node status.' : 'True     KubeletReady       kubelet is posting ready status'),
      'Allocatable:', '  cpu:     ' + n.cpu + 'm', '  memory:  ' + n.memory + 'Mi',
      'Allocated resources:', '  cpu requests: ' + req + 'm (' + Math.round((req / n.cpu) * 100) + '%)',
      'Non-terminated Pods: (' + pods.length + ' in total)', ...pods.map(p => '  ' + p.namespace + '/' + p.name),
      ...eventsFor(w, 'node/' + name),
    ].join('\n')
  }
  if (kind === 'pods') {
    const p = w.pods.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): pods "' + name + '" not found')
    read(w, 'describe:pod')
    const rs = w.replicaSets.find(r => r.name === p.replicaSet && r.namespace === p.namespace)
    const sched = !p.node && rs ? schedulingReport(w, rs.template).filter(r => r.reason).map(r => '  ' + r.node + ': ' + r.reason) : []
    return [
      'Name:          ' + p.name, 'Namespace:     ' + p.namespace, 'Node:          ' + podNode(p), 'Labels:        app=' + p.app, 'Status:        ' + podStatus(w, p), 'IP:            ' + (p.ip || '<none>'),
      'Controlled By: ReplicaSet/' + p.replicaSet, 'Containers:', '  ' + (rs?.template.container ?? 'app') + ':', '    Image:       ' + p.image, '    Port:        ' + (rs?.template.port ?? 80) + '/TCP',
      '    Readiness:   http-get :' + (rs?.template.port ?? 80) + '/ (modeled)', '    Liveness:    ' + (rs?.template.liveness ? 'http-get :' + rs.template.port + '/healthz' : '<none>'), '    Restart Count: ' + p.restarts, 'Conditions:', '  PodScheduled  ' + (p.node ? 'True' : 'False'), '  Ready         ' + (isReady(w, p) ? 'True' : 'False'),
      ...(sched.length ? ['Scheduling:', ...sched] : []), ...eventsFor(w, 'pod/' + key(p.namespace, p.name)),
    ].join('\n')
  }
  if (kind === 'deployments') {
    const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
    read(w, 'describe:deployment')
    const s = deploymentStatus(w, d), cur = currentReplicaSet(w, d)
    const old = replicaSetsOf(w, d).filter(r => r !== cur && r.replicas > 0)
    return [
      'Name:                   ' + d.name, 'Namespace:              ' + d.namespace, 'Selector:               app=' + d.name, 'Managed by:             ' + (d.managedBy ?? 'kubectl (no GitOps/Helm owner)'),
      'Replicas:               ' + d.replicas + ' desired | ' + s.updated + ' updated | ' + s.current + ' total | ' + s.available + ' available | ' + (d.replicas - s.available < 0 ? 0 : d.replicas - s.available) + ' unavailable',
      'StrategyType:           RollingUpdate', 'RollingUpdateStrategy:  25% max unavailable, 25% max surge', 'Pod Template:', '  Image:      ' + d.template.image, '  Port:       ' + d.template.port + '/TCP', '  Requests:   cpu ' + d.template.cpu + 'm, memory ' + d.template.memory + 'Mi',
      'Conditions:', '  Progressing   ' + (s.failing ? 'False  ProgressDeadlineExceeded (modeled: new Pods cannot pull their image)' : s.complete ? 'True   NewReplicaSetAvailable' : 'True   ReplicaSetUpdated'), '  Available     ' + (s.available >= d.replicas - Math.floor(d.replicas * 0.25) ? 'True' : 'False'),
      'OldReplicaSets:         ' + (old.map(r => r.name + ' (' + r.replicas + ')').join(', ') || '<none>'), 'NewReplicaSet:          ' + (cur ? cur.name + ' (' + cur.replicas + ' replicas, revision ' + cur.revision + ')' : '<none>'),
      ...eventsFor(w, 'deploy/' + key(ns, name)),
    ].join('\n')
  }
  if (kind === 'resourcequotas') {
    const q = w.quotas.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): resourcequotas "' + name + '" not found')
    read(w, 'describe:quota')
    const u = quotaUsage(w, ns)
    return ['Name:       ' + q.name, 'Namespace:  ' + q.namespace, 'Resource         Used   Hard', ...(q.pods !== undefined ? ['pods             ' + u.pods + '      ' + q.pods] : []), ...(q.cpu !== undefined ? ['requests.cpu     ' + u.cpu + 'm   ' + q.cpu + 'm'] : []), 'Blocked Pods appear as FailedCreate events on the Deployment: kubectl describe deployment NAME'].join('\n')
  }
  if (kind === 'services') {
    const s = findService(w, ns, name) ?? fail('Error from server (NotFound): services "' + name + '" not found')
    read(w, 'describe:service')
    const e = endpoints(w, s)
    return ['Name:              ' + s.name, 'Namespace:         ' + s.namespace, 'Selector:          app=' + s.selector, 'Type:              ClusterIP', 'IP:                ' + s.clusterIP, 'Port:              <unset>  ' + s.port + '/TCP', 'TargetPort:        ' + s.targetPort + '/TCP',
      'Endpoints:         ' + (e.map(p => p.ip + ':' + s.targetPort).join(',') || '<none>'), ...eventsFor(w, 'svc/' + key(ns, name))].join('\n')
  }
  return fail('describe is modeled for nodes, pods, deployments, services and resourcequotas')
}

function target(pos: string[], allowed: string[]): [string, string] {
  let [kind, name] = pos
  if (kind?.includes('/')) [kind, name] = kind.split('/', 2)
  const k = kinds[kind ?? '']
  if (!k || !allowed.includes(k) || !name) fail('Expected one of ' + allowed.map(a => a.replace(/s$/, '')).join('|') + ' followed by a NAME')
  return [k, name]
}

function editDeployment(w: World, d: Deployment, change: () => void, text: string) {
  change()
  d.generation++
  event(w, 'kubernetes', 'ApiAccepted', 'deploy/' + key(d.namespace, d.name), text + (d.managedBy ? ' (live edit of a resource managed by ' + d.managedBy + ')' : ''))
}

function specFiles(w: World, path: string) {
  const abs = resolvePath(w, path)
  if (abs in w.files) return [abs]
  if (!isDir(w, abs)) fail('error: the path "' + path + '" does not exist')
  return Object.keys(w.files).filter(f => f.startsWith(abs + '/') && /\.ya?ml$/.test(f) && !f.slice(abs.length + 1).includes('/')).sort()
}

function kubectl(w: World, args: string[]): string {
  const [verb, ...rest] = args
  const { pos, flags } = parseFlags(rest, kubectlFlags)
  const ns = flags.get('-n') ?? 'default'
  if (flags.has('-w')) fail('--watch is unavailable: the world view and Events drawer are the live watch. Advance the clock and run the command again.')
  switch (verb) {
    case 'get': {
      if (!pos.length) fail('You must specify the type of resource to get. Use "kubectl get nodes|pods|deployments|replicasets|services|endpointslices|events|namespaces|all"')
      const output = flags.get('-o')
      if (output && !['wide', 'yaml', 'json', 'name'].includes(output)) fail('error: unable to match a printer suitable for the output format "' + output + '"')
      const list = pos.length === 1 && pos[0].includes(',') ? pos[0].split(',') : [pos[0]]
      const parts: string[] = []
      for (const raw of list) {
        const [kindRaw, name] = raw.includes('/') ? raw.split('/', 2) : [raw, pos[1]]
        const kind = kinds[kindRaw] ?? fail('error: the server doesn\'t have a resource type "' + kindRaw + '"')
        read(w, 'get:' + kind)
        if (kind === 'all') {
          for (const k of ['pods', 'services', 'deployments', 'replicasets']) parts.push(table(getRows(w, k, flags)))
          continue
        }
        if (output === 'yaml' || output === 'json') {
          if (!name) fail('-o ' + output + ' requires a resource NAME in this simulator')
          const obj = objectYaml(w, kind, ns, name)
          parts.push(output === 'yaml' ? stringify(obj).trimEnd() : JSON.stringify(obj, null, 2))
          continue
        }
        const [head, ...rows] = getRows(w, kind, flags)
        const nameCol = head.indexOf('NAME')
        const shown = name ? rows.filter(r => r[nameCol] === name || r[nameCol] === name + '-slice') : rows
        if (name && !shown.length) fail('Error from server (NotFound): ' + kind + ' "' + name + '" not found')
        if (output === 'name') parts.push(shown.map(r => kind.replace(/s$/, '') + '/' + r[nameCol]).join('\n'))
        else parts.push(shown.length ? table([head, ...shown]) : kind === 'events' || flags.has('-A') ? 'No resources found.' : 'No resources found in ' + ns + ' namespace.')
      }
      return parts.join('\n\n')
    }
    case 'describe': {
      const [kind, name] = target(pos, ['nodes', 'pods', 'deployments', 'services', 'resourcequotas'])
      return describe(w, kind, name, ns)
    }
    case 'create': {
      const [kind, name] = pos
      if (kind === 'namespace' || kind === 'ns') {
        if (!name || !nameRule.test(name)) fail('error: a valid namespace NAME is required')
        return createNamespace(w, name)
      }
      if (kind === 'quota' || kind === 'resourcequota') {
        if (!name || !nameRule.test(name)) fail('error: a valid quota NAME is required')
        const hard = new Map((flags.get('--hard') ?? fail('error: required flag(s) "hard" not set, for example --hard=pods=3,requests.cpu=1000m')).split(',').map(x => x.split('=') as [string, string]))
        const pods = hard.get('pods'), cpu = hard.get('requests.cpu')
        if (hard.size !== (pods !== undefined ? 1 : 0) + (cpu !== undefined ? 1 : 0)) fail('error: --hard supports pods=N and requests.cpu=Nm only')
        return applySpec(w, { kind: 'ResourceQuota', name, namespace: ns, pods: pods === undefined ? undefined : integer(pods, 'pods', 1, 999), cpu: cpu === undefined ? undefined : integer(cpu.replace(/m$/, ''), 'requests.cpu', 100, 64000), wave: 0 }, ns, null, 'create')
      }
      if (kind !== 'deployment' && kind !== 'deploy') fail('kubectl create supports: namespace NAME | deployment NAME --image=IMAGE [--replicas=N] [--port=N] | quota NAME --hard=pods=N,requests.cpu=Nm')
      if (!name || !nameRule.test(name)) fail('error: a valid DNS-1035 deployment NAME is required')
      const image = flags.get('--image') ?? fail('error: required flag(s) "image" not set')
      if (!/^[a-z0-9][\w.-]*(\/[\w.-]+)*:[\w.-]+$/.test(image) || image.length > 120) fail('error: invalid image reference ' + image + ' (use NAME:TAG)')
      const container = image.split('/').pop()!.split(':')[0]
      return applySpec(w, { kind: 'Deployment', name, namespace: ns, replicas: integer(flags.get('--replicas') ?? '1', '--replicas', 0, 12), wave: 0, template: { container, image, port: integer(flags.get('--port') ?? '80', '--port', 1, 65535), cpu: 200, memory: 128 } }, ns, null, 'create')
    }
    case 'apply': case 'delete': {
      const file = flags.get('-f')
      if (verb === 'apply' && !file) fail('error: must specify -f FILE or -f DIRECTORY')
      if (file) {
        if (pos.length) fail('error: arguments and -f cannot be combined')
        const docs: ResourceSpec[] = specFiles(w, file).flatMap(f => parseManifests(readFile(w, f), f.split('/').pop() ?? 'manifest', true))
        if (!docs.length) fail('error: no objects passed to ' + verb)
        const out: string[] = []
        for (const d of [...docs].sort((a, b) => (a.kind === 'Namespace' ? -1 : 0) - (b.kind === 'Namespace' ? -1 : 0))) {
          if (verb === 'delete') { if (d.kind !== 'Namespace') out.push(deleteResource(w, d.kind, d.namespace ?? ns, d.name)); continue }
          const docNs = d.kind === 'Namespace' ? '' : d.namespace ?? ns
          const live = d.kind === 'Deployment' ? findDeployment(w, docNs, d.name) : d.kind === 'Service' ? findService(w, docNs, d.name) : undefined
          out.push(applySpec(w, d, ns, live?.managedBy ?? null))
        }
        return out.join('\n')
      }
      const [kind, name] = target(pos, ['deployments', 'services', 'pods', 'resourcequotas'])
      return deleteResource(w, kind === 'deployments' ? 'Deployment' : kind === 'services' ? 'Service' : kind === 'resourcequotas' ? 'ResourceQuota' : 'Pod', ns, name)
    }
    case 'expose': {
      const [, name] = target(pos, ['deployments'])
      const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
      const port = integer(flags.get('--port') ?? String(d.template.port), '--port', 1, 65535)
      const svc = flags.get('--name') ?? name
      if (!nameRule.test(svc)) fail('error: invalid Service name')
      return applySpec(w, { kind: 'Service', name: svc, namespace: ns, selector: name, port, targetPort: integer(flags.get('--target-port') ?? String(port), '--target-port', 1, 65535), wave: 0 }, ns, null, 'create').replace('created', 'exposed')
    }
    case 'scale': {
      const [, name] = target(pos, ['deployments'])
      const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
      const n = integer(flags.get('--replicas'), '--replicas', 0, 12)
      editDeployment(w, d, () => { d.replicas = n }, 'Desired replicas for ' + name + ' set to ' + n)
      return 'deployment.apps/' + name + ' scaled'
    }
    case 'set': {
      if (pos[0] !== 'image') fail('kubectl set supports: image deployment/NAME CONTAINER=IMAGE')
      const [, name] = target(pos.slice(1), ['deployments'])
      const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
      const assign = pos[pos[1].includes('/') ? 2 : 3] ?? fail('error: CONTAINER=IMAGE is required')
      const [container, image] = assign.split('=')
      if (container !== d.template.container && container !== '*') fail('error: unable to find container named "' + container + '" (container is ' + d.template.container + ')')
      if (!image || !/^[a-z0-9][\w.-]*(\/[\w.-]+)*:[\w.-]+$/.test(image)) fail('error: invalid image reference')
      if (image === d.template.image) return 'deployment.apps/' + name + ' image unchanged'
      editDeployment(w, d, () => { d.template = { ...d.template, image } }, 'Pod template image for ' + name + ' changed to ' + image)
      return 'deployment.apps/' + name + ' image updated'
    }
    case 'rollout': {
      const [action, ...restPos] = pos
      const [, name] = target(restPos, ['deployments'])
      const d = findDeployment(w, ns, name) ?? fail('Error from server (NotFound): deployments.apps "' + name + '" not found')
      if (action === 'status') {
        read(w, 'rollout:status')
        const s = deploymentStatus(w, d)
        if (s.complete) return 'deployment "' + name + '" successfully rolled out'
        if (s.failing) return fail('error: deployment "' + name + '" is not progressing: new Pods are in ImagePullBackOff (' + d.template.image + '). Old ReplicaSet Pods keep serving.')
        return 'Waiting for deployment "' + name + '" rollout to finish: ' + s.updated + ' of ' + d.replicas + ' updated replicas are available...\n(virtual CLI does not block; advance the clock and check again)'
      }
      if (action === 'history') {
        read(w, 'rollout:history')
        return ['deployment.apps/' + name, 'REVISION  IMAGE', ...replicaSetsOf(w, d).sort((a, b) => a.revision - b.revision).map(r => String(r.revision).padEnd(10) + r.template.image)].join('\n')
      }
      if (action === 'undo') {
        const cur = currentReplicaSet(w, d)
        const sets = replicaSetsOf(w, d).filter(r => r !== cur).sort((a, b) => b.revision - a.revision)
        const wanted = flags.get('--to-revision')
        const to = wanted ? sets.find(r => r.revision === integer(wanted, '--to-revision', 1, 999)) : sets[0]
        if (!to) fail('error: no rollout history found for deployment "' + name + '"' + (wanted ? ' at revision ' + wanted : ''))
        editDeployment(w, d, () => { d.template = { ...to.template } }, 'Rolled back ' + name + ' to the template of revision ' + to.revision)
        return 'deployment.apps/' + name + ' rolled back'
      }
      if (action === 'restart') {
        editDeployment(w, d, () => { d.template = { ...d.template, restartedAt: 't' + w.tick + '-' + w.seq } }, 'Rollout restart requested for ' + name + ': the Pod template got a new restartedAt annotation')
        return 'deployment.apps/' + name + ' restarted'
      }
      return fail('kubectl rollout supports: status | history | undo | restart deployment/NAME')
    }
    case 'logs': {
      const name = pos[0] ?? fail('error: expected POD name')
      const p = w.pods.find(x => x.namespace === ns && x.name === name) ?? fail('Error from server (NotFound): pods "' + name + '" not found')
      const node = nodeOf(w, p)
      if (p.phase !== 'Running') fail('Error from server (BadRequest): container in pod "' + name + '" is waiting to start: ' + (p.phase === 'ImagePullBackOff' ? 'trying and failing to pull image' : 'ContainerCreating'))
      if (node?.disconnected !== null) fail('Error from server: Get "https://' + p.node + ':10250/containerLogs/...": dial tcp: i/o timeout (node unreachable)')
      read(w, 'logs')
      const served = w.requests.filter(r => r.pod === name)
      return [p.image + ' started; listening on :' + (w.replicaSets.find(r => r.name === p.replicaSet)?.template.port ?? 80), ...served.slice(-5).map(r => 'tick ' + r.tick + ' "GET / HTTP/1.1" 200 (request #' + r.id + ')')].join('\n')
    }
    case 'cordon': case 'uncordon': {
      const n = w.nodes.find(x => x.name === pos[0]) ?? fail('Error from server (NotFound): nodes "' + (pos[0] ?? '') + '" not found')
      const want = verb === 'cordon'
      if (n.cordoned === want) return 'node/' + n.name + ' already ' + (want ? 'cordoned' : 'uncordoned')
      n.cordoned = want
      event(w, 'kubernetes', want ? 'NodeCordoned' : 'NodeUncordoned', 'node/' + n.name, n.name + (want ? ' marked unschedulable. Existing Pods keep running.' : ' accepts new Pods again.'))
      return 'node/' + n.name + ' ' + verb + 'ed'
    }
    case 'drain': {
      const n = w.nodes.find(x => x.name === pos[0]) ?? fail('Error from server (NotFound): nodes "' + (pos[0] ?? '') + '" not found')
      const lines: string[] = []
      if (!n.cordoned) {
        n.cordoned = true
        event(w, 'kubernetes', 'NodeCordoned', 'node/' + n.name, n.name + ' marked unschedulable by drain.')
        lines.push('node/' + n.name + ' cordoned')
      } else lines.push('node/' + n.name + ' already cordoned')
      const evicted = w.pods.filter(p => p.node === n.name)
      w.pods = w.pods.filter(p => p.node !== n.name)
      for (const p of evicted) {
        event(w, 'kubernetes', 'PodEvicted', 'pod/' + key(p.namespace, p.name), p.name + ' evicted from ' + n.name + ' by drain. Its ReplicaSet will create a replacement elsewhere.')
        lines.push('evicting pod ' + p.namespace + '/' + p.name)
      }
      lines.push('node/' + n.name + ' drained')
      return lines.join('\n')
    }
    case 'edit': case 'exec': case 'port-forward': case 'patch': case 'label': case 'annotate': case 'top': case 'run': case 'config': case 'auth': case 'proxy': case 'cp': case 'attach':
      return fail('kubectl ' + verb + ' is not modeled in this simulator. ' + (verb === 'edit' ? 'Open the Files drawer to edit a manifest, then kubectl apply -f.' : 'Run "help kubectl" to see supported operations.'))
    default:
      return fail('kubectl: unknown command "' + (verb ?? '') + '". Run "help kubectl".')
  }
}

/* ---------- shell and dispatch ---------- */

export const helpTopics: Record<string, string[]> = {
  shell: ['pwd', 'ls [PATH]', 'cd PATH', 'cat FILE', 'curl http://SERVICE[.NAMESPACE][:PORT]', 'help [kubectl|git|helm|argocd]', 'clear'],
  kubectl: ['kubectl get nodes|pods|deployments|replicasets|services|endpointslices|events|namespaces|resourcequotas|all [NAME] [-n NS|-A] [-o wide|yaml|json|name] [-l app=NAME]', 'kubectl describe node|pod|deployment|service|resourcequota NAME', 'kubectl create namespace NAME', 'kubectl create deployment NAME --image=IMAGE [--replicas=N] [--port=N]', 'kubectl apply -f FILE|DIR', 'kubectl delete deployment|service|pod|resourcequota NAME | -f FILE', 'kubectl expose deployment NAME --port=N [--target-port=N] [--name=SVC]', 'kubectl scale deployment NAME --replicas=N', 'kubectl set image deployment/NAME CONTAINER=IMAGE', 'kubectl rollout status|history|undo deployment/NAME [--to-revision=N]', 'kubectl logs POD', 'kubectl cordon|uncordon NODE', 'kubectl drain NODE [--ignore-daemonsets] [--delete-emptydir-data]', 'kubectl rollout restart deployment/NAME', 'kubectl create quota NAME --hard=pods=N,requests.cpu=Nm', 'kubectl get|describe resourcequota NAME'],
  git: ['git status', 'git add PATH | . | -A', 'git rm PATH', 'git commit -m "MESSAGE"', 'git push [origin main]', 'git log [--oneline]', 'git diff [--staged]', 'git show [COMMIT]', 'git revert COMMIT'],
  helm: ['helm template RELEASE CHART [-f FILE] [--set K=V]', 'helm lint CHART', 'helm install RELEASE CHART [-f FILE] [--set K=V] [-n NS]', 'helm upgrade [--install] RELEASE CHART [-f FILE] [--set K=V]', 'helm rollback RELEASE [REVISION]', 'helm uninstall RELEASE', 'helm list|history|status RELEASE', 'helm get values|manifest RELEASE'],
  argocd: ['argocd app list', 'argocd app get APP', 'argocd app diff APP', 'argocd app sync APP [--prune]', 'argocd app set APP --sync-policy automated|none [--self-heal] [--auto-prune]', 'argocd app history APP', 'argocd app rollback APP [ID]', 'argocd app wait APP', 'argocd app refresh APP'],
}

export const completions = [...new Set(Object.values(helpTopics).flat().map(c => c.split(/[[<]| [A-Z]/)[0].trim()))]

function shellHelp(topic?: string) {
  if (topic && !helpTopics[topic]) fail('help: no topic ' + topic + '. Topics: ' + Object.keys(helpTopics).join(', '))
  const topics = topic ? [topic] : Object.keys(helpTopics)
  return topics.map(t => t.toUpperCase() + '\n' + helpTopics[t].map(c => '  ' + c).join('\n')).join('\n\n') + (topic ? '' : '\n\nEverything runs in the virtual world: no real shell, network or cluster is contacted.')
}

export function command(w: World, input: string): string {
  const args = tokenize(input)
  if (!args.length) return ''
  const [first, ...rest] = args
  const tool = first === 'k' ? 'kubectl' : first
  switch (tool) {
    case 'help': return shellHelp(rest[0])
    case 'pwd': return w.cwd
    case 'ls': return list(w, rest[0] ?? '.').join('  ')
    case 'cd': {
      const target = resolvePath(w, rest[0] ?? workspace)
      if (!isDir(w, target) || target in w.files) fail('cd: ' + (rest[0] ?? '') + ': Not a directory')
      w.cwd = target
      return ''
    }
    case 'cat': {
      if (rest.length !== 1) fail('usage: cat FILE')
      read(w, 'cat:' + resolvePath(w, rest[0]).replace(workspace + '/', ''))
      return readFile(w, rest[0])
    }
    case 'curl': {
      const { pos } = parseFlags(rest, { value: [], bool: ['-s', '-v', '-i'] })
      if (pos.length !== 1) fail('usage: curl http://SERVICE[.NAMESPACE][:PORT]')
      const req = route(w, pos[0], 'default')
      w.requests.push(req)
      if (w.requests.length > 24) w.requests.shift()
      event(w, 'kubernetes', req.ok ? 'RequestServed' : 'RequestFailed', req.pod ? 'pod/' + key(req.namespace, req.pod) : 'svc/' + key(req.namespace, req.service), 'Request #' + req.id + ': ' + req.hops.join(' → ') + (req.ok ? '' : ' ✕ ' + req.reason))
      if (!req.ok) fail('curl: ' + req.reason + '\n' + req.hops.map(h => '  ' + h).join('\n'))
      return 'HTTP/1.1 200 OK\nx-served-by: ' + req.pod + ' (' + req.node + ')\n\n<h1>' + req.image + '</h1>\n' + req.hops.map(h => '  ' + h).join('\n')
    }
    case 'kubectl': return kubectl(w, rest)
    case 'git': {
      if (!w.cwd.startsWith(repoRoot)) fail('fatal: not a git repository (run cd ' + repoRoot + ' first)')
      const { pos, flags } = parseFlags(rest, { value: ['-m'], bool: ['-A', '--oneline', '--staged'], alias: { '--all': '-A', '--cached': '--staged', '--message': '-m' } })
      const out = git(w, pos, flags)
      if (['status', 'log', 'diff', 'show'].includes(pos[0] ?? '')) read(w, 'git:' + pos[0])
      return out
    }
    case 'helm': {
      const { pos, flags, multi } = parseFlags(rest, { value: ['-n', '-f', '--set'], bool: ['--install', '-A'], multi: ['-f', '--set'], alias: { '--namespace': '-n', '--values': '-f', '--all-namespaces': '-A' } })
      const out = helm(w, pos, flags, multi, 'default')
      if (['list', 'ls', 'history', 'status', 'get'].includes(pos[0] ?? '')) read(w, 'helm:' + (pos[0] === 'ls' ? 'list' : pos[0]))
      return out
    }
    case 'argocd': {
      const { pos, flags } = parseFlags(rest, { value: ['--sync-policy', '--revision'], bool: ['--prune', '--self-heal', '--auto-prune'] })
      return argocd(w, pos, flags)
    }
    case 'clear': return ''
    case 'vi': case 'vim': case 'nano': case 'edit':
      return fail(tool + ' is not available. Open the Files drawer to edit, then save to the virtual workspace.')
    case 'sudo': case 'ssh': case 'docker': case 'wget': case 'bash': case 'sh': case 'rm': case 'mv': case 'cp': case 'echo': case 'export':
      return fail(tool + ': not available in this virtual terminal (no real shell, network or host access).')
    default:
      return fail(tool + ': command not found. Run "help".')
  }
}

