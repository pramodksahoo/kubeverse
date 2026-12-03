import { describe, expect, it, vi } from 'vitest'
import { readSavedTheme, setTheme, THEME_KEY } from '../../src/theme'

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } }
const root = () => { const attrs = new Map<string, string>(); const classes = new Set<string>()
  return { attrs, classes, setAttribute: (k: string, v: string) => void attrs.set(k, v), getAttribute: (k: string) => attrs.get(k) ?? null,
    classList: { add: (c: string) => void classes.add(c), remove: (c: string) => void classes.delete(c) } } }

describe('theme', () => {
  it('has no saved choice by default so the system preference applies', () => {
    expect(readSavedTheme(memory())).toBeNull()
    expect(readSavedTheme(null)).toBeNull()
  })

  it('ignores unknown saved values', () => {
    const store = memory(); store.setItem(THEME_KEY, 'sepia')
    expect(readSavedTheme(store)).toBeNull()
  })

  it('applies and saves an explicit choice, with a short transition class', () => {
    vi.useFakeTimers()
    const store = memory(), el = root()
    expect(setTheme('light', el as unknown as HTMLElement, store)).toBe(true)
    expect(el.attrs.get('data-theme')).toBe('light')
    expect(el.classes.has('theming')).toBe(true)
    expect(readSavedTheme(store)).toBe('light')
    vi.advanceTimersByTime(500)
    expect(el.classes.has('theming')).toBe(false)
    vi.useRealTimers()
  })

  it('still applies the theme when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
    const el = root()
    expect(readSavedTheme(blocked)).toBeNull()
    expect(setTheme('dark', el as unknown as HTMLElement, blocked)).toBe(false)
    expect(el.attrs.get('data-theme')).toBe('dark')
  })
})
