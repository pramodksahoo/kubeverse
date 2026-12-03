import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface Rect { x: number; y: number; w: number; h: number }
export type Layout = Map<string, Rect>

export interface RendererProps {
  selected: string
  onSelect: (id: string) => void
  xray: boolean
  trace: boolean
  focus: string
  reduced: boolean
}

export const center = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2]

/** 2.5D block: front face, side face and top face derived from one rectangle so geometry stays tied to the layout. */
export function Block({ r, depth = 10, top, front, side, dashed }: { r: Rect; depth?: number; top: string; front: string; side: string; dashed?: boolean }) {
  const d = depth
  return <g>
    <polygon points={`${r.x},${r.y + r.h} ${r.x + r.w},${r.y + r.h} ${r.x + r.w + d},${r.y + r.h - d * .6} ${r.x + d},${r.y + r.h - d * .6}`} fill={front} opacity={.9} />
    <polygon points={`${r.x + r.w},${r.y} ${r.x + r.w + d},${r.y - d * .6} ${r.x + r.w + d},${r.y + r.h - d * .6} ${r.x + r.w},${r.y + r.h}`} fill={side} />
    <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={4} fill={top} stroke={dashed ? 'var(--warn)' : 'none'} strokeDasharray={dashed ? '5 4' : undefined} strokeWidth={dashed ? 2 : 0} />
  </g>
}

/** Accessible, focusable hit target. Every selectable visual is a real entity id in the model. */
export function Hit({ id, label, selected, onSelect, children, focused }: { id: string; label: string; selected: string; onSelect: (id: string) => void; children: ReactNode; focused?: boolean }) {
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id) } }
  return <g role="button" tabIndex={0} aria-label={label} aria-pressed={selected === id} data-entity={id} className={'hit' + (selected === id ? ' selected' : '') + (focused ? ' focused' : '')} onClick={() => onSelect(id)} onKeyDown={key}><g aria-hidden="true">{children}</g></g>
}

export function Label({ x, y, children, size = 12, anchor = 'start', weight = 500, fill = 'var(--map-ink)', mono }: { x: number; y: number; children: ReactNode; size?: number; anchor?: 'start' | 'middle' | 'end'; weight?: number; fill?: string; mono?: boolean }) {
  return <text x={x} y={y} fontSize={size} textAnchor={anchor} fontWeight={weight} fill={fill} fontFamily={mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : undefined}>{children}{' '}</text>
}

/** Camera: zooms the viewBox to the focused entity (event-linked focus). Jumps instead of animating under reduced motion. */
export function Viewport({ width, height, layout, focus, reduced, title, children }: { width: number; height: number; layout: Layout; focus: string; reduced: boolean; title: string; children: ReactNode }) {
  const target = (() => {
    const r = focus ? layout.get(focus) : undefined
    if (!r) return [0, 0, width, height]
    const w = Math.min(width, Math.max(r.w * 2.6, width * .5)), h = w * height / width
    const x = Math.max(0, Math.min(width - w, r.x + r.w / 2 - w / 2)), y = Math.max(0, Math.min(height - h, r.y + r.h / 2 - h / 2))
    return [x, y, w, h]
  })()
  const [box, setBox] = useState(target)
  const current = useRef(box)
  const key = target.join(',')
  useEffect(() => {
    const goal = key.split(',').map(Number)
    if (reduced) { current.current = goal; setBox(goal); return }
    const from = current.current, start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 450), e = 1 - (1 - k) ** 3
      const next = from.map((v, i) => v + (goal[i] - v) * e)
      current.current = next; setBox(next)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, reduced])
  return <svg className="world-svg" viewBox={box.join(' ')} preserveAspectRatio="xMidYMid meet" role="group" aria-label={title}>{children}</svg>
}
