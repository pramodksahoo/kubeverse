import { z } from 'zod'
import { apply, blank, hasWork, journal, MAX_OPS, operation, replay, startFrame, stateHash, whatIf, type Frame, type Journal } from './kernel'
import { missions } from '../content/catalog'

const ids = missions.map(m => m.id) as [string, ...string[]]
const envelope = z.object({ protocol: z.literal(2), session: z.uuid(), epoch: z.uuid(), id: z.number().int().nonnegative() })
const request = z.discriminatedUnion('kind', [
  envelope.extend({ kind: z.literal('init'), mission: z.enum(ids), snapshot: z.unknown() }),
  envelope.extend({ kind: z.literal('act'), op: operation }),
  envelope.extend({ kind: z.literal('seek'), cursor: z.number().int().min(0).max(MAX_OPS) }),
  envelope.extend({ kind: z.literal('reset') }),
  envelope.extend({ kind: z.literal('whatif'), ops: z.array(operation).max(6), ticks: z.number().int().min(1).max(20) }),
])

let j: Journal = blank()
let f: Frame | null = null
let mission = ''
let epoch = ''
let session = ''
let last = -1

const JOURNAL_BUDGET = 500_000

function project(frame: Frame) {
  return { frame, hash: stateHash(frame.world), busy: hasWork(frame.world) }
}

self.onmessage = ({ data }: MessageEvent) => {
  const parsed = request.safeParse(data)
  if (!parsed.success) { self.postMessage({ error: 'Invalid worker request' }); return }
  const r = parsed.data
  const meta = { id: r.id, epoch: r.epoch, session: r.session, kind: r.kind }
  try {
    let warning = ''
    if (r.kind === 'init') {
      if (epoch) throw new Error('Worker already initialized')
      epoch = r.epoch; session = r.session; mission = r.mission
      f = startFrame(mission)
      if (r.snapshot != null) {
        const saved = journal.safeParse(r.snapshot)
        if (saved.success && JSON.stringify(saved.data).length <= JOURNAL_BUDGET) {
          try { f = replay(saved.data, mission); j = saved.data } catch { warning = 'The saved timeline for this mission cannot be replayed by this version. Use Reset world to replace it.' }
        } else warning = 'The saved timeline for this mission uses an incompatible format. Use Reset world to start a new record.'
      }
    } else {
      if (r.epoch !== epoch || r.session !== session || r.id <= last || !f) throw new Error('Stale worker request')
      if (r.kind === 'whatif') {
        last = r.id
        self.postMessage({ ...meta, whatif: whatIf(f, r.ops, r.ticks) })
        return
      }
      if (r.kind === 'reset') { j = blank(); f = startFrame(mission) }
      if (r.kind === 'seek') {
        if (r.cursor > j.ops.length) throw new Error('Outside the retained timeline')
        j = { ...j, cursor: r.cursor }
        f = replay(j, mission)
      }
      if (r.kind === 'act') {
        if (j.cursor >= MAX_OPS) throw new Error('Timeline full. Rewind or reset to continue.')
        const next: Journal = { ...j, ops: [...j.ops.slice(0, j.cursor), r.op], cursor: j.cursor + 1 }
        if (JSON.stringify(next).length > JOURNAL_BUDGET) throw new Error('Mission storage budget reached. Rewind or reset to continue.')
        f = apply(f, r.op)
        j = next
      }
    }
    last = r.id
    self.postMessage({ ...meta, ...project(f!), journal: j, warning })
  } catch (e) {
    self.postMessage({ ...meta, error: e instanceof Error ? e.message : 'Worker error' })
  }
}
