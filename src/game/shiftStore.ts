/** Tab-lifetime persistence for the Play shift. Same rules as the mission session: sessionStorage only, honest when it fails. */
import { create } from 'zustand'
import { freshShift, type Shift } from './shift'

export const SHIFT_KEY = 'kubeverse:v2:shift'

function valid(v: unknown): v is Shift {
  if (!v || typeof v !== 'object') return false
  const s = v as Partial<Shift>
  return !!s.nodes?.w1 && !!s.nodes?.w2 && Array.isArray(s.pods) && Array.isArray(s.traces) && typeof s.q === 'number' && typeof s.hearts === 'number' && !!s.f && typeof s.say === 'string'
}

export function readShift(): Shift | null {
  try {
    const raw = sessionStorage.getItem(SHIFT_KEY)
    if (!raw) return null
    const v: unknown = JSON.parse(raw)
    return valid(v) ? v : null
  } catch { return null }
}

interface ShiftStore { shift: Shift; saved: boolean; set(s: Shift): void; reset(): void }
export const useShift = create<ShiftStore>((setState) => {
  const save = (s: Shift) => { try { sessionStorage.setItem(SHIFT_KEY, JSON.stringify(s)); return true } catch { return false } }
  return {
    shift: readShift() ?? freshShift(),
    saved: true,
    set(s) { setState({ shift: s, saved: save(s) }) },
    reset() { const s = freshShift(); setState({ shift: s, saved: save(s) }) },
  }
})
