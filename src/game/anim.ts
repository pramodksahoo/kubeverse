/** Packet animations on the board's scratch layers. Each one is a visual of a modelled event and is skipped when aborted. */
import type { BoardLayers } from './Board'

const NS = 'http://www.w3.org/2000/svg'
export interface Anim { layers: () => BoardLayers | null; speed: () => number; signal: AbortSignal; reduced: () => boolean }

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element | null) {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, String(attrs[k]))
  parent?.appendChild(e)
  return e
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export function sleep(a: Anim, ms: number) {
  if (a.signal.aborted) return Promise.resolve()
  return new Promise<void>(res => {
    const t = setTimeout(done, ms / a.speed())
    function done() { clearTimeout(t); a.signal.removeEventListener('abort', done); res() }
    a.signal.addEventListener('abort', done)
  })
}

export function travel(a: Anim, d: string, ms: number, o: { color?: string; rev?: boolean; onP?: (e: number) => void } = {}) {
  const L = a.layers()
  if (a.signal.aborted || !L?.tmp || !L.pkts) { o.onP?.(1); return Promise.resolve() }
  if (a.reduced()) {
    const g = lightPath(a, d, ms, o.color)
    return sleep(a, Math.min(ms, 260)).then(() => { o.onP?.(1); g?.remove() })
  }
  const path = el('path', { d, fill: 'none' }, L.tmp), len = path.getTotalLength()
  const grp = el('g', { class: 'pkt-glow', style: `color:${o.color ?? 'var(--pk-req)'}` }, L.pkts)
  const trail = [0, 1, 2, 3, 4].map(i => el('circle', { r: 8 - i * 1.2, fill: 'currentColor', opacity: 0.5 - i * 0.09 }, grp))
  const head = el('circle', { r: 9, fill: 'white', stroke: 'currentColor', 'stroke-width': 4 }, grp)
  const dur = ms / a.speed(), t0 = performance.now()
  const at = (u: number) => path.getPointAtLength(o.rev ? len * (1 - clamp(u, 0, 1)) : len * clamp(u, 0, 1))
  return new Promise<void>(res => {
    let raf = 0
    const end = () => { cancelAnimationFrame(raf); grp.remove(); path.remove(); a.signal.removeEventListener('abort', end); o.onP?.(1); res() }
    a.signal.addEventListener('abort', end)
    const f = (now: number) => {
      const u = clamp((now - t0) / dur, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, q = at(e)
      head.setAttribute('cx', String(q.x)); head.setAttribute('cy', String(q.y))
      trail.forEach((c, i) => { const z = at(e - (i + 1) * 0.03); c.setAttribute('cx', String(z.x)); c.setAttribute('cy', String(z.y)) })
      o.onP?.(e)
      if (u < 1) raf = requestAnimationFrame(f)
      else end()
    }
    raf = requestAnimationFrame(f)
  })
}

export function lightPath(a: Anim, d: string, ms: number, color = 'var(--pk-req)') {
  const L = a.layers()
  if (a.signal.aborted || !L?.tmp) return null
  const p = el('path', { class: 'b-glow', d, stroke: color }, L.tmp)
  p.style.opacity = '.55'
  p.style.transition = 'opacity .4s'
  setTimeout(() => { p.style.opacity = '0'; setTimeout(() => p.remove(), 450) }, ms / a.speed())
  return p
}

export function burst(a: Anim, [x, y]: [number, number], color: string, n = 10) {
  const L = a.layers()
  if (a.reduced() || a.signal.aborted || !L?.fx) return
  for (let i = 0; i < n; i++) {
    const c = el('circle', { cx: x, cy: y, r: 3 + Math.random() * 3, fill: color }, L.fx)
    const ang = Math.PI * 2 * i / n + Math.random() * 0.4, r = 26 + Math.random() * 30
    c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * r}px,${Math.sin(ang) * r}px)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => c.remove()
  }
}

export function ring(a: Anim, [x, y]: [number, number]) {
  const L = a.layers()
  if (a.signal.aborted || !L?.fx) return null
  return el('circle', { class: 'ring-t', cx: x, cy: y, r: 28 }, L.fx)
}

export function popX(a: Anim, [x, y]: [number, number]) {
  const L = a.layers()
  if (a.signal.aborted || !L?.fx) return
  const t = el('text', { class: 'pop-x', x, y: y - 34 }, L.fx)
  t.textContent = '✕'
  setTimeout(() => t.remove(), 1500)
}

/** Restart a CSS animation class on an element inside the board. */
export function retrigger(a: Anim, selector: string, cls: string, ms = 600) {
  const e = a.layers()?.svg?.querySelector(selector)
  if (!e || a.signal.aborted) return
  e.classList.remove(cls)
  void (e as SVGGraphicsElement).getBBox?.()
  e.classList.add(cls)
  setTimeout(() => e.classList.remove(cls), ms)
}
