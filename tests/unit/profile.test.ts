import { describe, expect, it } from 'vitest'
import { addXP, BADGES, blankProfile, createProfileStore, dailyDone, grant, migrate, missionXP, PROFILE_KEY, rankProgress, recordStars, starsFor } from '../../src/game/profile'

const memory = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const at = (s: string) => () => new Date(s + 'T12:00:00')

describe('ranks and XP', () => {
  it('uses the four rank thresholds', () => {
    expect([0, 199, 200, 499, 500, 999, 1000, 5000].map(x => rankProgress(x).rank))
      .toEqual(['Deckhand', 'Deckhand', 'Operator', 'Operator', 'Navigator', 'Navigator', 'Helmsman', 'Helmsman'])
    expect(rankProgress(350)).toMatchObject({ next: 'Navigator', toNext: 150, pct: 50 })
    expect(rankProgress(1200)).toMatchObject({ next: null, pct: 100 })
  })

  it('never goes below zero XP and counts a streak of consecutive days', () => {
    let p = blankProfile('2026-03-01')
    p = addXP(p, -5, '2026-03-01')
    expect(p.xp).toBe(0)
    expect(p.streak.days).toBe(0)
    p = addXP(p, 10, '2026-03-01'); p = addXP(p, 10, '2026-03-01')
    expect(p.streak).toEqual({ days: 1, last: '2026-03-01' })
    p = addXP(p, 10, '2026-03-02')
    expect(p.streak.days).toBe(2)
    p = addXP(p, 10, '2026-03-05')
    expect(p.streak.days).toBe(1)
  })

  it('crosses month ends when counting the streak', () => {
    const p = addXP({ ...blankProfile('2026-03-01'), streak: { days: 4, last: '2026-02-28' } }, 5, '2026-03-01')
    expect(p.streak.days).toBe(5)
  })
})

describe('badges, stars and daily quest', () => {
  it('grants each of the eight badges once', () => {
    expect(BADGES).toHaveLength(8)
    let p = blankProfile('2026-03-01')
    p = grant(grant(p, 'oracle'), 'oracle')
    expect(p.badges).toEqual(['oracle'])
  })

  it('keeps the best stars and pays XP only for improvement', () => {
    let p = recordStars(blankProfile('2026-03-01'), 'scale-out', 2)
    p = recordStars(p, 'scale-out', 1)
    expect(p.stars['scale-out']).toBe(2)
    expect(missionXP(undefined, 2)).toBe(100)
    expect(missionXP(2, 3)).toBe(25)
    expect(missionXP(3, 1)).toBe(0)
  })

  it('scores stars from predictions', () => {
    expect(starsFor([])).toBe(3)
    expect(starsFor([{ answer: 1, choice: undefined }, { answer: 0, choice: undefined }])).toBe(1)
    expect(starsFor([{ answer: 1, choice: 1 }, { answer: 0, choice: 2 }])).toBe(2)
    expect(starsFor([{ answer: 1, choice: 1 }, { answer: 0, choice: undefined }])).toBe(2)
    expect(starsFor([{ answer: 1, choice: 1 }, { answer: 0, choice: 0 }])).toBe(3)
  })

  it('completes the daily quest only when every counter reaches its goal', () => {
    const p = blankProfile('2026-03-01')
    expect(dailyDone({ ...p, daily: { ...p.daily, req: 5, pred: 2, flaw: 0 } })).toBe(false)
    expect(dailyDone({ ...p, daily: { ...p.daily, req: 5, pred: 2, flaw: 1 } })).toBe(true)
  })
})

describe('migration', () => {
  it('returns a blank profile for missing or broken data', () => {
    expect(migrate(null, '2026-03-01')).toEqual(blankProfile('2026-03-01'))
    expect(migrate('nonsense', '2026-03-01')).toEqual(blankProfile('2026-03-01'))
    expect(migrate([1, 2], '2026-03-01').xp).toBe(0)
  })

  it('salvages valid fields and drops invalid ones', () => {
    const p = migrate({ xp: 320.7, badges: ['oracle', 'made-up', 'oracle', 4], stars: { 'scale-out': 9, 'Bad Id': 2, sandbox: 'x' }, streak: { days: 3, last: 'yesterday' } }, '2026-03-01')
    expect(p.xp).toBe(320)
    expect(p.badges).toEqual(['oracle'])
    expect(p.stars).toEqual({ 'scale-out': 3 })
    expect(p.streak).toEqual({ days: 0, last: null })
  })

  it('reads the prototype shape with a done map', () => {
    expect(migrate({ xp: 120, done: { 'living-cluster': 2 } }, '2026-03-01').stars).toEqual({ 'living-cluster': 2 })
  })

  it('resets daily counters from another day', () => {
    const p = migrate({ daily: { day: '2026-02-27', req: 5, pred: 2, flaw: 1, paid: true } }, '2026-03-01')
    expect(p.daily).toEqual({ day: '2026-03-01', req: 0, pred: 0, flaw: 0, paid: false })
  })
})

describe('profile store', () => {
  it('saves under kv-profile-v1 and reloads the same progress', () => {
    const s = memory()
    const a = createProfileStore(s, at('2026-03-01'))
    a.set(p => grant(addXP(p, 60, '2026-03-01'), 'first'))
    expect(JSON.parse(s.m.get(PROFILE_KEY)!)).toMatchObject({ v: 1, xp: 60, badges: ['first'] })
    const b = createProfileStore(s, at('2026-03-01'))
    expect(b.get()).toEqual(a.get())
  })

  it('keeps working in memory when storage throws', () => {
    const broken = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('quota') }, removeItem: () => { throw new Error('blocked') } }
    const store = createProfileStore(broken, at('2026-03-01'))
    store.set(p => addXP(p, 20, '2026-03-01'))
    expect(store.get().xp).toBe(20)
    expect(store.volatile).toBe(true)
    store.reset()
    expect(store.get().xp).toBe(0)
  })

  it('survives a corrupted saved value', () => {
    const s = memory(); s.m.set(PROFILE_KEY, '{not json')
    expect(createProfileStore(s, at('2026-03-01')).get().xp).toBe(0)
  })

  it('reset clears saved progress and notifies listeners', () => {
    const s = memory()
    const store = createProfileStore(s, at('2026-03-01'))
    let calls = 0
    store.subscribe(() => calls++)
    store.set(p => addXP(p, 30, '2026-03-01'))
    store.reset()
    expect(calls).toBe(2)
    expect(s.m.has(PROFILE_KEY)).toBe(false)
    expect(store.get().xp).toBe(0)
  })
})
