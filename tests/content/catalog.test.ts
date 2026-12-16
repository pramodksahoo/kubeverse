import { describe, expect, it } from 'vitest'
import { missions, worlds } from '../../src/content/catalog'
import { mission as schema } from '../../src/content/schema'
import { startFrame, apply, stateHash } from '../../src/sim/kernel'

describe('mission catalog', () => {
  it('has unique ids that all belong to a known world', () => {
    const ids = missions.map(m => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    const known = new Set<string>(worlds.map(w => w.id))
    for (const m of missions) expect(known.has(m.world), m.id).toBe(true)
  })

  it('rejects unknown fields and rule types', () => {
    const sample = { ...missions[0] }
    expect(schema.safeParse({ ...sample, extra: 1 }).success).toBe(false)
    expect(schema.safeParse({ ...sample, steps: [{ ...sample.steps[0], rule: { type: 'eval', code: '1' } }] }).success).toBe(false)
  })

  it.each(missions.map(m => [m.id, m] as const))('%s starts deterministically and its suggested commands are supported', (_, m) => {
    expect(stateHash(startFrame(m.id).world)).toBe(stateHash(startFrame(m.id).world))
    for (const f of m.faults) expect(['disconnect', 'readiness', 'repo-down', 'capacity', 'hang']).toContain(f.kind)
    for (const s of m.steps) for (const c of [s.command, ...(s.alternatives ?? [])].filter(Boolean) as string[]) {
      const line = apply(startFrame(m.id), { type: 'command', input: c }).lines.at(-1)!
      expect(line.output, c).not.toMatch(/not supported|unknown command|command not found/i)
    }
  })
})
