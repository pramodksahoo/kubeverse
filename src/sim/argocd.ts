import { event, repoRoot, type Application, type World } from './model'
import { parseManifests, type ResourceSpec } from './manifest'
import { applySpec, deleteResource, deploymentStatus, findDeployment, findService, liveOf, sameTemplate } from './k8s'
import { renderFiles } from './helm'
import { commitById } from './git'
import { fail } from './util'

export type SyncStatus = 'Synced' | 'OutOfSync' | 'Unknown'
export type Health = 'Healthy' | 'Progressing' | 'Degraded' | 'Missing' | 'Unknown'

export interface ResourceCompare {
  kind: 'Deployment' | 'Service'
  name: string
  namespace: string
  wave: number
  status: SyncStatus
  health: Health
  diff: string[]
  prune: boolean
}

export interface Comparison {
  revision: string | null
  sync: SyncStatus
  health: Health
  error: string
  resources: ResourceCompare[]
  desired: ResourceSpec[]
}

const owner = (app: Application) => 'argocd:' + app.name

export function desiredAt(w: World, app: Application, revision: string | null): { desired: ResourceSpec[]; error: string } {
  if (w.faults.some(f => f.kind === 'repo-unavailable')) return { desired: [], error: 'ComparisonError: rpc error: repository not accessible (repo-server fault injected)' }
  const commit = commitById(w, revision)
  if (!commit) return { desired: [], error: 'ComparisonError: no pushed revision' }
  const prefix = app.path.replace(/\/$/, '') + '/'
  const files: Record<string, string> = {}
  for (const [p, text] of Object.entries(commit.tree)) if (p.startsWith(prefix)) files[repoRoot + '/' + p] = text
  if (!Object.keys(files).length) return { desired: [], error: '' }
  try {
    if (app.source === 'helm') {
      const root = repoRoot + '/' + app.path.replace(/\/$/, '')
      const out = renderFiles(files, root, { release: app.name, chart: app.path, namespace: app.namespace, valueFiles: [], sets: [], revision: 1, isUpgrade: false }, 'argocd', w.tick)
      return { desired: out.resources.filter(r => r.kind !== 'Namespace'), error: '' }
    }
    const desired = Object.keys(files).filter(f => /\.ya?ml$/.test(f)).sort().flatMap(f => parseManifests(files[f], f.slice(repoRoot.length + 1)))
    return { desired: desired.filter(r => r.kind !== 'Namespace'), error: '' }
  } catch (e) {
    return { desired: [], error: 'ComparisonError: failed to generate manifests: ' + (e instanceof Error ? e.message : 'unknown') }
  }
}

function diffSpec(desired: ResourceSpec, live: ResourceSpec | null): string[] {
  if (!live) return ['resource missing from cluster']
  const out: string[] = []
  if (desired.kind === 'Deployment' && live.kind === 'Deployment') {
    if (desired.replicas !== live.replicas) out.push('spec.replicas: Git ' + desired.replicas + ' · live ' + live.replicas)
    if (!sameTemplate(desired.template, live.template)) {
      for (const k of Object.keys(desired.template) as (keyof typeof desired.template)[]) if (desired.template[k] !== live.template[k]) out.push('container.' + k + ': Git ' + desired.template[k] + ' · live ' + live.template[k])
    }
  }
  if (desired.kind === 'Service' && live.kind === 'Service') {
    if (desired.selector !== live.selector) out.push('spec.selector.app: Git ' + desired.selector + ' · live ' + live.selector)
    if (desired.port !== live.port) out.push('spec.ports[0].port: Git ' + desired.port + ' · live ' + live.port)
    if (desired.targetPort !== live.targetPort) out.push('spec.ports[0].targetPort: Git ' + desired.targetPort + ' · live ' + live.targetPort)
  }
  return out
}

function healthOf(w: World, kind: 'Deployment' | 'Service', ns: string, name: string): Health {
  if (kind === 'Service') return findService(w, ns, name) ? 'Healthy' : 'Missing'
  const d = findDeployment(w, ns, name)
  if (!d) return 'Missing'
  const s = deploymentStatus(w, d)
  if (s.failing) return 'Degraded'
  return s.complete ? 'Healthy' : 'Progressing'
}

const rank: Health[] = ['Healthy', 'Progressing', 'Missing', 'Degraded', 'Unknown']

export function compare(w: World, app: Application): Comparison {
  const revision = app.observedRevision
  const { desired, error } = desiredAt(w, app, revision)
  if (error) return { revision, sync: 'Unknown', health: 'Unknown', error, resources: [], desired }
  const resources: ResourceCompare[] = desired.filter((r): r is Extract<ResourceSpec, { kind: 'Deployment' | 'Service' }> => r.kind === 'Deployment' || r.kind === 'Service').map(r => {
    const ns = r.namespace ?? app.namespace
    const live = liveOf(w, r.kind, ns, r.name)
    const diff = diffSpec({ ...r, namespace: ns }, live)
    return { kind: r.kind, name: r.name, namespace: ns, wave: r.wave, status: diff.length ? 'OutOfSync' : 'Synced', health: healthOf(w, r.kind, ns, r.name), diff, prune: false }
  })
  const managed = [...w.deployments.map(d => ({ kind: 'Deployment' as const, r: d })), ...w.services.map(s => ({ kind: 'Service' as const, r: s }))].filter(x => x.r.managedBy === owner(app))
  for (const m of managed) if (!resources.some(r => r.kind === m.kind && r.name === m.r.name && r.namespace === m.r.namespace)) {
    resources.push({ kind: m.kind, name: m.r.name, namespace: m.r.namespace, wave: m.r.wave, status: 'OutOfSync', health: healthOf(w, m.kind, m.r.namespace, m.r.name), diff: ['not in Git: requires pruning'], prune: true })
  }
  resources.sort((a, b) => a.wave - b.wave || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
  const sync: SyncStatus = resources.some(r => r.status === 'OutOfSync') ? 'OutOfSync' : 'Synced'
  const health = resources.filter(r => !r.prune).reduce<Health>((worst, r) => rank.indexOf(r.health) > rank.indexOf(worst) ? r.health : worst, 'Healthy')
  return { revision, sync, health, error: '', resources, desired }
}

export function startSync(w: World, app: Application, revision: string | null, prune: boolean, reason: string) {
  if (!revision) fail('FATA[0000] rpc error: application has no pushed revision to sync')
  const { desired, error } = desiredAt(w, app, revision)
  if (error) fail('FATA[0000] ' + error)
  const managed = w.deployments.some(d => d.managedBy === owner(app)) || w.services.some(s => s.managedBy === owner(app))
  if (!desired.length && managed && reason !== 'manual') fail('auto-sync will wipe out all resources; refusing because allowEmpty is false')
  const waves = [...new Set(desired.map(r => r.wave))].sort((a, b) => a - b)
  app.operation = { revision, waves: waves.length ? waves : [0], wave: 0, phase: 'Running', message: 'Sync started (' + reason + ')', prune }
  app.selfHealDue = null
  event(w, 'gitops', 'SyncStarted', 'argocd/' + app.name, reason[0].toUpperCase() + reason.slice(1) + ' sync of ' + app.name + ' to ' + revision + ' started' + (waves.length > 1 ? ' with waves ' + waves.join(', ') : ''))
}

export function progressOperation(w: World, app: Application) {
  const op = app.operation
  if (!op || op.phase !== 'Running') return
  const { desired, error } = desiredAt(w, app, op.revision)
  if (error) { op.phase = 'Failed'; op.message = error; event(w, 'gitops', 'SyncFailed', 'argocd/' + app.name, 'Sync failed: ' + error); return }
  const wave = op.waves[op.wave]
  const batch = desired.filter(r => r.wave === wave)
  for (const r of batch) {
    const ns = r.kind === 'Namespace' ? '' : r.namespace ?? app.namespace
    if (r.kind !== 'Namespace') {
      const live = r.kind === 'Deployment' ? findDeployment(w, ns, r.name) : findService(w, ns, r.name)
      if (live && live.managedBy && live.managedBy !== owner(app)) { op.phase = 'Failed'; op.message = r.kind + ' ' + r.name + ' is managed by ' + live.managedBy; event(w, 'gitops', 'SyncFailed', 'argocd/' + app.name, 'Sync failed: ' + op.message); return }
    }
    const result = applySpec(w, r, app.namespace, owner(app))
    if (!result.endsWith('unchanged')) event(w, 'gitops', 'ResourceApplied', 'argocd/' + app.name, 'Wave ' + wave + ': ' + result)
  }
  const last = op.wave === op.waves.length - 1
  if (!last) {
    const health = batch.filter(r => r.kind !== 'Namespace').map(r => healthOf(w, r.kind as 'Deployment' | 'Service', r.namespace ?? app.namespace, r.name))
    if (health.includes('Degraded')) {
      op.phase = 'Failed'
      op.message = 'Wave ' + wave + ' resource is Degraded; later waves were not applied'
      event(w, 'gitops', 'SyncFailed', 'argocd/' + app.name, op.message)
      return
    }
    if (health.some(h => h !== 'Healthy')) { op.message = 'Waiting for wave ' + wave + ' to become Healthy'; return }
    op.wave++
    op.message = 'Wave ' + wave + ' Healthy; continuing with wave ' + op.waves[op.wave]
    event(w, 'gitops', 'WaveHealthy', 'argocd/' + app.name, op.message)
    return
  }
  if (op.prune) {
    for (const d of w.deployments.filter(d => d.managedBy === owner(app) && !desired.some(r => r.kind === 'Deployment' && r.name === d.name))) { deleteResource(w, 'Deployment', d.namespace, d.name); event(w, 'gitops', 'Pruned', 'argocd/' + app.name, 'Pruned Deployment ' + d.name) }
    for (const s of w.services.filter(s => s.managedBy === owner(app) && !desired.some(r => r.kind === 'Service' && r.name === s.name))) { deleteResource(w, 'Service', s.namespace, s.name); event(w, 'gitops', 'Pruned', 'argocd/' + app.name, 'Pruned Service ' + s.name) }
  }
  op.phase = 'Succeeded'
  op.message = 'Successfully synced (all waves applied). Health is evaluated separately.'
  app.syncedRevision = op.revision
  app.history.push({ id: app.history.length, revision: op.revision, tick: w.tick })
  if (app.history.length > 10) app.history.shift()
  event(w, 'gitops', 'SyncSucceeded', 'argocd/' + app.name, 'Sync to ' + op.revision + ' succeeded. Health: ' + compare(w, app).health)
}

export function stepArgo(w: World) {
  for (const app of w.apps) {
    const available = !w.faults.some(f => f.kind === 'repo-unavailable')
    if (available && app.observedRevision !== w.git.remote) {
      app.observedRevision = w.git.remote
      event(w, 'gitops', 'RevisionObserved', 'argocd/' + app.name, 'Repo server resolved origin/main to ' + w.git.remote)
    }
    if (app.operation?.phase === 'Running') { progressOperation(w, app); continue }
    if (!app.automated || !available) continue
    const failedSame = app.operation?.phase === 'Failed' && app.operation.revision === app.observedRevision
    if (app.observedRevision !== app.syncedRevision && !failedSame) {
      try { startSync(w, app, app.observedRevision, app.prune, 'automated') } catch (e) {
        app.operation = { revision: app.observedRevision ?? '', waves: [0], wave: 0, phase: 'Failed', message: e instanceof Error ? e.message : 'failed', prune: app.prune }
        event(w, 'gitops', 'SyncFailed', 'argocd/' + app.name, app.operation.message)
      }
      continue
    }
    const c = compare(w, app)
    const drift = c.resources.some(r => r.status === 'OutOfSync' && (!r.prune || app.prune))
    if (!drift) { app.selfHealDue = null; continue }
    if (!app.selfHeal) {
      if (app.selfHealDue !== -1) { app.selfHealDue = -1; event(w, 'gitops', 'DriftDetected', 'argocd/' + app.name, 'Live state differs from Git. Self-heal is off, so the controller only reports OutOfSync.') }
      continue
    }
    if (app.selfHealDue === null || app.selfHealDue < 0) {
      app.selfHealDue = w.tick + 1
      event(w, 'gitops', 'DriftDetected', 'argocd/' + app.name, 'Drift detected (' + c.resources.filter(r => r.status === 'OutOfSync').map(r => r.kind + '/' + r.name).join(', ') + '). Self-heal scheduled.')
    } else if (w.tick >= app.selfHealDue) {
      startSync(w, app, app.observedRevision, app.prune, 'self-heal')
      progressOperation(w, app)
    }
  }
}

export function argoHasPendingWork(w: World) {
  return w.apps.some(a => a.operation?.phase === 'Running' || (a.selfHealDue !== null && a.selfHealDue >= 0) || (a.observedRevision !== w.git.remote && !w.faults.some(f => f.kind === 'repo-unavailable')))
}

const pad = (rows: string[][]) => {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(r => (r[i] ?? '').length)))
  return rows.map(r => r.map((c, i) => i === r.length - 1 ? c : c.padEnd(widths[i])).join('   ')).join('\n')
}

function findApp(w: World, name: string | undefined) {
  if (!name) fail('FATA[0000] application name is required')
  return w.apps.find(a => a.name === name) ?? fail('FATA[0000] rpc error: code = NotFound desc = applications.argoproj.io "' + name + '" not found')
}

function policy(app: Application) {
  return app.automated ? 'Automated' + (app.prune ? ' (Prune)' : '') + (app.selfHeal ? ' (SelfHeal)' : '') : 'Manual'
}

export function argocd(w: World, pos: string[], flags: Map<string, string>): string {
  if (!w.apps.length) fail('FATA[0000] no Argo CD control plane exists in this mission')
  const [group, verb, name, extra] = pos
  if (group !== 'app') fail('argocd: only "argocd app ..." is modeled. Login, repo, cluster and project commands are unavailable in this offline simulator.')
  switch (verb) {
    case 'list': {
      return pad([['NAME', 'NAMESPACE', 'STATUS', 'HEALTH', 'SYNCPOLICY', 'PATH', 'TARGET'], ...w.apps.map(a => { const c = compare(w, a); return [a.name, a.namespace, c.sync, c.health, policy(a), a.path, 'main'] })])
    }
    case 'get': {
      const app = findApp(w, name)
      const c = compare(w, app)
      w.evidence.reads.push('argocd:get')
      const lines = [
        'Name:               argocd/' + app.name,
        'Project:            default',
        'Server:             https://kubernetes.default.svc',
        'Namespace:          ' + app.namespace,
        'Repo:               virtual://git.kubeverse.local/platform.git',
        'Target:             main',
        'Path:               ' + app.path + (app.source === 'helm' ? ' (Helm chart, rendered by repo-server; no Helm release is created)' : ''),
        'SyncPolicy:         ' + policy(app),
        'Sync Status:        ' + c.sync + ' to main (' + (c.revision ?? 'none') + ')',
        'Health Status:      ' + c.health,
      ]
      if (c.error) lines.push('', 'CONDITION', c.error)
      if (app.operation) lines.push('', 'Operation:          Sync (' + app.operation.revision + ')', 'Phase:              ' + app.operation.phase, 'Message:            ' + app.operation.message)
      if (c.resources.length) lines.push('', pad([['WAVE', 'KIND', 'NAMESPACE', 'NAME', 'STATUS', 'HEALTH'], ...c.resources.map(r => [String(r.wave), r.kind, r.namespace, r.name, r.status + (r.prune ? ' (requires pruning)' : ''), r.prune ? '' : r.health])]))
      return lines.join('\n')
    }
    case 'diff': {
      const app = findApp(w, name)
      const c = compare(w, app)
      w.evidence.reads.push('argocd:diff')
      if (c.error) fail('FATA[0000] ' + c.error)
      const out = c.resources.filter(r => r.diff.length).flatMap(r => ['===== ' + (r.kind === 'Deployment' ? 'apps/' : '') + r.kind + ' ' + r.namespace + '/' + r.name + ' ======', ...r.diff.map(d => '  ' + d)])
      return out.length ? out.join('\n') : ''
    }
    case 'sync': {
      const app = findApp(w, name)
      if (app.operation?.phase === 'Running') fail('FATA[0000] another operation is already in progress')
      const revision = flags.get('--revision') ?? app.observedRevision
      if (revision !== app.observedRevision && !w.git.commits.some(c => c.id === revision)) fail('FATA[0000] revision ' + revision + ' not found')
      if (app.automated && revision !== app.observedRevision) fail('FATA[0000] cannot sync to a non-HEAD revision while auto-sync is enabled')
      startSync(w, app, revision, flags.has('--prune') || app.prune, 'manual')
      progressOperation(w, app)
      const op = app.operation!
      return 'Operation:     Sync\nRevision:      ' + op.revision + '\nPhase:         ' + op.phase + '\nMessage:       ' + op.message + (op.phase === 'Running' ? '\n\nThe sync continues as the simulation clock advances (later waves wait for health).' : '')
    }
    case 'set': {
      const app = findApp(w, name)
      const mode = flags.get('--sync-policy')
      if (mode && mode !== 'automated' && mode !== 'none' && mode !== 'auto') fail('FATA[0000] --sync-policy must be automated or none')
      if (!mode && !flags.has('--self-heal') && !flags.has('--auto-prune')) fail('usage: argocd app set NAME --sync-policy automated|none [--self-heal] [--auto-prune]')
      if (mode) app.automated = mode !== 'none'
      if (mode === 'none') { app.selfHeal = false; app.prune = false }
      if (flags.has('--self-heal')) { if (!app.automated) fail('FATA[0000] --self-heal requires automated sync'); app.selfHeal = true }
      if (flags.has('--auto-prune')) { if (!app.automated) fail('FATA[0000] --auto-prune requires automated sync'); app.prune = true }
      app.selfHealDue = null
      event(w, 'gitops', 'PolicyChanged', 'argocd/' + app.name, app.name + ' sync policy is now ' + policy(app))
      return ''
    }
    case 'history': {
      const app = findApp(w, name)
      return pad([['ID', 'TICK', 'REVISION'], ...app.history.map(h => [String(h.id), String(h.tick), h.revision])])
    }
    case 'wait': {
      const app = findApp(w, name)
      const c = compare(w, app)
      if (c.sync === 'Synced' && c.health === 'Healthy' && app.operation?.phase !== 'Running') return 'Application ' + app.name + ' is Synced and Healthy at ' + c.revision
      return fail('Condition not met yet: sync ' + c.sync + ', health ' + c.health + (app.operation ? ', operation ' + app.operation.phase : '') + '. The virtual CLI does not block; advance the clock and run wait again.')
    }
    case 'rollback': {
      const app = findApp(w, name)
      if (app.automated) fail('FATA[0000] rollback cannot be initiated when auto-sync is enabled')
      const id = extra === undefined ? app.history.length - 2 : Number(extra)
      const h = app.history.find(x => x.id === id) ?? fail('FATA[0000] application ' + app.name + ' does not have history id ' + extra)
      startSync(w, app, h.revision, false, 'rollback')
      progressOperation(w, app)
      return 'Rolling back ' + app.name + ' to history id ' + id + ' (' + h.revision + '). The app now shows OutOfSync against Git HEAD until Git changes.'
    }
    case 'refresh': {
      const app = findApp(w, name)
      if (w.faults.some(f => f.kind === 'repo-unavailable')) fail('FATA[0000] rpc error: repository not accessible (repo-server fault injected)')
      app.observedRevision = w.git.remote
      return 'Refreshed ' + app.name + ': origin/main is ' + w.git.remote
    }
    default:
      return fail('argocd app: unsupported subcommand ' + (verb ?? '') + '. Supported: list, get, diff, sync [--prune], set, history, wait, rollback, refresh')
  }
}
