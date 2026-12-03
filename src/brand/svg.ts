import { K_PATH, LOCKUP, MARK, PACKET_PATH, SMALL_STROKE, STATIONS } from './mark.ts'
import { WORDMARK } from './wordmark.ts'

export type LogoVariant = 'mark' | 'lockup' | 'stacked' | 'mono'

export interface LogoBody { viewBox: string; width: number; height: number; body: string }

/** Station and ink colours come from the theme tokens, so the inline logo follows light and dark. */
function markBody(id: string, mono: boolean, small: boolean, x = 0): string {
  const ink = mono ? 'currentColor' : 'var(--ink)'
  const at = x ? ` transform="translate(${x} 0)"` : ''
  if (small) {
    const j = MARK.junction
    return `<g${at}><path d="${K_PATH}" fill="none" stroke="${ink}" stroke-width="${SMALL_STROKE}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="${j.x}" cy="${j.y}" r="4.6" fill="${mono ? 'currentColor' : 'var(--junc)'}"/></g>`
  }
  const holes = STATIONS.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${MARK.ring.r}" fill="black"/>`).join('')
  const rings = STATIONS.map(s =>
    `<circle class="kv-st kv-st-${s.id}${s.terminal ? ' kv-term' : ''}" cx="${s.x}" cy="${s.y}" r="${MARK.ring.r}" ` +
    `fill="${mono ? 'none' : 'var(--panel)'}" stroke="${mono ? 'currentColor' : `var(--${s.id})`}" stroke-width="${MARK.ring.stroke}"/>`).join('')
  return `<g${at}><defs><mask id="${id}-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">` +
    `<rect width="48" height="48" fill="white"/>${holes}</mask></defs>` +
    `<path d="${K_PATH}" mask="url(#${id}-cut)" fill="none" stroke="${ink}" stroke-width="${MARK.stroke}" stroke-linecap="round" stroke-linejoin="round"/>` +
    rings +
    (mono ? '' : `<circle class="kv-packet" r="2.4" fill="var(--gold)" style="offset-path:path('${PACKET_PATH}')"/>`) +
    '</g>'
}

function word(x: number, y: number, scale: number, mono: boolean): string {
  return `<path d="${WORDMARK.d}" transform="translate(${r(x)} ${r(y)}) scale(${r(scale, 5)})" fill="${mono ? 'currentColor' : 'var(--ink)'}"/>`
}

const r = (n: number, p = 2) => Number(n.toFixed(p))

/** Builds the SVG contents for a logo variant. `id` must be unique in the document (used for the mask). */
export function logoBody(variant: LogoVariant, { id = 'kv', small = false }: { id?: string; small?: boolean } = {}): LogoBody {
  if (variant === 'lockup') {
    const l = LOCKUP.horizontal
    return { viewBox: `0 0 ${r(l.width)} 48`, width: r(l.width), height: 48, body: markBody(id, false, false) + word(l.word.x, l.word.y, l.word.scale, false) }
  }
  if (variant === 'stacked') {
    const l = LOCKUP.stacked
    return { viewBox: `0 0 ${r(l.width)} ${l.height}`, width: r(l.width), height: l.height, body: markBody(id, false, false, l.mark.x) + word(l.word.x, l.word.y, l.word.scale, false) }
  }
  // The small mark has no rings, so a tighter crop lets the K fill more of a 16 px favicon.
  return { viewBox: small ? '4 4 40 40' : '0 0 48 48', width: 48, height: 48, body: markBody(id, variant === 'mono', small) }
}
