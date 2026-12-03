import { useSyncExternalStore } from 'react'

export const PROFILE_KEY = 'kv-profile-v1'

export const RANKS = [['Deckhand', 0], ['Operator', 200], ['Navigator', 500], ['Helmsman', 1000]] as const

export const BADGES = [
  { id: 'first', name: 'First packet', desc: 'Send your first request', icon: 'route' },
  { id: 'oracle', name: 'Oracle', desc: 'Call a request correctly', icon: 'target' },
  { id: 'tracer', name: 'Trace reader', desc: 'Open a station in the trace', icon: 'eye' },
  { id: 'step', name: 'Frame by frame', desc: 'Use Step each hop', icon: 'step' },
  { id: 'fire', name: 'Firefighter', desc: 'Drain a failing node', icon: 'shield' },
  { id: 'flawless', name: 'Flawless', desc: 'Finish a shift with a full error budget', icon: 'heart' },
  { id: 'rush', name: 'Rush hour', desc: 'Score 5 in Pager Rush', icon: 'zap' },
  { id: 'stars', name: 'Three stars', desc: 'Earn all three stars on a mission', icon: 'trophy' },
] as const
export type BadgeId = (typeof BADGES)[number]['id']
const badgeIds = new Set<string>(BADGES.map(b => b.id))

export const DAILY = [
  { key: 'req', label: 'Send 5 requests', goal: 5 },
  { key: 'pred', label: 'Call 2 Pods correctly', goal: 2 },
  { key: 'flaw', label: 'Finish a shift on a full budget', goal: 1 },
] as const
export type DailyKey = (typeof DAILY)[number]['key']
export const DAILY_XP = 40

export interface Profile {
  v: 1
  xp: number
  /** Consecutive local days with at least one XP gain. */
  streak: { days: number; last: string | null }
  badges: BadgeId[]
  /** Best stars per mission id, 0 to 3. A key exists once the mission was finished. */
  stars: Record<string, number>
  daily: { day: string; req: number; pred: number; flaw: number; paid: boolean }
}

export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const yesterdayOf = (day: string) => { const [y, m, d] = day.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1)) }

export const blankProfile = (today: string): Profile => ({ v: 1, xp: 0, streak: { days: 0, last: null }, badges: [], stars: {}, daily: { day: today, req: 0, pred: 0, flaw: 0, paid: false } })

export function rankOf(xp: number) {
  let r = 0
  RANKS.forEach(([, min], i) => { if (xp >= min) r = i })
  return r
}
export function rankProgress(xp: number) {
  const r = rankOf(xp), lo = RANKS[r][1], next = RANKS[r + 1]
  return { rank: RANKS[r][0], index: r, next: next?.[0] ?? null, toNext: next ? next[1] - xp : 0, pct: next ? Math.min(100, Math.max(0, (xp - lo) / (next[1] - lo) * 100)) : 100 }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const nat = (v: unknown, max = 1e7) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Accepts any stored value and returns a valid profile, keeping whatever fields are still valid. */
export function migrate(raw: unknown, today: string): Profile {
  const p = blankProfile(today)
  if (!isObj(raw)) return p
  p.xp = nat(raw.xp)
  if (isObj(raw.streak) && isDay(raw.streak.last)) p.streak = { days: nat(raw.streak.days, 10000), last: raw.streak.last }
  const list = Array.isArray(raw.badges) ? raw.badges : []
  p.badges = [...new Set(list.filter((b): b is BadgeId => typeof b === 'string' && badgeIds.has(b)))]
  // The reference prototype kept mission stars in a `done` map.
  const stars = isObj(raw.stars) ? raw.stars : isObj(raw.done) ? raw.done : {}
  for (const [k, v] of Object.entries(stars)) if (/^[a-z][a-z0-9-]{0,39}$/.test(k) && typeof v === 'number') p.stars[k] = Math.min(3, nat(v))
  if (isObj(raw.daily) && raw.daily.day === today) p.daily = { day: today, req: nat(raw.daily.req, 99), pred: nat(raw.daily.pred, 99), flaw: nat(raw.daily.flaw, 99), paid: raw.daily.paid === true }
  return p
}

/** Rolls the daily quest over when the local day changes. */
export const roll = (p: Profile, today: string): Profile => (p.daily.day === today ? p : { ...p, daily: { day: today, req: 0, pred: 0, flaw: 0, paid: false } })

export function addXP(p: Profile, n: number, today: string): Profile {
  const next = { ...p, xp: Math.max(0, p.xp + n) }
  if (n > 0 && p.streak.last !== today) next.streak = { days: p.streak.last === yesterdayOf(today) ? p.streak.days + 1 : 1, last: today }
  return next
}
export const grant = (p: Profile, id: BadgeId): Profile => (p.badges.includes(id) ? p : { ...p, badges: [...p.badges, id] })

/** XP for finishing a mission: 50 the first time, plus 25 for each star above the previous best. */
export function missionXP(prev: number | undefined, stars: number) {
  return (prev === undefined ? 50 : 0) + Math.max(0, stars - (prev ?? 0)) * 25
}
export const recordStars = (p: Profile, id: string, stars: number): Profile => ({ ...p, stars: { ...p.stars, [id]: Math.max(p.stars[id] ?? 0, Math.min(3, Math.max(0, stars))) } })
export const bumpDaily = (p: Profile, key: DailyKey, by = 1): Profile => ({ ...p, daily: { ...p.daily, [key]: p.daily[key] + by } })
export const dailyDone = (p: Profile) => DAILY.every(d => p.daily[d.key] >= d.goal)

/** Mission stars from predict-first answers: none answered 1, some wrong 2, all right 3. A mission without predictions earns 3. */
export function starsFor(predictions: { answer: number; choice: number | undefined }[]) {
  if (!predictions.length) return 3
  if (predictions.every(p => p.choice === undefined)) return 1
  return predictions.every(p => p.choice === p.answer) ? 3 : 2
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export interface ProfileStore {
  get(): Profile
  set(fn: (p: Profile) => Profile): void
  reset(): void
  subscribe(fn: () => void): () => void
  /** True when saving failed; progress then lives only in this page. */
  readonly volatile: boolean
}

export function createProfileStore(storage: Store | null, now: () => Date = () => new Date()): ProfileStore {
  const today = () => dayOf(now())
  let volatile = !storage
  let raw: unknown = null
  try {
    const s = storage?.getItem(PROFILE_KEY)
    if (s) raw = JSON.parse(s)
  } catch { /* unreadable: start fresh, keep what migrate can salvage */ }
  let profile = roll(migrate(raw, today()), today())
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach(l => l())
  return {
    get: () => profile,
    set(fn) {
      profile = fn(roll(profile, today()))
      try { storage?.setItem(PROFILE_KEY, JSON.stringify(profile)); volatile = !storage } catch { volatile = true }
      emit()
    },
    reset() {
      try { storage?.removeItem(PROFILE_KEY) } catch { /* nothing stored */ }
      profile = blankProfile(today()); emit()
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn) } },
    get volatile() { return volatile },
  }
}

function localStore(): Store | null {
  try { return window.localStorage } catch { return null }
}

export const profileStore = createProfileStore(typeof window === 'undefined' ? null : localStore())
export function useProfile() {
  return useSyncExternalStore(profileStore.subscribe, profileStore.get, profileStore.get)
}
