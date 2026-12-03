import { create } from 'zustand'

const KEY = 'kubeverse:prefs'
interface Prefs { reduced: boolean }
const system = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let saved: Partial<Prefs> = {}
try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') } catch { saved = {} }

export const usePrefs = create<Prefs>(() => ({ reduced: typeof saved.reduced === 'boolean' ? saved.reduced : system }))
usePrefs.subscribe(p => { try { sessionStorage.setItem(KEY, JSON.stringify(p)) } catch { /* preference stays in memory */ } })
export const setPrefs = (p: Partial<Prefs>) => usePrefs.setState(p)
