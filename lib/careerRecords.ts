import type { SupabaseClient } from '@supabase/supabase-js'
import { CAREER_BASE } from '@/lib/careerBase'
import { CAREER_RECORDS, type RecordSet } from '@/lib/nfsRecords'
import { ipToOuts, outsToIp, type StatLine } from '@/lib/scoring'

/* Career records = the lifetime file to the end of 2025/26, plus every stat
   loaded this season. Worked out each time the page loads, so a round's upload
   (or a correction to one) moves the book with no extra step.

   Batting average and ERA stay as published: they are rates with a qualifying
   line, not totals. Batters faced stays too, as the round files don't carry it. */

const COLS = ['games', 'runs', 'hits', 'doubles', 'triples', 'hr', 'rbi', 'walks', 'sb', 'wins', 'outs', 'k'] as const
type Col = typeof COLS[number]
type Totals = Record<Col, number>
export type SeasonStatRow = { player_id: string; raw: StatLine }
export type SeasonPlayer = { id: string; full_name: string; is_under18: boolean | null; has_consent: boolean | null }

const FIXED = new Set(['ba', 'era', 'bf'])
const FIXED_NOTE = 'To the end of 2025/26'

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const n = (x: unknown) => Number(x) || 0

export function careerRecordSets(grade: 'mens' | 'womens', players: SeasonPlayer[], stats: SeasonStatRow[]): RecordSet[] {
  const totals = new Map<string, { name: string; base: Totals; now: Totals }>()
  for (const [name, row] of Object.entries(CAREER_BASE[grade])) {
    const base = Object.fromEntries(COLS.map((c, i) => [c, row[i]])) as Totals
    totals.set(norm(name), { name, base, now: { ...base } })
  }

  const playerById = new Map(players.map(p => [p.id, p]))
  for (const { player_id, raw } of stats) {
    const p = playerById.get(player_id)
    // An under-18 without consent never shows, so never enters the book
    if (!p || (p.is_under18 && !p.has_consent)) continue
    const key = norm(p.full_name)
    let t = totals.get(key)
    if (!t) {
      const zero = Object.fromEntries(COLS.map(c => [c, 0])) as Totals
      t = { name: p.full_name, base: zero, now: { ...zero } }
      totals.set(key, t)
    }
    const a = t.now
    a.games += raw.gp != null ? n(raw.gp) : 1   // same rule as the player cards
    a.runs += n(raw.runs)
    a.hits += n(raw.singles) + n(raw.doubles) + n(raw.triples) + n(raw.hr)
    a.doubles += n(raw.doubles)
    a.triples += n(raw.triples)
    a.hr += n(raw.hr)
    a.rbi += n(raw.rbi)
    a.walks += n(raw.bb)
    a.sb += n(raw.sb)
    a.wins += n(raw.win)
    a.outs += ipToOuts(raw.ip)
    a.k += n(raw.k_pit)
  }

  const all = [...totals.values()]
  return CAREER_RECORDS[grade].map(set => {
    if (FIXED.has(set.key)) {
      return { ...set, note: set.note ? `${set.note} · ${FIXED_NOTE.toLowerCase()}` : FIXED_NOTE }
    }
    const col = (set.key === 'ip' ? 'outs' : set.key) as Col
    // Level on the total: the higher mark before this season stays ahead, then
    // the order the book was published in
    const place = new Map(set.rows.map((row, i) => [norm(row.name), i]))
    const at = (name: string) => place.get(norm(name)) ?? 99
    const top = all.filter(t => t.now[col] > 0)
      .sort((x, y) => y.now[col] - x.now[col] || y.base[col] - x.base[col] || at(x.name) - at(y.name) || x.name.localeCompare(y.name))
      .slice(0, 5)
    return {
      ...set,
      rows: top.map(t => ({ name: t.name, value: col === 'outs' ? outsToIp(t.now.outs) : t.now[col] })),
    }
  })
}

export async function loadCareerRecords(admin: SupabaseClient, grade: 'mens' | 'womens'): Promise<RecordSet[]> {
  const { data: rounds } = await admin.from('rounds').select('id').eq('grade', grade)
  const roundIds = (rounds ?? []).map(r => r.id as string)
  const { data: players } = await admin.from('players')
    .select('id, full_name, is_under18, has_consent').eq('grade', grade)

  const stats: SeasonStatRow[] = []
  if (roundIds.length) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from('player_stats')
        .select('player_id, raw').in('round_id', roundIds)
        .order('round_id').order('player_id').range(from, from + 999)
      // Half a season would print wrong records: fall back to the published lists
      if (error) return CAREER_RECORDS[grade]
      stats.push(...((data ?? []) as SeasonStatRow[]))
      if (!data || data.length < 1000) break
    }
  }
  return careerRecordSets(grade, (players ?? []) as SeasonPlayer[], stats)
}
