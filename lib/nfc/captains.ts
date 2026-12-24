import type { Squad } from './squad'
import { dayName } from './window'

/* Captain for the Day (Nate, 24 Dec 2026). Each day has a Captain and a Vice
   Captain, chosen any time up to that day's first pitch, Sunday included. A
   player can wear an armband once in the tournament, as either one. */
export const CAPTAIN = 2
export const VICE = 1.5

export type Pick = { c?: string; v?: string }
export type Picks = Partial<Record<number, Pick>>
export const DAYS = [1, 2, 3, 4] as const
const BANDS = [['c', 'Captain'], ['v', 'Vice Captain']] as const

/* An armband only counts on a player who is in the team that day, so a transfer
   out takes the armband with it. */
export const inTeam = (pick: Pick | undefined, squad: Squad | null | undefined): Pick => {
  const ids = new Set(Object.values(squad ?? {}))
  return { ...(pick?.c && ids.has(pick.c) ? { c: pick.c } : {}), ...(pick?.v && ids.has(pick.v) ? { v: pick.v } : {}) }
}

export const multiplier = (id: string, pick: Pick) => (pick.c === id ? CAPTAIN : pick.v === id ? VICE : 1)

/* Where each player's one armband has gone. picks must already be through inTeam. */
export function armbands(picks: Picks): Map<string, { day: number; band: string }> {
  const out = new Map<string, { day: number; band: string }>()
  for (const day of DAYS) for (const [k, band] of BANDS) {
    const id = picks[day]?.[k]
    if (id && !out.has(id)) out.set(id, { day, band })
  }
  return out
}

/* The first player given two armbands, as a sentence, or null */
export function twice(picks: Picks, name: (id: string) => string): string | null {
  const seen = armbands(picks)
  for (const day of DAYS) for (const [k, band] of BANDS) {
    const id = picks[day]?.[k], first = id ? seen.get(id) : undefined
    if (id && first && (first.day !== day || first.band !== band)) {
      return `${name(id)} is already ${dayName(first.day)}'s ${first.band}. A player can wear an armband once.`
    }
  }
  return null
}
