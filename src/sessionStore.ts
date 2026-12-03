import { create } from 'zustand'
import type { Journal } from './sim/kernel'
import { missionSummaries } from './content/summaries'

/** Tab-session storage without the simulator, so list and practice screens stay light. */
export const key = 'kubeverse:v2:session'
const legacyKey = 'kubeverse:v1:session'
const LIMIT = 1_900_000
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const missionIds = new Set(missionSummaries.map(m => m.id))

export interface ExamRecord { answers: Record<string, number[]>; submitted: boolean }
interface Memory {
  version: 2
  session: string
  missions: Record<string, Journal>
  /** Objective completion per mission, kept so the atlas and practice arena can show progress without replaying. */
  progress: Record<string, boolean[]>
  predictions: Record<string, Record<string, number>>
  exam?: ExamRecord
}

const fresh = (): Memory => ({ version: 2, session: crypto.randomUUID(), missions: {}, progress: {}, predictions: {} })
let memory: Memory = fresh()
/** The live tab record; `resetSession` reloads the page, so the reference never changes while code holds it. */
export const mem = () => memory
let warning = ''
let protectedRecord = false

const plainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

try {
  const raw = sessionStorage.getItem(key)
  if (raw) {
    if (raw.length > LIMIT) throw new Error('too large')
    const s: unknown = JSON.parse(raw)
    if (!plainObject(s) || s.version !== 2 || typeof s.session !== 'string' || !uuid.test(s.session) || !plainObject(s.missions)) throw new Error('shape')
    const pick = <T,>(o: unknown, ok: (v: unknown) => boolean) => (plainObject(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => missionIds.has(k) && ok(v))) as Record<string, T> : {})
    memory = {
      version: 2,
      session: s.session,
      missions: pick<Journal>(s.missions, plainObject),
      progress: pick<boolean[]>(s.progress, v => Array.isArray(v) && v.every(x => typeof x === 'boolean')),
      predictions: pick<Record<string, number>>(s.predictions, v => plainObject(v) && Object.values(v).every(x => Number.isInteger(x))),
      exam: plainObject(s.exam) && plainObject(s.exam.answers) && typeof s.exam.submitted === 'boolean'
        && Object.values(s.exam.answers).every(a => Array.isArray(a) && a.every(x => Number.isInteger(x))) ? s.exam as unknown as ExamRecord : undefined,
    }
  } else if (sessionStorage.getItem(legacyKey)) {
    warning = 'This tab held progress from an earlier KubeVerse format. It cannot be replayed by the new engine, so a fresh session started.'
    sessionStorage.removeItem(legacyKey)
  }
} catch {
  warning = 'Saved session data could not be restored. Use Reset session to replace it; until then changes are kept in memory only.'
  protectedRecord = true
}

export function persist() {
  if (protectedRecord) return
  try {
    const snapshot = JSON.stringify(memory)
    if (snapshot.length > LIMIT) { warning = 'Session snapshot exceeds the restore limit. Refresh will resume the last saved operation.'; return }
    sessionStorage.setItem(key, snapshot)
    if (!warning.startsWith('This tab held')) warning = ''
  } catch { warning = 'Session storage is unavailable. Refreshing could lose this work.' }
}

export function resetSession() {
  try { sessionStorage.removeItem(key) } catch { /* memory-only session */ }
  memory = fresh()
  location.reload()
}
export const getWarning = () => warning
export const getExam = () => memory.exam
export function saveExam(exam: ExamRecord | undefined) { memory.exam = exam; persist() }
export const getProgress = (id: string) => memory.progress[id]
export const getPrediction = (mission: string, step: number) => memory.predictions[mission]?.[String(step)]
export function savePrediction(mission: string, step: number, choice: number) {
  memory.predictions[mission] = { ...memory.predictions[mission], [String(step)]: choice }
  persist()
  usePredictions.setState({ version: usePredictions.getState().version + 1 })
}
export const usePredictions = create<{ version: number }>(() => ({ version: 0 }))

