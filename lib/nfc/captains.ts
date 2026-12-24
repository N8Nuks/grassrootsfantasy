import type { Squad } from './squad'
import { dayName } from './window'

/* Captain for the Day (Nate, 24 Dec 2026). Each day has a Captain and a Vice
   Captain, chosen any time up to that day's first pitch, Sunday included. In the
   tournament a player can be Captain once and Vice Captain once, never both on
   the same day. */
export const CAPTAIN = 2
export const VICE = 1.5

export type Pick = { c?: string; v?: string }
export type Picks = Partial<Record<number, Pick>>
export const DAYS = [1, 2, 3, 4] as const
const TITLE = { c: 'Captain', v: 'Vice Captain' }

/* An armband only counts on a player who is in the team that day */
export const inTeam = (pick: Pick | undefined, squad: Squad | null | undefined): Pick => {
  const ids = new Set(Object.values(squad ?? {}))
  return { ...(pick?.c && ids.has(pick.c) ? { c: pick.c } : {}), ...(pick?.v && ids.has(pick.v) ? { v: pick.v } : {}) }
}

export const multiplier = (id: string, pick: Pick) => (pick.c === id ? CAPTAIN : pick.v === id ? VICE : 1)

/* Who still has an armband to use, from this day on, and which: "Friday's Captain".
   They can't leave the team until it is taken off, so nobody loses a Captain to a
   transfer without knowing (Nate, 25 Dec 2026). Days already played don't hold anyone. */
export function armbandsAhead(picks: Picks, squad: Squad | null | undefined, from: number): Record<string, string> {
  const held: Record<string, string[]> = {}
  for (const day of DAYS) if (day >= from) for (const band of ['c', 'v'] as const) {
    const id = inTeam(picks[day], squad)[band]
    if (id) (held[id] ??= []).push(`${dayName(day)}'s ${TITLE[band]}`)
  }
  return Object.fromEntries(Object.entries(held).map(([id, all]) => [id, all.join(' and ')]))
}
export const armbandFirst = (name: string, bands: string) => `${name} is ${bands}. Change that in Captain for the Day before you take them out.`

/* Why a player can't take this armband, or null if they can. picks must already
   be through inTeam. */
export function blocked(picks: Picks, day: number, band: 'c' | 'v', id: string): { day: number; band: string } | null {
  const other = band === 'c' ? 'v' : 'c'
  if (picks[day]?.[other] === id) return { day, band: TITLE[other] }
  const used = DAYS.find(d => d !== day && picks[d]?.[band] === id)
  return used ? { day: used, band: TITLE[band] } : null
}

/* The first pick that breaks the rules, as a sentence, or null */
export function pickProblem(picks: Picks, name: (id: string) => string): string | null {
  // Latest day first, so the message names the earlier day the player was used
  for (const day of [4, 3, 2, 1]) for (const band of ['c', 'v'] as const) {
    const id = picks[day]?.[band], why = id ? blocked(picks, day, band, id) : null
    if (id && why) return why.day === day
      ? `${name(id)} can't be Captain and Vice Captain on the same day.`
      : `${name(id)} is already ${dayName(why.day)}'s ${why.band}. A player can be ${why.band} once.`
  }
  return null
}
