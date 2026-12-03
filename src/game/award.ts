/** Applies profile changes and shows the matching feedback. Every call corresponds to a real game event. */
import { addXP, BADGES, bumpDaily, DAILY, DAILY_XP, dailyDone, dayOf, grant, missionXP, profileStore, rankOf, RANKS, recordStars, type BadgeId, type DailyKey } from './profile'
import { confetti, floatText, sfx, toast } from './feedback'

const today = () => dayOf(new Date())

export function gainXP(n: number, at?: Element | null) {
  if (!n) return
  const before = rankOf(profileStore.get().xp)
  profileStore.set(p => addXP(p, n, today()))
  floatText((n > 0 ? '+' : '') + n + ' XP', at)
  const after = rankOf(profileStore.get().xp)
  if (after > before) { sfx('win'); toast('Rank up: ' + RANKS[after][0]); confetti(40) }
}

export function giveBadge(id: BadgeId) {
  if (profileStore.get().badges.includes(id)) return false
  profileStore.set(p => grant(p, id))
  toast('Badge unlocked: ' + BADGES.find(b => b.id === id)!.name)
  sfx('ok')
  return true
}

export function bumpQuest(key: DailyKey) {
  const goal = DAILY.find(d => d.key === key)!.goal
  if (profileStore.get().daily[key] >= goal) return
  profileStore.set(p => bumpDaily(p, key))
  const p = profileStore.get()
  if (dailyDone(p) && !p.daily.paid) {
    profileStore.set(q => ({ ...q, daily: { ...q.daily, paid: true } }))
    toast(`Daily quest complete! +${DAILY_XP} XP`)
    gainXP(DAILY_XP)
  }
}

/** Records a finished mission and pays XP only for first completion and improved stars. */
export function finishMission(id: string, stars: number) {
  const prev = profileStore.get().stars[id]
  const xp = missionXP(prev, stars)
  profileStore.set(p => recordStars(p, id, stars))
  gainXP(xp)
  if (stars === 3) giveBadge('stars')
  return xp
}
