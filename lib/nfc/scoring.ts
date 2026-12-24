import { SLOTS } from './config'
import { eligible, type NfcPlayer, type Squad } from './squad'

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

export type SlotScore = { slot: string; playerId: string; points: number; covers: { playerId: string; points: number }[] }

/* A squad's score for one day. Teams play two or three games a day, so cover is
   worked out game by game: when a starter's team plays its first game without
   them, the first bench player who fits the spot and played in their own team's
   first game that day comes in, and so on for the second and third. A bench
   player covers one spot at a time. */
export function scoreDay(squad: Squad, games: NfcGame[], byId: Map<string, NfcPlayer>): { total: number; slots: SlotScore[] } {
  const ofTeam = new Map<string, NfcGame[]>()
  for (const g of [...games].sort((a, b) => a.game_no - b.game_no)) {
    for (const t of [g.team_a, g.team_b]) ofTeam.set(t, [...(ofTeam.get(t) ?? []), g])
  }
  const gamesOf = (id: string) => ofTeam.get(byId.get(id)?.team ?? '') ?? []
  const bench = SLOTS.filter(s => !s.live).map(s => squad[s.slot]).filter(Boolean)
  const busy = new Set<string>()   // "game number|bench player"
  const slots: SlotScore[] = []
  for (const s of SLOTS.filter(x => x.live)) {
    const id = squad[s.slot]
    if (!id) continue
    const row: SlotScore = { slot: s.slot, playerId: id, points: 0, covers: [] }
    gamesOf(id).forEach((g, n) => {
      if (g.lines[id]) { row.points += gamePoints(g.lines[id]); return }
      const sub = bench.find(b => !busy.has(`${n}|${b}`) && eligible(s.slot, byId.get(b)?.positions ?? []) && gamesOf(b)[n]?.lines[b])
      if (!sub) return
      busy.add(`${n}|${sub}`)
      const points = gamePoints(gamesOf(sub)[n].lines[sub])
      row.points += points
      row.covers.push({ playerId: sub, points })
    })
    slots.push(row)
  }
  return { total: slots.reduce((t, r) => t + r.points, 0), slots }
}

export type Lineup = { user_id: string; day: number; squad: Squad; stars: number }

/* The team that plays on a day: the last one confirmed for that day or earlier */
export const lineupFor = <T extends { day: number }>(lineups: T[], day: number): T | null =>
  lineups.filter(l => l.day <= day).sort((a, b) => b.day - a.day)[0] ?? null

export type Standing = { user_id: string; total: number; days: number[]; best: number; stars: number; rank: number }

/* Overall ladder. A tie goes to the higher single day, then to fewer stars. */
export function standings(lineups: Lineup[], games: NfcGame[], byId: Map<string, NfcPlayer>): Standing[] {
  const byUser = new Map<string, Lineup[]>()
  for (const l of lineups) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), l])
  const rows = [...byUser].map(([user_id, own]) => {
    const days = [1, 2, 3, 4].map(d => {
      const l = lineupFor(own, d)
      return l ? scoreDay(l.squad, games.filter(g => g.day === d), byId).total : 0
    })
    return { user_id, days, total: days.reduce((a, b) => a + b, 0), best: Math.max(...days), stars: lineupFor(own, 4)!.stars, rank: 0 }
  })
  const order = (a: Standing, b: Standing) => b.total - a.total || b.best - a.best || a.stars - b.stars
  rows.sort(order)
  rows.forEach((r, i) => { r.rank = i && order(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1 })
  return rows
}
