import { z } from 'zod'
import { rule } from '../sim/rules'

const name = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/)

export const faultOffer = z.strictObject({
  kind: z.enum(['disconnect', 'readiness', 'repo-down', 'capacity', 'hang']),
  target: z.string().min(1).max(60),
  label: z.string().min(3).max(60),
  explain: z.string().min(10).max(300),
})

export const prediction = z.strictObject({
  prompt: z.string().min(10).max(240),
  choices: z.array(z.string().min(1).max(160)).min(2).max(4),
  answer: z.number().int().min(0).max(3),
  explanation: z.string().min(10).max(400),
}).refine(p => p.answer < p.choices.length, 'answer must index a choice')

export const step = z.strictObject({
  title: z.string().min(3).max(80),
  instruction: z.string().min(10).max(500),
  command: z.string().max(200).optional(),
  alternatives: z.array(z.string().max(200)).max(4).optional(),
  rule,
  prediction: prediction.optional(),
})

export const mission = z.strictObject({
  id: name,
  version: z.literal('2.0.0'),
  world: z.enum(['kubernetes', 'gitops', 'helm', 'integrated']),
  title: z.string().min(3).max(60),
  summary: z.string().min(10).max(300),
  narrative: z.string().min(10).max(600),
  durationMinutes: z.number().int().min(3).max(60),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  concepts: z.array(z.string().min(2).max(40)).min(1).max(8),
  references: z.array(z.url()).min(1).max(6),
  fixture: z.strictObject({
    nodes: z.array(z.strictObject({ name: z.string().regex(/^[a-z][a-z0-9-]{0,30}$/), cpu: z.number().int().min(200).max(8000), memory: z.number().int().min(256).max(16384) })).min(1).max(4),
    namespaces: z.array(name).max(4).optional(),
    files: z.record(z.string().regex(/^[\w./-]+$/).max(120), z.string().max(16000)).optional(),
    repo: z.record(z.string().regex(/^[\w./-]+$/).max(120), z.string().max(16000)).optional(),
    apps: z.array(z.strictObject({ name, path: z.string().max(80), source: z.enum(['directory', 'helm']), namespace: name, automated: z.boolean(), selfHeal: z.boolean(), prune: z.boolean() })).max(3).optional(),
    cwd: z.string().max(80).optional(),
  }),
  setup: z.strictObject({ commands: z.array(z.string().max(300)).max(12), ticks: z.number().int().min(0).max(40) }),
  faults: z.array(faultOffer).max(4),
  steps: z.array(step).min(1).max(10),
  debrief: z.string().min(10).max(1200),
})

export type Mission = z.infer<typeof mission>
export type FaultOffer = z.infer<typeof faultOffer>
