import { mission, type Mission } from './schema'
import { missionData } from './missions'

export type { Mission }

export const missions: Mission[] = missionData.map(m => mission.parse(m))

const index = new Map(missions.map(m => [m.id, m]))

export function missionById(id: string): Mission {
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
