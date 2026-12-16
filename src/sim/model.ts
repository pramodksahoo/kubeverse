export type WorldKind = 'kubernetes' | 'gitops' | 'helm' | 'integrated'

export interface Template {
  container: string
  image: string
  port: number
  cpu: number
  memory: number
  /** True when the container declares a livenessProbe. */
  liveness?: boolean
  /** Set by `kubectl rollout restart`; changes the template hash so new Pods replace the old ones. */
  restartedAt?: string
}

export interface Ownership {
  /** `argocd:<app>` or `helm:<release>`; null when created directly with kubectl. */
  managedBy: string | null
  wave: number
}

export interface Deployment extends Ownership {
  name: string
  namespace: string
  replicas: number
  template: Template
  generation: number
  revision: number
}

export interface ReplicaSet {
  name: string
  namespace: string
  deployment: string
  hash: string
  revision: number
  template: Template
  replicas: number
}

export type PodPhase = 'Pending' | 'ContainerCreating' | 'Running' | 'ImagePullBackOff'

export interface Pod {
  name: string
  namespace: string
  app: string
  replicaSet: string
  revision: number
  image: string
  node: string | null
  phase: PodPhase
  ready: boolean
  ip: string
  restarts: number
  /** Tick at which the container process deadlocked; null while it responds. */
  hung: number | null
}

export interface Quota {
  name: string
  namespace: string
  pods?: number
  cpu?: number
}

export interface Service extends Ownership {
  name: string
  namespace: string
  selector: string
  port: number
  targetPort: number
  clusterIP: string
}

export interface Node {
  name: string
  cpu: number
  memory: number
  /** Tick at which physical connectivity was lost; null while connected. */
  disconnected: number | null
  /** Control-plane observation: true once the node controller marks it NotReady. */
  notReady: boolean
  evicted: boolean
  cordoned: boolean
}

export interface SimEvent {
  seq: number
  tick: number
  world: WorldKind
  type: string
  target: string
  text: string
}

export interface Request {
  id: number
  tick: number
  service: string
  namespace: string
  hops: string[]
  pod: string | null
  node: string | null
  image: string | null
  ok: boolean
  reason: string
  afterFault: boolean
  afterDetection: boolean
}

export interface Commit {
  id: string
  parent: string | null
  message: string
  tick: number
  tree: Record<string, string>
}

export interface Git {
  index: Record<string, string>
  commits: Commit[]
  head: string | null
  remote: string | null
}

export interface SyncOperation {
  revision: string
  waves: number[]
  wave: number
  phase: 'Running' | 'Succeeded' | 'Failed'
  message: string
  prune: boolean
}

export interface Application {
  name: string
  path: string
  source: 'directory' | 'helm'
  namespace: string
  automated: boolean
  selfHeal: boolean
  prune: boolean
  observedRevision: string | null
  syncedRevision: string | null
  operation: SyncOperation | null
  history: { id: number; revision: string; tick: number }[]
  selfHealDue: number | null
}

export interface ReleaseRevision {
  revision: number
  status: 'deployed' | 'superseded' | 'failed' | 'uninstalled'
  chart: string
  values: Record<string, unknown>
  manifest: string
  description: string
  tick: number
}

export interface Release {
  name: string
  namespace: string
  revisions: ReleaseRevision[]
}

export interface Provenance {
  key: string
  value: string
  source: string
}

export interface RenderRecord {
  release: string
  chart: string
  sources: string[]
  provenance: Provenance[]
  documents: { source: string; kind: string; name: string }[]
  error: string
  tick: number
  mode: 'template' | 'install' | 'upgrade' | 'argocd'
}

export interface Fault {
  kind: 'disconnect' | 'readiness' | 'repo-unavailable' | 'capacity' | 'hang'
  target: string
  tick: number
  /** Original allocatable CPU for a capacity fault so it can be restored exactly. */
  previous?: number
}

export interface Evidence {
  reads: string[]
  renders: number
  /** `kind:target` for every fault injected since the mission started (faults may later be cleared). */
  faults: string[]
  /** `ns/name` of every Pod deleted with kubectl since the mission started. */
  deletes: string[]
}

export interface World {
  tick: number
  seq: number
  cwd: string
  files: Record<string, string>
  namespaces: string[]
  nodes: Node[]
  deployments: Deployment[]
  replicaSets: ReplicaSet[]
  pods: Pod[]
  services: Service[]
  quotas: Quota[]
  events: SimEvent[]
  requests: Request[]
  requestCount: number
  faults: Fault[]
  git: Git
  apps: Application[]
  releases: Release[]
  render: RenderRecord | null
  evidence: Evidence
  images: string[]
}

export const workspace = '/workspace'
export const repoRoot = '/workspace/repo'

export function emptyWorld(): World {
  return {
    tick: 0, seq: 0, cwd: workspace, files: {}, namespaces: ['default', 'kube-system'],
    nodes: [], deployments: [], replicaSets: [], pods: [], services: [], quotas: [], events: [], requests: [], requestCount: 0,
    faults: [], git: { index: {}, commits: [], head: null, remote: null }, apps: [], releases: [], render: null,
    evidence: { reads: [], renders: 0, faults: [], deletes: [] }, images: ['nginx:1.27', 'nginx:1.28', 'postgres:16', 'redis:7.4'],
  }
}

export function event(w: World, world: WorldKind, type: string, target: string, text: string) {
  w.events.push({ seq: ++w.seq, tick: w.tick, world, type, target, text })
  if (w.events.length > 120) w.events.splice(0, w.events.length - 120)
}

export const key = (namespace: string, name: string) => namespace + '/' + name
