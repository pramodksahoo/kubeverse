import { missionSummaries as missions, type MissionSummary as Mission, type WorldId } from '../content/summaries'
import type { Profile } from './profile'

export const LINES = [
  { id: 'k8s', world: 'kubernetes', name: 'Kubernetes City line', sub: 'Nodes, Pods, Services and packet roads', short: 'Kubernetes City' },
  { id: 'argo', world: 'gitops', name: 'GitOps Railway line', sub: 'Git is the timetable, Argo CD drives the train', short: 'GitOps Railway' },
  { id: 'helm', world: 'helm', name: 'Helm Factory line', sub: 'Charts, values and release history', short: 'Helm Factory' },
  { id: 'junc', world: 'integrated', name: 'Junction', sub: 'Where the three lines meet', short: 'Junction' },
] as const
export type Line = (typeof LINES)[number]

export const lineFor = (world: WorldId | string): Line => LINES.find(l => l.world === world) ?? LINES[0]
export const lineOf = (m: Mission) => lineFor(m.world)
export const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const
export const BOSS = new Set(['selector-mismatch'])

/** Recommended order only (DECISIONS D3): explains why a stop is suggested later, never blocks it. */
export function lockInfo(m: Mission, p: Profile) {
  const done = (id: string) => p.stars[id] !== undefined
  const line = missions.filter(x => x.world === m.world), i = line.indexOf(m)
  if (m.world === 'integrated') return (['kubernetes', 'gitops', 'helm'] as const).every(w => missions.some(x => x.world === w && done(x.id))) ? null : 'Recommended after you finish a stop on each of the three lines.'
  if (i === 0) return m.world === 'kubernetes' || done('packet-patrol') ? null : 'Recommended after Packet Patrol on the Kubernetes line.'
  return done(line[i - 1].id) ? null : `Recommended after ${line[i - 1].title}.`
}

export type StopState = 'done' | 'lock' | 'cur'
export function stopStates(line: Mission[], p: Profile): StopState[] {
  let first = true
  return line.map(m => {
    if (p.stars[m.id] !== undefined) return 'done'
    if (lockInfo(m, p) || !first) return 'lock'
    first = false
    return 'cur'
  })
}
