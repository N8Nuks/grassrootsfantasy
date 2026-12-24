import type { Squad } from './squad'

/* When a squad can be changed, and by how much.
   Thursday: free choice until first pitch.
   After each day's last game (an admin presses "Games finished") the squad opens
   until first pitch next morning: swaps every night, plus one transfer on
   Thursday and Friday nights. New teams can enter on those two nights. */

export const DAY_NAMES = ['Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const dayName = (day: number) => DAY_NAMES[day - 1]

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
  return { day: next.day, open: !before || before.finished_at !== null, lockAt: next.lock_at, openedAt: before?.finished_at ?? null }
}

export const transfersAllowed = (day: number) => (day === 2 || day === 3 ? 1 : 0)
export const canEnter = (day: number) => day <= 3

/* base = the team in force before this change; null for a manager with no team */
export const newPlayers = (squad: Squad, base: Squad) => {
  const had = new Set(Object.values(base))
  return Object.values(squad).filter(id => !had.has(id))
}

export function changeProblem(squad: Squad, base: Squad | null, day: number): string | null {
  if (day === 1) return null
  if (!base) return canEnter(day) ? null : 'New teams closed after Friday night.'
  const n = newPlayers(squad, base).length
  const max = transfersAllowed(day)
  if (n <= max) return null
  return max ? `You can make one transfer tonight. You have changed ${n} players.` : 'No transfers tonight. You can only swap players already in your 16.'
}
