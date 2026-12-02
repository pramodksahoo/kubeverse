import { create } from 'zustand'

const KEY = 'kubeverse:prefs'
interface Prefs { reduced: boolean; light: boolean }
const system = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let saved: Partial<Prefs> = {}
try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') } catch { saved = {} }

export const usePrefs = create<Prefs>(() => ({ reduced: typeof saved.reduced === 'boolean' ? saved.reduced : system, light: saved.light === true }))
usePrefs.subscribe(p => { try { sessionStorage.setItem(KEY, JSON.stringify(p)) } catch { /* preference stays in memory */ } })
export const setPrefs = (p: Partial<Prefs>) => usePrefs.setState(p)
