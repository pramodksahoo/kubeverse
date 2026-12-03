import type { Mission } from './schema'
import { missionData } from './missions'

export type MissionSummary = Pick<Mission, 'id' | 'world' | 'title' | 'summary' | 'difficulty' | 'durationMinutes'>

/** Campaign-map fields without zod or the simulator; a unit test keeps this equal to the validated catalog. */
export const missionSummaries: MissionSummary[] = (missionData as MissionSummary[]).map(({ id, world, title, summary, difficulty, durationMinutes }) => ({ id, world, title, summary, difficulty, durationMinutes }))
