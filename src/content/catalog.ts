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

export { worlds, type WorldId } from './summaries'
