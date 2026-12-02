import { useEffect } from 'react'
import { create } from 'zustand'
import { blank, startFrame, type Frame, type Journal, type Op, type WhatIf } from './sim/kernel'
import { missions } from './content/catalog'

export const key = 'kubeverse:v2:session'
const legacyKey = 'kubeverse:v1:session'
const LIMIT = 1_900_000
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const missionIds = new Set(missions.map(m => m.id))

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

function persist() {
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

export interface Projection {
  frame: Frame
  journal: Journal
  hash: string
  busy: boolean
  ready: boolean
  notice: string
  whatif: WhatIf | null
}

export const useWorld = create<Projection>(() => ({ frame: startFrame('sandbox'), journal: blank(), hash: '', busy: false, ready: false, notice: warning, whatif: null }))

type Message = { kind: 'act'; op: Op } | { kind: 'seek'; cursor: number } | { kind: 'reset' } | { kind: 'whatif'; ops: Op[]; ticks: number }
let send: (message: Message) => void = () => {}
export const act = (op: Op) => send({ kind: 'act', op })
export const seek = (cursor: number) => send({ kind: 'seek', cursor })
export const reset = () => send({ kind: 'reset' })
export const runWhatIf = (ops: Op[], ticks: number) => send({ kind: 'whatif', ops, ticks })
export const clearNotice = () => useWorld.setState({ notice: '' })

/** Asks before an action would discard the rewound part of the timeline. */
export let confirmBranch: () => boolean = () => confirm('You rewound the timeline. Continue from here and discard the later operations?')
export function setBranchConfirm(fn: () => boolean) { confirmBranch = fn }

export function useConnection(mission: string) {
  useEffect(() => {
    const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' })
    const epoch = crypto.randomUUID()
    let id = 0, valid = true, preserve = false
    useWorld.setState({ frame: startFrame(mission), journal: blank(), hash: '', busy: false, ready: false, notice: warning, whatif: null })
    const post = (message: object) => worker.postMessage({ ...message, protocol: 2, epoch, session: memory.session, id: ++id })
    send = message => {
      const { journal } = useWorld.getState()
      if (message.kind === 'act' && journal.cursor < journal.ops.length && !confirmBranch()) return
      if (message.kind === 'reset') preserve = false
      post(message)
    }
    worker.onmessage = ({ data }) => {
      if (!valid || data.epoch !== epoch || data.session !== memory.session) return
      if (data.error) { useWorld.setState({ notice: data.error }); return }
      if (data.kind === 'whatif') { useWorld.setState({ whatif: data.whatif }); return }
      if (data.warning) preserve = true
      if (!preserve) {
        memory.missions[mission] = data.journal
        memory.progress[mission] = (data.frame as Frame).progress.map(Boolean)
        persist()
      }
      useWorld.setState({ frame: data.frame, journal: data.journal, hash: data.hash, busy: data.busy, ready: true, notice: data.warning || warning })
    }
    worker.onerror = () => useWorld.setState({ ready: false, notice: 'The simulation worker stopped. Reload to recover the last saved operation.' })
    post({ kind: 'init', mission, snapshot: memory.missions[mission] ?? null })
    return () => { valid = false; worker.terminate(); send = () => {} }
  }, [mission])
}
