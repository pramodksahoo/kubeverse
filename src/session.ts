import { useEffect } from 'react'
import { create } from 'zustand'
import { blank, startFrame, type Frame, type Journal, type Op, type WhatIf } from './sim/kernel'
import { getWarning, mem, persist } from './sessionStore'

export { key, resetSession, getWarning, getExam, saveExam, getProgress, getPrediction, savePrediction, usePredictions, type ExamRecord } from './sessionStore'

export interface Projection {
  frame: Frame
  journal: Journal
  hash: string
  busy: boolean
  ready: boolean
  notice: string
  whatif: WhatIf | null
}

export const useWorld = create<Projection>(() => ({ frame: startFrame('sandbox'), journal: blank(), hash: '', busy: false, ready: false, notice: getWarning(), whatif: null }))

type Message = { kind: 'act'; op: Op } | { kind: 'seek'; cursor: number } | { kind: 'reset' } | { kind: 'whatif'; ops: Op[]; ticks: number }
let send: (message: Message) => void = () => {}
export const act = (op: Op) => send({ kind: 'act', op })
export const seek = (cursor: number) => send({ kind: 'seek', cursor })
export const reset = () => send({ kind: 'reset' })
export const runWhatIf = (ops: Op[], ticks: number) => send({ kind: 'whatif', ops, ticks })
export const clearNotice = () => useWorld.setState({ notice: '' })

/** Asks before an action would discard the rewound part of the timeline. */
const confirmBranch = () => confirm('You rewound the timeline. Continue from here and discard the later operations?')

export function useConnection(mission: string) {
  useEffect(() => {
    const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' })
    const epoch = crypto.randomUUID()
    let id = 0, valid = true, preserve = false
    useWorld.setState({ frame: startFrame(mission), journal: blank(), hash: '', busy: false, ready: false, notice: getWarning(), whatif: null })
    const post = (message: object) => worker.postMessage({ ...message, protocol: 2, epoch, session: mem().session, id: ++id })
    send = message => {
      const { journal } = useWorld.getState()
      if (message.kind === 'act' && journal.cursor < journal.ops.length && !confirmBranch()) return
      if (message.kind === 'reset') preserve = false
      post(message)
    }
    worker.onmessage = ({ data }) => {
      if (!valid || data.epoch !== epoch || data.session !== mem().session) return
      if (data.error) { useWorld.setState({ notice: data.error }); return }
      if (data.kind === 'whatif') { useWorld.setState({ whatif: data.whatif }); return }
      if (data.warning) preserve = true
      if (!preserve) {
        mem().missions[mission] = data.journal
        mem().progress[mission] = (data.frame as Frame).progress.map(Boolean)
        persist()
      }
      useWorld.setState({ frame: data.frame, journal: data.journal, hash: data.hash, busy: data.busy, ready: true, notice: data.warning || getWarning() })
    }
    worker.onerror = () => useWorld.setState({ ready: false, notice: 'The simulation worker stopped. Reload to recover the last saved operation.' })
    post({ kind: 'init', mission, snapshot: mem().missions[mission] ?? null })
    return () => { valid = false; worker.terminate(); send = () => {} }
  }, [mission])
}
