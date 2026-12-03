import type { Mission } from './schema'
import { missionData } from './missions'

export type MissionSummary = Pick<Mission, 'id' | 'world' | 'title' | 'summary' | 'difficulty' | 'durationMinutes' | 'concepts'> & { objectives: number }

/** List-view fields without zod or the simulator; a unit test keeps this equal to the validated catalog. */
export const missionSummaries: MissionSummary[] = (missionData as Mission[]).map(({ id, world, title, summary, difficulty, durationMinutes, concepts, steps }) => ({ id, world, title, summary, difficulty, durationMinutes, concepts, objectives: steps.length }))

const index = new Map(missionSummaries.map(m => [m.id, m]))
export function summaryById(id: string): MissionSummary {
  const m = index.get(id)
  if (!m) throw new Error('Unknown mission ' + id)
  return m
}

export const worlds = [
  { id: 'kubernetes', name: 'Kubernetes City', tagline: 'Worker islands, a control plane district, container buildings and packet roads.', accent: 'city' },
  { id: 'gitops', name: 'GitOps Railway', tagline: 'Git revisions leave the repository station; Argo CD compares, syncs in waves and patrols for drift.', accent: 'rail' },
  { id: 'helm', name: 'Helm Factory', tagline: 'Values streams feed template machines that press manifests and stamp numbered releases.', accent: 'factory' },
  { id: 'integrated', name: 'Junction', tagline: 'Where the factory, railway and city connect: charts in Git, rendered by Argo CD, run by Kubernetes.', accent: 'junction' },
] as const

export type WorldId = (typeof worlds)[number]['id']
