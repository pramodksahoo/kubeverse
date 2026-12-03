import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
export const THEME_KEY = 'kv-theme'

type Store = Pick<Storage, 'getItem' | 'setItem'>

function storage(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function readSavedTheme(store: Store | null = storage()): Theme | null {
  try {
    const value = store?.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch { return null }
}

export function systemTheme(): Theme {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** The theme currently in effect: an explicit data-theme attribute wins, otherwise the system preference. */
export function effectiveTheme(root: HTMLElement = document.documentElement): Theme {
  const attr = root.getAttribute('data-theme')
  return attr === 'light' || attr === 'dark' ? attr : systemTheme()
}

const listeners = new Set<() => void>()

/** Applies and saves a theme. Returns false when the choice could not be persisted (it still applies for this page). */
export function setTheme(theme: Theme, root: HTMLElement = document.documentElement, store: Store | null = storage()): boolean {
  root.classList.add('theming')
  root.setAttribute('data-theme', theme)
  setTimeout(() => root.classList.remove('theming'), 500)
  listeners.forEach(l => l())
  try { store?.setItem(THEME_KEY, theme); return store !== null } catch { return false }
}

export function toggleTheme(): Theme {
  const next: Theme = effectiveTheme() === 'light' ? 'dark' : 'light'
  setTheme(next)
  return next
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null
  media?.addEventListener('change', listener)
  return () => { listeners.delete(listener); media?.removeEventListener('change', listener) }
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => effectiveTheme(), () => 'dark')
}
