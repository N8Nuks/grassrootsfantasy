import { inTeam, multiplier, type Pick, type Picks } from './captains'
import { SLOTS } from './config'
import type { Squad } from './squad'

/* NFC scoring. Every player scores everything they do, whatever spot they are
   in (Nate, 24 Dec 2026). Pure functions: scores are worked out from the loaded
   games each time, never stored, so a corrected game corrects every total.

   Points are whole numbers of hundredths (1 point = 100) so quarter points and
   thirds of an inning add up the same way every time. */

export const STAT_COLS = ['ab', 'singles', 'doubles', 'triples', 'hr', 'rbi', 'runs', 'bb', 'hbp', 'sac', 'sb', 'cs', 'k_bat', 'ip', 'k_pit', 'win', 'er', 'bb_pit'] as const
export type StatLine = Partial<Record<(typeof STAT_COLS)[number], number>>
export type NfcGame = { id: string; day: number; game_no: number; team_a: string; team_b: string; lines: Record<string, StatLine> }

const EACH: StatLine = {
  singles: 100, doubles: 200, triples: 300, hr: 400, rbi: 100, runs: 100, bb: 100, hbp: 100, sac: 100, sb: 200, cs: -100, k_bat: -100,
  k_pit: 25, win: 200, er: -100, bb_pit: -50,
}

/* Innings come in scorebook thirds: 6.2 is six innings and two outs */
export const outsOf = (ip = 0) => Math.floor(ip + 1e-9) * 3 + Math.round((ip - Math.floor(ip + 1e-9)) * 10)

/* One player's points for one game. Never below zero. */
export function gamePoints(line: StatLine): number {
  let n = outsOf(line.ip) * 50 / 3
  for (const k of STAT_COLS) n += (line[k] ?? 0) * (EACH[k] ?? 0)
  return Math.max(0, Math.round(n))
}

export const showPoints = (hundredths: number) => String(Math.round(hundredths) / 100)

export type SlotScore = { slot: string; playerId: string; points: number; games: number; times: number }

/* A squad's score for one day: every point all 16 players score, in every game
   they play that day (Nate, 24 Dec 2026). A game a player misses adds nothing,
   and nobody covers for them. The Captain and Vice Captain for that day have
   their points multiplied; points in the result already include it. */
export function scoreDay(squad: Squad, games: NfcGame[], pick?: Pick): { total: number; slots: SlotScore[] } {
  const band = inTeam(pick, squad)
  const slots = SLOTS.filter(s => squad[s.slot]).map(s => {
    const id = squad[s.slot]
    const lines = games.flatMap(g => g.lines[id] ?? [])
    const times = multiplier(id, band)
    return { slot: s.slot, playerId: id, points: Math.round(lines.reduce((n, l) => n + gamePoints(l), 0) * times), games: lines.length, times }
  })
  return { total: slots.reduce((t, r) => t + r.points, 0), slots }
}

export type Lineup = { user_id: string; day: number; squad: Squad; stars: number }

/* The team that plays on a day: the last one confirmed for that day or earlier */
export const lineupFor = <T extends { day: number }>(lineups: T[], day: number): T | null =>
  lineups.filter(l => l.day <= day).sort((a, b) => b.day - a.day)[0] ?? null

export type Standing = { user_id: string; total: number; days: number[]; best: number; stars: number; rank: number }

type DayScores = { user_id: string; days: number[]; best: number }

/* Who has the All Time High Score: the best single day (Nate, 24 Dec 2026). Two
   teams level share it. Three or more go to countback: the most total points on
   the ladder the day before the score was made, then the day before that, until
   they are split. Level all the way back, they share. When the scores were made on
   different days, it starts from the day before the last of them. */
export function highScore(table: DayScores[]): { points: number; tied: number; holders: string[] } {
  const points = Math.max(0, ...table.map(r => r.best))
  if (!points) return { points, tied: 0, holders: [] }
  const tied = table.filter(r => r.best === points)
  let left = tied
  const after = (r: DayScores, days: number) => r.days.slice(0, days).reduce((a, b) => a + b, 0)
  for (let days = Math.max(...tied.map(r => r.days.indexOf(points))); days > 0 && left.length > 2; days--) {
    const top = Math.max(...left.map(r => after(r, days)))
    left = left.filter(r => after(r, days) === top)
  }
  return { points, tied: tied.length, holders: left.map(r => r.user_id) }
}

/* Overall ladder. A tie goes to the higher single day, then to fewer stars. */
export function standings(lineups: Lineup[], games: NfcGame[], captains: Map<string, Picks>): Standing[] {
  const byUser = new Map<string, Lineup[]>()
  for (const l of lineups) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), l])
  const rows = [...byUser].map(([user_id, own]) => {
    const days = [1, 2, 3, 4].map(d => {
      const l = lineupFor(own, d)
      return l ? scoreDay(l.squad, games.filter(g => g.day === d), captains.get(user_id)?.[d]).total : 0
    })
    return { user_id, days, total: days.reduce((a, b) => a + b, 0), best: Math.max(...days), stars: lineupFor(own, 4)!.stars, rank: 0 }
  })
  const order = (a: Standing, b: Standing) => b.total - a.total || b.best - a.best || a.stars - b.stars
  rows.sort(order)
  rows.forEach((r, i) => { r.rank = i && order(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1 })
  return rows
}
