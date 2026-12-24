import type { Squad } from './squad'

/* When a squad can be changed, and by how much.
   Thursday: free choice until first pitch.
   Thursday and Friday nights: after the day's last game (the owner presses
   "Games finished") the squad opens until first pitch next morning for
   transfers: up to two on Thursday night, one on Friday night. New teams can enter on those two nights.
   After that squads are final. All 16 players score, so there is nothing to
   swap on Saturday night. */

export const DAY_NAMES = ['Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const dayName = (day: number) => DAY_NAMES[day - 1]

const LAST_CHANGE_DAY = 3   // changes made on Friday night play from Saturday

export type NfcDay = { day: number; lock_at: string; finished_at: string | null; confirmed_at: string | null }

export type Window = {
  day: number          // the day a change made now would play on; 5 = all over
  open: boolean
  lockAt: string | null
  openedAt: string | null
}

export function currentWindow(days: NfcDay[], now: number): Window {
  const sorted = [...days].sort((a, b) => a.day - b.day)
  const next = sorted.find(d => now < Date.parse(d.lock_at))
  if (!next) return { day: 5, open: false, lockAt: null, openedAt: null }
  const before = sorted.find(d => d.day === next.day - 1)
  return { day: next.day, open: next.day <= LAST_CHANGE_DAY && (!before || before.finished_at !== null), lockAt: next.lock_at, openedAt: before?.finished_at ?? null }
}

/* How many new players a team can bring in before each day: up to two on
   Thursday night, one on Friday night, none after (Nate, 24 Dec 2026) */
export const transfersAllowed = (day: number) => (day === 2 ? 2 : day === 3 ? 1 : 0)

export const shutReason = (day: number) =>
  day > 4 ? 'The tournament has finished.'
  : day > LAST_CHANGE_DAY ? 'Teams are locked. Transfers closed after Friday night.'
  : "Squads are locked. Changes open after today's last game."

/* base = the team in force before this change; null for a manager with no team */
export const newPlayers = (squad: Squad, base: Squad) => {
  const had = new Set(Object.values(base))
  return Object.values(squad).filter(id => !had.has(id))
}

export function changeProblem(squad: Squad, base: Squad | null, day: number): string | null {
  if (day === 1 || !base) return null
  const n = newPlayers(squad, base).length
  const max = transfersAllowed(day)
  return n <= max ? null : `You can make ${max === 1 ? 'one transfer' : `up to ${max} transfers`} tonight. You have changed ${n} players.`
}
