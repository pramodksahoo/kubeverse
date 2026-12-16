import { z } from 'zod'
import type { World } from './model'
import { deploymentStatus, findDeployment, findService, nodeOf } from './k8s'
import { compare } from './argocd'
import { remoteTree } from './git'

const name = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)

type RuleShape =
  | { type: 'read'; prefix: string }
  | { type: 'deploymentDesired'; name: string; namespace?: string; replicas?: number; image?: string }
  | { type: 'deploymentReady'; name: string; namespace?: string; replicas: number; image?: string; minNodes?: number; avoidNode?: string }
  | { type: 'deploymentFailing'; name: string; namespace?: string }
  | { type: 'serviceExists'; name: string; namespace?: string; selector?: string; targetPort?: number }
  | { type: 'request'; service?: string; ok: boolean; fresh?: boolean; afterDetection?: boolean; distinctNodes?: number; image?: string; count?: number }
  | { type: 'fault'; kind: 'disconnect' | 'readiness' | 'repo-unavailable' | 'capacity' | 'hang'; target?: string }
  | { type: 'nodeNotReady'; node: string }
  | { type: 'quota'; namespace: string; pods?: number }
  | { type: 'podDeleted'; app: string; namespace?: string }
  | { type: 'podRestarted'; app: string; namespace?: string; min: number }
  | { type: 'nodeCordoned'; node: string; cordoned: boolean }
  | { type: 'appStatus'; app: string; sync?: 'Synced' | 'OutOfSync' | 'Unknown'; health?: 'Healthy' | 'Progressing' | 'Degraded' | 'Missing' | 'Unknown'; atRemote?: boolean; automated?: boolean; selfHeal?: boolean; prune?: boolean }
  | { type: 'gitPushed'; path: string; contains: string }
  | { type: 'gitCommitted'; path: string; contains: string }
  | { type: 'gitRemoved'; path: string }
  | { type: 'release'; name: string; namespace?: string; minRevision: number; status?: 'deployed' | 'failed'; description?: string }
  | { type: 'noRelease' }
  | { type: 'rendered'; key?: string; source?: string }
  | { type: 'absent'; kind: 'Deployment' | 'Service'; name: string; namespace?: string }
  | { type: 'all'; rules: RuleShape[] }

export const rule: z.ZodType<RuleShape> = z.lazy(() => z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('read'), prefix: z.string().min(3).max(60) }),
  z.strictObject({ type: z.literal('deploymentDesired'), name, namespace: name.optional(), replicas: z.number().int().min(0).max(12).optional(), image: z.string().optional() }),
  z.strictObject({ type: z.literal('deploymentReady'), name, namespace: name.optional(), replicas: z.number().int().min(0).max(12), image: z.string().optional(), minNodes: z.number().int().min(1).max(4).optional(), avoidNode: z.string().optional() }),
  z.strictObject({ type: z.literal('deploymentFailing'), name, namespace: name.optional() }),
  z.strictObject({ type: z.literal('serviceExists'), name, namespace: name.optional(), selector: name.optional(), targetPort: z.number().int().optional() }),
  z.strictObject({ type: z.literal('request'), service: name.optional(), ok: z.boolean(), fresh: z.boolean().optional(), afterDetection: z.boolean().optional(), distinctNodes: z.number().int().min(1).max(4).optional(), image: z.string().optional(), count: z.number().int().min(1).max(8).optional() }),
  z.strictObject({ type: z.literal('fault'), kind: z.enum(['disconnect', 'readiness', 'repo-unavailable', 'capacity', 'hang']), target: z.string().optional() }),
  z.strictObject({ type: z.literal('nodeNotReady'), node: z.string() }),
  z.strictObject({ type: z.literal('quota'), namespace: name, pods: z.number().int().min(1).max(999).optional() }),
  z.strictObject({ type: z.literal('podDeleted'), app: name, namespace: name.optional() }),
  z.strictObject({ type: z.literal('podRestarted'), app: name, namespace: name.optional(), min: z.number().int().min(1).max(10) }),
  z.strictObject({ type: z.literal('nodeCordoned'), node: z.string(), cordoned: z.boolean() }),
  z.strictObject({ type: z.literal('appStatus'), app: name, sync: z.enum(['Synced', 'OutOfSync', 'Unknown']).optional(), health: z.enum(['Healthy', 'Progressing', 'Degraded', 'Missing', 'Unknown']).optional(), atRemote: z.boolean().optional(), automated: z.boolean().optional(), selfHeal: z.boolean().optional(), prune: z.boolean().optional() }),
  z.strictObject({ type: z.literal('gitPushed'), path: z.string(), contains: z.string() }),
  z.strictObject({ type: z.literal('gitCommitted'), path: z.string(), contains: z.string() }),
  z.strictObject({ type: z.literal('gitRemoved'), path: z.string() }),
  z.strictObject({ type: z.literal('release'), name, namespace: name.optional(), minRevision: z.number().int().min(1), status: z.enum(['deployed', 'failed']).optional(), description: z.string().optional() }),
  z.strictObject({ type: z.literal('noRelease') }),
  z.strictObject({ type: z.literal('rendered'), key: z.string().optional(), source: z.string().optional() }),
  z.strictObject({ type: z.literal('absent'), kind: z.enum(['Deployment', 'Service']), name, namespace: name.optional() }),
  z.strictObject({ type: z.literal('all'), rules: z.array(rule).min(2).max(5) }),
]))
export type Rule = RuleShape

/** Evidence baseline captured when the previous objective latched. */
export interface Since { tick: number; requests: number }

function requestsSince(w: World, r: Extract<Rule, { type: 'request' }>, since: Since) {
  return w.requests.filter(q => (!r.fresh || q.id > since.requests) && (!r.service || q.service === r.service))
}

export function check(w: World, r: Rule, since: Since): boolean {
  switch (r.type) {
    case 'read': return w.evidence.reads.some(x => x.startsWith(r.prefix))
    case 'deploymentDesired': {
      const d = findDeployment(w, r.namespace ?? 'default', r.name)
      return !!d && (r.replicas === undefined || d.replicas === r.replicas) && (!r.image || d.template.image === r.image)
    }
    case 'deploymentReady': {
      const d = findDeployment(w, r.namespace ?? 'default', r.name)
      if (!d || d.replicas !== r.replicas || (r.image && d.template.image !== r.image)) return false
      const s = deploymentStatus(w, d)
      if (!s.complete || s.ready !== r.replicas) return false
      const pods = w.pods.filter(p => p.namespace === d.namespace && p.app === d.name)
      if (pods.some(p => nodeOf(w, p)?.disconnected !== null || (r.avoidNode && p.node === r.avoidNode))) return false
      return !r.minNodes || new Set(pods.map(p => p.node)).size >= r.minNodes
    }
    case 'deploymentFailing': {
      const d = findDeployment(w, r.namespace ?? 'default', r.name)
      return !!d && deploymentStatus(w, d).failing
    }
    case 'serviceExists': {
      const s = findService(w, r.namespace ?? 'default', r.name)
      return !!s && (!r.selector || s.selector === r.selector) && (r.targetPort === undefined || s.targetPort === r.targetPort)
    }
    case 'request': {
      const list = requestsSince(w, r, since).filter(q => q.ok === r.ok && (!r.afterDetection || q.afterDetection) && (!r.image || q.image === r.image))
      if (list.length < (r.count ?? 1)) return false
      return !r.distinctNodes || new Set(list.map(q => q.node)).size >= r.distinctNodes
    }
    case 'fault': return w.evidence.faults.some(f => f.startsWith(r.kind + ':' + (r.target ?? '')))
    case 'nodeNotReady': return !!w.nodes.find(n => n.name === r.node)?.notReady
    case 'quota': return w.quotas.some(q => q.namespace === r.namespace && (r.pods === undefined || q.pods === r.pods))
    case 'podDeleted': return w.evidence.deletes.some(x => x.startsWith((r.namespace ?? 'default') + '/' + r.app + '-'))
    case 'podRestarted': return w.pods.filter(p => p.namespace === (r.namespace ?? 'default') && p.app === r.app).reduce((n, p) => n + p.restarts, 0) >= r.min
    case 'nodeCordoned': return !!w.nodes.find(n => n.name === r.node) && !!w.nodes.find(n => n.name === r.node)?.cordoned === r.cordoned
    case 'appStatus': {
      const app = w.apps.find(a => a.name === r.app)
      if (!app) return false
      const c = compare(w, app)
      return (!r.sync || c.sync === r.sync) && (!r.health || c.health === r.health) && (!r.atRemote || (app.syncedRevision === w.git.remote && app.operation?.phase !== 'Running'))
        && (r.automated === undefined || app.automated === r.automated) && (r.selfHeal === undefined || app.selfHeal === r.selfHeal) && (r.prune === undefined || app.prune === r.prune)
    }
    case 'gitPushed': return (remoteTree(w)?.[r.path] ?? '').includes(r.contains) && w.events.some(e => e.type === 'GitPush')
    case 'gitCommitted': return w.git.commits.some(c => c.id === w.git.head && (c.tree[r.path] ?? '').includes(r.contains)) && w.events.some(e => e.type === 'GitCommit')
    case 'gitRemoved': return !!remoteTree(w) && !(r.path in remoteTree(w)!) && w.events.some(e => e.type === 'GitPush')
    case 'release': {
      const rel = w.releases.find(x => x.name === r.name && x.namespace === (r.namespace ?? 'default'))
      const top = rel?.revisions.at(-1)
      return !!top && top.revision >= r.minRevision && (!r.status || top.status === r.status) && (!r.description || top.description.includes(r.description))
    }
    case 'noRelease': return w.releases.length === 0
    case 'rendered': {
      const rec = w.render
      if (!rec || rec.error || w.evidence.renders === 0) return false
      return !r.key || rec.provenance.some(p => p.key === r.key && (!r.source || p.source.includes(r.source)))
    }
    case 'absent': return r.kind === 'Deployment' ? !findDeployment(w, r.namespace ?? 'default', r.name) : !findService(w, r.namespace ?? 'default', r.name)
    case 'all': return r.rules.every(x => check(w, x, since))
  }
}
