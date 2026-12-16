import { parseAllDocuments, visit, isAlias } from 'yaml'
import { z } from 'zod'
import { fail, nameRule } from './util'
import type { Template } from './model'

const name = z.string().regex(nameRule, 'must be a lowercase DNS label')
const image = z.string().max(120).regex(/^[a-z0-9][\w./-]*(?::[\w.-]+)?$/, 'must be an image reference')
const appLabels = z.strictObject({ app: name })
const annotations = z.record(z.string().max(63), z.string().max(253)).optional()
const metadata = z.strictObject({
  name,
  namespace: name.optional(),
  labels: z.record(z.string().max(63), z.string().max(63)).optional(),
  annotations,
})
const quantity = (unit: string, max: number) => z.string()
  .regex(new RegExp('^[1-9]\\d{0,4}' + unit + '$'), 'must use ' + unit + ' units')
  .transform(v => parseInt(v))
  .refine(v => v <= max, 'exceeds the profile limit')

const container = z.strictObject({
  name,
  image,
  ports: z.array(z.strictObject({ containerPort: z.number().int().min(1).max(65535), protocol: z.literal('TCP').optional() })).max(1).optional(),
  resources: z.strictObject({ requests: z.strictObject({ cpu: quantity('m', 4000), memory: quantity('Mi', 8192) }) }).optional(),
  livenessProbe: z.strictObject({
    httpGet: z.strictObject({ path: z.string().regex(/^\/[\w./-]{0,60}$/), port: z.number().int().min(1).max(65535) }),
    initialDelaySeconds: z.number().int().min(0).max(300).optional(),
    periodSeconds: z.number().int().min(1).max(300).optional(),
    failureThreshold: z.number().int().min(1).max(10).optional(),
  }).optional(),
})

const deployment = z.strictObject({
  apiVersion: z.literal('apps/v1'),
  kind: z.literal('Deployment'),
  metadata,
  spec: z.strictObject({
    replicas: z.number().int().min(0).max(20).default(1),
    selector: z.strictObject({ matchLabels: appLabels }),
    template: z.strictObject({
      metadata: z.strictObject({ labels: appLabels }),
      spec: z.strictObject({ containers: z.array(container).length(1, 'this profile models exactly one container') }),
    }),
  }),
})

const service = z.strictObject({
  apiVersion: z.literal('v1'),
  kind: z.literal('Service'),
  metadata,
  spec: z.strictObject({
    type: z.literal('ClusterIP').optional(),
    selector: appLabels,
    ports: z.array(z.strictObject({
      name: name.optional(),
      protocol: z.literal('TCP').optional(),
      port: z.number().int().min(1).max(65535),
      targetPort: z.number().int().min(1).max(65535).optional(),
    })).length(1, 'this profile models exactly one port'),
  }),
})

const resourceQuota = z.strictObject({
  apiVersion: z.literal('v1'),
  kind: z.literal('ResourceQuota'),
  metadata,
  spec: z.strictObject({
    hard: z.strictObject({
      pods: z.string().regex(/^[1-9]\d{0,2}$/, 'must be a whole number').transform(Number).optional(),
      'requests.cpu': quantity('m', 64000).optional(),
    }).refine(h => h.pods !== undefined || h['requests.cpu'] !== undefined, 'set pods or requests.cpu'),
  }),
})

const namespace = z.strictObject({ apiVersion: z.literal('v1'), kind: z.literal('Namespace'), metadata: z.strictObject({ name }) })

export type ResourceSpec =
  | { kind: 'Deployment'; name: string; namespace?: string; replicas: number; template: Template; wave: number }
  | { kind: 'Service'; name: string; namespace?: string; selector: string; port: number; targetPort: number; wave: number }
  | { kind: 'ResourceQuota'; name: string; namespace?: string; pods?: number; cpu?: number; wave: number }
  | { kind: 'Namespace'; name: string; wave: number }

const waveKey = 'argocd.argoproj.io/sync-wave'
function wave(meta: { annotations?: Record<string, string> }) {
  const raw = meta.annotations?.[waveKey]
  if (raw === undefined) return 0
  if (!/^-?\d{1,2}$/.test(raw)) fail('Annotation ' + waveKey + ' must be an integer string')
  return Number(raw)
}

function issues(error: z.ZodError) {
  return error.issues.map(i => (i.path.join('.') || 'document') + ' ' + i.message).join('; ').slice(0, 400)
}

export function parseManifests(text: string, source = 'manifest', allowQuota = false): ResourceSpec[] {
  if (text.length > 16000) fail(source + ': file exceeds 16000 characters')
  const docs = parseAllDocuments(text, { schema: 'core', uniqueKeys: true, prettyErrors: true })
  if (!Array.isArray(docs)) fail(source + ': unsupported YAML stream')
  if (docs.length > 12) fail(source + ': at most 12 documents are supported')
  const out: ResourceSpec[] = []
  for (const doc of docs) {
    const problem = doc.errors[0] ?? doc.warnings[0]
    if (problem) fail(source + ': ' + problem.message.split('\n')[0])
    visit(doc, (_, node) => { if (isAlias(node)) fail(source + ': YAML aliases are unavailable') })
    const value = doc.toJS({ maxAliasCount: 0 })
    if (value === null || value === undefined) continue
    const kind = typeof value === 'object' && 'kind' in value ? String(value.kind) : ''
    if (kind === 'Deployment') {
      const parsed = deployment.safeParse(value)
      if (!parsed.success) fail(source + ': invalid Deployment: ' + issues(parsed.error))
      const { metadata: m, spec } = parsed.data
      if (spec.selector.matchLabels.app !== spec.template.metadata.labels.app) fail(source + ': Deployment selector does not match template labels')
      if (spec.template.metadata.labels.app !== m.name) fail(source + ': this profile requires the app label to equal the Deployment name')
      const c = spec.template.spec.containers[0]
      out.push({
        kind, name: m.name, namespace: m.namespace, replicas: spec.replicas, wave: wave(m),
        template: { container: c.name, image: c.image, port: c.ports?.[0]?.containerPort ?? 80, cpu: c.resources?.requests.cpu ?? 200, memory: c.resources?.requests.memory ?? 128, ...(c.livenessProbe ? { liveness: true } : {}) },
      })
    } else if (kind === 'Service') {
      const parsed = service.safeParse(value)
      if (!parsed.success) fail(source + ': invalid Service: ' + issues(parsed.error))
      const { metadata: m, spec } = parsed.data
      const port = spec.ports[0]
      out.push({ kind, name: m.name, namespace: m.namespace, selector: spec.selector.app, port: port.port, targetPort: port.targetPort ?? port.port, wave: wave(m) })
    } else if (kind === 'ResourceQuota') {
      if (!allowQuota) fail(source + ': ResourceQuota is supported only with kubectl apply in this simulator, not through Git or Helm')
      const parsed = resourceQuota.safeParse(value)
      if (!parsed.success) fail(source + ': invalid ResourceQuota: ' + issues(parsed.error))
      const { metadata: m, spec } = parsed.data
      out.push({ kind, name: m.name, namespace: m.namespace, pods: spec.hard.pods, cpu: spec.hard['requests.cpu'], wave: wave(m) })
    } else if (kind === 'Namespace') {
      const parsed = namespace.safeParse(value)
      if (!parsed.success) fail(source + ': invalid Namespace: ' + issues(parsed.error))
      out.push({ kind, name: parsed.data.metadata.name, wave: -1 })
    } else {
      fail(source + ': unsupported kind ' + (kind || '<missing>') + '. This profile supports Deployment, Service, ResourceQuota and Namespace.')
    }
  }
  return out
}
