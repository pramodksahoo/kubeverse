/** Board geometry for the Play screen, ported from the reference layouts. Two layouts: land (wide) and port (narrow). */
import type { NodeId } from './trace'

type Pt = [number, number]
interface NodeLay { tile: { x: number; y: number; w: number; h: number }; entry: Pt; slots: Pt[]; mid: [number, number, number, number] }
export interface Layout { W: number; H: number; client: Pt; dns: Pt; svc: Pt; lab: 'below' | 'left'; ctrl: { x: number; y: number; w: number; h: number }; nodes: Record<NodeId, NodeLay> }
export type Mode = 'land' | 'port'

const slotsLand = (y: number): Pt[] => [[545, y], [625, y], [705, y], [785, y]]
const slotsPort = (x: number): Pt[] => [[x, 350], [x, 436], [x, 522], [x, 608]]

export const LAY: Record<Mode, Layout> = {
  land: {
    W: 900, H: 520, client: [74, 262], dns: [188, 262], svc: [304, 262], lab: 'below',
    ctrl: { x: 30, y: 28, w: 236, h: 112 },
    nodes: {
      w1: { tile: { x: 450, y: 24, w: 420, h: 222 }, entry: [450, 135], slots: slotsLand(135), mid: [386, 262, 386, 135] },
      w2: { tile: { x: 450, y: 274, w: 420, h: 222 }, entry: [450, 385], slots: slotsLand(385), mid: [386, 262, 386, 385] },
    },
  },
  port: {
    W: 420, H: 700, client: [210, 44], dns: [210, 114], svc: [210, 184], lab: 'left',
    ctrl: { x: 262, y: 10, w: 150, h: 104 },
    nodes: {
      w1: { tile: { x: 8, y: 240, w: 198, h: 450 }, entry: [158, 288], slots: slotsPort(158), mid: [210, 220, 158, 220] },
      w2: { tile: { x: 214, y: 240, w: 198, h: 450 }, entry: [364, 288], slots: slotsPort(364), mid: [210, 220, 364, 220] },
    },
  },
}

/** Polyline with rounded corners. */
export function rpath(pts: Pt[], r = 16) {
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1]
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1)
    if (!l1 || !l2) continue
    const rr = Math.min(r, l1 / 2, l2 / 2)
    d += ` L${x1 - (x1 - x0) / l1 * rr} ${y1 - (y1 - y0) / l1 * rr} Q${x1} ${y1} ${x1 + (x2 - x1) / l2 * rr} ${y1 + (y2 - y1) / l2 * rr}`
  }
  const e = pts[pts.length - 1]
  return d + ` L${e[0]} ${e[1]}`
}

export function route(L: Layout, n: NodeId, slot: number) {
  const N = L.nodes[n], m = N.mid
  return rpath([L.svc, [m[0], m[1]], [m[2], m[3]], N.entry, N.slots[slot]])
}
export const trunk = (L: Layout) => [rpath([L.client, L.dns]), rpath([L.dns, L.svc])]
export const nodeTop = (L: Layout, n: NodeId): Pt => { const t = L.nodes[n].tile; return [t.x + t.w / 2, t.y + 10] }
export const ctrlBottom = (L: Layout): Pt => [L.ctrl.x + L.ctrl.w / 2, L.ctrl.y + L.ctrl.h]
export const arc = (a: Pt, b: Pt, lift = -70) => `M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) + lift} ${b[0]} ${b[1]}`
