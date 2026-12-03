import { useId } from 'react'
import { logoBody, type LogoVariant } from './svg.ts'
import { SMALL_MARK_PX } from './mark.ts'

interface Props {
  variant?: LogoVariant
  /** Rendered height in CSS pixels. */
  size?: number
  /** Accessible name. Omit when a parent link already names the logo. */
  title?: string
  /** Play the station sequence on mount and the packet on hover (ignored with reduced motion). */
  animated?: boolean
  className?: string
}

/** Inline KubeVerse logo that takes its colours from the active theme tokens. */
export default function Logo({ variant = 'mark', size = 32, title, animated = false, className = '' }: Props) {
  const id = 'kv' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const small = (variant === 'mark' || variant === 'mono') && size < SMALL_MARK_PX
  const { viewBox, width, height, body } = logoBody(variant, { id, small })
  return <svg className={`kv-logo${animated ? ' kv-animated' : ''} ${className}`.trim()} viewBox={viewBox}
    width={Math.round(size * width / height)} height={size} role={title ? 'img' : undefined} aria-label={title}
    aria-hidden={title ? undefined : true} focusable="false" dangerouslySetInnerHTML={{ __html: body }} />
}
