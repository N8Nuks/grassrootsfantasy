import type { SupabaseClient } from '@supabase/supabase-js'
import { slotPoints, applyBench, armbandMultiplier, resolveSubs, type StatLine, type PointValues, type SlotAssignment } from '@/lib/scoring'

/* Matchup Insights — on /matchups from lock, and kept after scoring so the
   projection can be checked against the real result.

   The projection runs the same engine as the real scoring (slot rules, bench
   multiplier, armbands, the substitution cascade) but feeds it each player's
   season average for the slot they're in, instead of a real stat line. A player
   whose club has named its lineup for the round and left them out is treated as
   not playing, so the cascade subs them out exactly as it will on the day. */

export type PreviewForm = { round: number; score: number; result: 'W' | 'L' | 'D' | null }
export type PreviewSide = {
  id: string
  rank: number | null          // H2H ladder place
  record: string | null        // W–L or W–D–L
  projected: number
  last3: number | null
  seasonAvg: number | null
  best: number | null
  form: PreviewForm[]          // oldest first, last three
  startersPlaying: number
  startersTotal: number
  groups: Record<string, number>
}
export type MatchupPreviewData = {
  me: PreviewSide
  them: PreviewSide
  chance: number               // my win chance, 0–100
  lineupsNamed: boolean        // any club has named its team for this round
  edges: { label: string; detail: string }[]
}

const GROUP_OF: Record<string, string> = {
  P: 'pitching', PB: 'pitching',
  C: 'infield', B1: 'infield', B2: 'infield', B3: 'infield', SS: 'infield',
  LF: 'outfield', CF: 'outfield', RF: 'outfield',
  DP: 'utility', DR: 'utility',
  BENCH: 'bench',
}
const GROUP_LABEL: Record<string, string> = {
  pitching: 'pitching', infield: 'infield', outfield: 'outfield', utility: 'DP and DR', bench: 'bench',
}
const SCORING_SLOTS = ['P', 'C', 'B1', 'B2', 'B3', 'SS', 'LF', 'CF', 'RF', 'DP', 'PB', 'DR']

const n = (x: unknown) => Number(x) || 0
const hasPlayed = (line: StatLine) =>
  n(line.ab) + n(line.bb) + n(line.hbp) + n(line.sac) > 0
  || n(line.ip) + n(line.k_pit) + n(line.win) + n(line.er) > 0
  || n(line.runs) + n(line.sb) + n(line.cs) > 0

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const r1 = (x: number) => Math.round(x * 10) / 10

// Normal CDF (Abramowitz–Stegun) — turns a projected margin into a win chance
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp(-z * z / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

type SlotRow = {
  slot: string
  card_id: string
  cards: { player_id: string; players: { positions: string[] | null; club_id: string | null } | null } | null
}
type LineupRec = {
  owner_id: string
  captain_card_id: string | null
  vice_captain_card_id: string | null
  rounds: { round_number: number }
  lineup_slots: SlotRow[]
}

export async function buildMatchupPreview(
  supabase: SupabaseClient,
  grade: string,
  round: { id: string; round_number: number },
  meId: string,
  themId: string,
  doubled: Set<string>,
): Promise<MatchupPreviewData | null> {
  const owners = [meId, themId]

  const [{ data: roundRows }, { data: config }, { data: lineups }, { data: scoreRows }, { data: teams }, { data: named }] = await Promise.all([
    supabase.from('rounds').select('id, round_number').eq('grade', grade),
    supabase.from('scoring_config').select('values').eq('grade', grade).single(),
    supabase.from('lineups')
      .select('owner_id, captain_card_id, vice_captain_card_id, rounds!inner(round_number), lineup_slots(slot, card_id, cards(player_id, players(positions, club_id)))')
      .eq('grade', grade).in('owner_id', owners),
    supabase.from('user_scores').select('owner_id, round_id, points').eq('grade', grade).in('owner_id', owners),
    supabase.from('public_teams').select('id, is_house'),
    supabase.from('club_lineups').select('player_id, club_id').eq('grade', grade).eq('round_number', round.round_number),
  ])
  const v = (config?.values ?? null) as PointValues | null
  if (!v) return null

  const roundNo = new Map((roundRows ?? []).map(r => [r.id as string, Number(r.round_number)]))
  const house = new Set(((teams ?? []) as { id: string; is_house: boolean | null }[]).filter(t => t.is_house).map(t => t.id))

  // Every decided matchup in the grade, paged — the H2H ladder needs them all
  type M = { round_id: string; user_a: string; user_b: string; points_a: number | null; points_b: number | null; score_a: number | null; score_b: number | null }
  const decided: M[] = []
  for (let from = 0; from < 10000; from += 1000) {
    const { data } = await supabase.from('matchups')
      .select('round_id, user_a, user_b, points_a, points_b, score_a, score_b')
      .eq('grade', grade).not('points_a', 'is', null).range(from, from + 999)
    decided.push(...((data ?? []) as M[]))
    if (!data || data.length < 1000) break
  }
  type Rec = { w: number; d: number; l: number; pf: number }
  const recs = new Map<string, Rec>()
  const resultOf = new Map<string, 'W' | 'L' | 'D'>()   // `${owner}:${round_id}`
  const add = (id: string, pts: number, roundId: string, pf: number) => {
    const res = pts === 1 ? 'W' : pts === 0.5 ? 'D' : 'L'
    resultOf.set(`${id}:${roundId}`, res)
    if (house.has(id)) return
    const r = recs.get(id) ?? { w: 0, d: 0, l: 0, pf: 0 }
    if (res === 'W') r.w++; else if (res === 'D') r.d++; else r.l++
    r.pf += pf
    recs.set(id, r)
  }
  // Only rounds before this one, so the insights read the same after the
  // round is scored as they did at lock
  for (const m of decided) {
    if (!((roundNo.get(m.round_id) ?? Infinity) < round.round_number)) continue
    add(m.user_a, Number(m.points_a), m.round_id, Number(m.score_a ?? 0))
    add(m.user_b, Number(m.points_b), m.round_id, Number(m.score_b ?? 0))
  }
  // Same order as the H2H ladder: wins (a draw is half), then win rate, then points
  const key = (r: Rec) => {
    const g = r.w + r.d + r.l
    return [r.w + 0.5 * r.d, g ? (r.w + 0.5 * r.d) / g : 0]
  }
  const ranked = [...recs.entries()].sort((a, b) => {
    const [ka, ta] = key(a[1]), [kb, tb] = key(b[1])
    return kb - ka || tb - ta || b[1].pf - a[1].pf
  }).map(e => e[0])
  const rankOf = (id: string) => { const i = ranked.indexOf(id); return i === -1 ? null : i + 1 }
  const recordOf = (id: string) => {
    const r = recs.get(id)
    if (!r) return null
    return r.d ? `${r.w}–${r.d}–${r.l}` : `${r.w}–${r.l}`
  }

  // Round-by-round team scores, oldest first, before the round on screen
  const scoresOf = (id: string) => ((scoreRows ?? []) as { owner_id: string; round_id: string; points: number }[])
    .filter(s => s.owner_id === id && roundNo.has(s.round_id) && roundNo.get(s.round_id)! < round.round_number)
    .map(s => ({ round: roundNo.get(s.round_id)!, roundId: s.round_id, score: Number(s.points) }))
    .sort((a, b) => a.round - b.round)

  // The lineup each side has locked for this round
  const recsL = ((lineups ?? []) as unknown as LineupRec[]).filter(l => l.rounds.round_number <= round.round_number)
  const lineupOf = (id: string) => recsL.filter(l => l.owner_id === id)
    .sort((a, b) => b.rounds.round_number - a.rounds.round_number)[0] ?? null
  const luMe = lineupOf(meId), luThem = lineupOf(themId)
  if (!luMe || !luThem) return null

  // Season stat lines for every player in either lineup (one query per side keeps each under the row cap)
  const pidsOf = (lu: LineupRec) => lu.lineup_slots.map(s => s.cards?.player_id).filter(Boolean) as string[]
  const pastRoundIds = (roundRows ?? []).filter(r => Number(r.round_number) < round.round_number).map(r => r.id as string)
  const linesByPlayer = new Map<string, StatLine[]>()
  if (pastRoundIds.length) {
    const res = await Promise.all([luMe, luThem].map(lu =>
      supabase.from('player_stats').select('player_id, round_id, raw').in('round_id', pastRoundIds).in('player_id', pidsOf(lu))))
    const seen = new Set<string>()   // a player held by both sides comes back twice
    for (const { data } of res) {
      for (const row of (data ?? []) as { player_id: string; round_id: string; raw: StatLine }[]) {
        const k = `${row.player_id}:${row.round_id}`
        if (seen.has(k) || !hasPlayed(row.raw)) continue
        seen.add(k)
        const arr = linesByPlayer.get(row.player_id) ?? []
        arr.push(row.raw)
        linesByPlayer.set(row.player_id, arr)
      }
    }
  }
  const avgFor = (playerId: string, slot: string) => {
    const lines = linesByPlayer.get(playerId) ?? []
    return lines.length ? lines.reduce((s, l) => s + slotPoints(slot, l, v), 0) / lines.length : 0
  }

  // Who is expected to play: out only if their club has named a team without them
  const namedRows = (named ?? []) as { player_id: string | null; club_id: string | null }[]
  const namedClubs = new Set(namedRows.map(r => r.club_id).filter(Boolean) as string[])
  const namedPlayers = new Set(namedRows.map(r => r.player_id).filter(Boolean) as string[])
  const lineupsNamed = namedClubs.size > 0

  const project = (lu: LineupRec) => {
    const clubOf = new Map<string, string | null>()
    const rows = lu.lineup_slots.filter(r => r.cards?.player_id).map(r => {
      clubOf.set(r.cards!.player_id, r.cards!.players?.club_id ?? null)
      return { slot: r.slot, player_id: r.cards!.player_id, positions: r.cards!.players?.positions ?? [] }
    }) as SlotAssignment[]
    const playing = new Set(rows.filter(r => {
      const club = clubOf.get(r.player_id)
      return !(club && namedClubs.has(club) && !namedPlayers.has(r.player_id))
    }).map(r => r.player_id))

    const present = new Set(rows.map(r => r.slot))
    const vacancies: SlotAssignment[] = SCORING_SLOTS.filter(sl => !present.has(sl))
      .map(sl => ({ slot: sl, player_id: '__vacant__', positions: [] }))
    const realStarters = rows.filter(r => !r.slot.startsWith('BENCH') && !r.slot.startsWith('RES'))
    const starters = [...realStarters, ...vacancies]
    const bench = rows.filter(r => r.slot.startsWith('BENCH'))
    const reserves = rows.filter(r => r.slot.startsWith('RES'))
    const { scored } = resolveSubs(starters, bench, reserves, playing)

    const playerOfCard = new Map(lu.lineup_slots.filter(r => r.cards?.player_id).map(r => [r.card_id, r.cards!.player_id]))
    const captain = lu.captain_card_id ? playerOfCard.get(lu.captain_card_id) ?? null : null
    const vice = lu.vice_captain_card_id ? playerOfCard.get(lu.vice_captain_card_id) ?? null : null

    let total = 0
    const groups: Record<string, number> = { pitching: 0, infield: 0, outfield: 0, utility: 0, bench: 0 }
    for (const sc of scored) {
      const effective = sc.slot === 'BENCH' ? 'DP' : sc.slot
      const base = avgFor(sc.player_id, effective)
      const raw = doubled.has(sc.player_id) ? base * 2 : base * armbandMultiplier(sc.player_id, captain, vice)
      const final = sc.slot === 'BENCH' ? applyBench(raw, 'BENCH1', v, false) : raw
      total += final
      const g = GROUP_OF[sc.slot]
      if (g) groups[g] += final
    }
    return {
      projected: total, groups,
      startersPlaying: realStarters.filter(r => playing.has(r.player_id)).length,
      startersTotal: realStarters.length,
    }
  }

  const side = (id: string, lu: LineupRec): PreviewSide => {
    const hist = scoresOf(id)
    const p = project(lu)
    const all = hist.map(h => h.score)
    const l3 = avg(all.slice(-3))
    const sa = avg(all)
    return {
      id,
      rank: rankOf(id),
      record: recordOf(id),
      projected: Math.round(p.projected),
      last3: l3 == null ? null : r1(l3),
      seasonAvg: sa == null ? null : r1(sa),
      best: all.length ? Math.max(...all) : null,
      form: hist.slice(-3).map(h => ({ round: h.round, score: h.score, result: resultOf.get(`${id}:${h.roundId}`) ?? null })),
      startersPlaying: p.startersPlaying,
      startersTotal: p.startersTotal,
      groups: p.groups,
    }
  }
  const me = side(meId, luMe), them = side(themId, luThem)

  // Win chance from the projected margin and how much these two teams' scores swing
  const pool = [...scoresOf(meId), ...scoresOf(themId)].map(s => s.score)
  let sd = 25
  if (pool.length >= 4) {
    const m = pool.reduce((a, b) => a + b, 0) / pool.length
    sd = Math.max(Math.sqrt(pool.reduce((a, b) => a + (b - m) ** 2, 0) / (pool.length - 1)), 8)
  }
  const chance = Math.min(95, Math.max(5, Math.round(phi((me.projected - them.projected) / (sd * Math.SQRT2)) * 100)))

  // Where you can beat them: the areas you project furthest ahead
  const edges: { label: string; detail: string; margin: number }[] = []
  for (const g of Object.keys(GROUP_LABEL)) {
    const mine = me.groups[g] ?? 0, theirs = them.groups[g] ?? 0
    if (mine - theirs >= 1) {
      edges.push({ label: `Their ${GROUP_LABEL[g]}`, detail: `projects ${r1(theirs)}, yours ${r1(mine)}`, margin: mine - theirs })
    }
  }
  edges.sort((a, b) => b.margin - a.margin)
  const top = edges.slice(0, 3).map(({ label, detail }) => ({ label, detail }))
  const theirOut = them.startersTotal - them.startersPlaying
  if (lineupsNamed && theirOut > 0) {
    top.unshift({ label: 'Their starters', detail: `${theirOut} not named this week` })
    if (top.length > 3) top.pop()
  }

  return { me, them, chance, lineupsNamed, edges: top }
}
