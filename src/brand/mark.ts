import { WORDMARK } from './wordmark.ts'

/** The K metro mark on a 48 x 48 grid: a stem, two arms from a junction, and four stations. */
export const MARK = {
  stem: { x: 14, top: 8, bottom: 40 },
  junction: { x: 14, y: 24 },
  upper: { x: 34, y: 8 },
  lower: { x: 34, y: 40 },
  stroke: 5,
  ring: { r: 3.8, stroke: 2.6 },
} as const

export const K_PATH = `M${MARK.stem.x} ${MARK.stem.top}V${MARK.stem.bottom}M${MARK.junction.x} ${MARK.junction.y}L${MARK.upper.x} ${MARK.upper.y}M${MARK.junction.x} ${MARK.junction.y}L${MARK.lower.x} ${MARK.lower.y}`
/** The route a hover packet takes: Helm station, down the stem to the junction, out along the upper arm. */
export const PACKET_PATH = `M${MARK.stem.x} ${MARK.stem.top}L${MARK.junction.x} ${MARK.junction.y}L${MARK.upper.x} ${MARK.upper.y}`

export type StationId = 'helm' | 'junc' | 'k8s' | 'argo'
export const STATIONS: { id: StationId; x: number; y: number; terminal: boolean }[] = [
  { id: 'helm', x: MARK.stem.x, y: MARK.stem.top, terminal: true },
  { id: 'junc', x: MARK.junction.x, y: MARK.junction.y, terminal: false },
  { id: 'k8s', x: MARK.upper.x, y: MARK.upper.y, terminal: true },
  { id: 'argo', x: MARK.lower.x, y: MARK.lower.y, terminal: true },
]

/** Below this rendered size the rings blur, so the mark drops them and keeps the junction accent only. */
export const SMALL_MARK_PX = 20
export const SMALL_STROKE = 6.5

/** Lockup layouts in mark units (the mark is 48 tall). Wordmark cap height is 40% of the mark. */
const capH = 19.2
const wordScale = capH / WORDMARK.height
export const LOCKUP = {
  horizontal: { width: 48 + 11 + WORDMARK.width * wordScale, height: 48, word: { x: 59, y: (48 - capH) / 2, scale: wordScale } },
  stacked: (() => {
    const s = 13 / WORDMARK.height, w = WORDMARK.width * s
    return { width: Math.max(w, 48), height: 48 + 9 + 13, mark: { x: (Math.max(w, 48) - 48) / 2 }, word: { x: 0, y: 57, scale: s } }
  })(),
}
