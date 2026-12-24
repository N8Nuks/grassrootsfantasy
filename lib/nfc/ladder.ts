import { revalidateTag, unstable_cache } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { MIN_MANAGERS_TO_RANK, NFC_PUBLIC, type NfcGrade } from './config'
import { highScore, standings } from './scoring'
import { nfcCaptains, nfcDays, nfcGames, nfcLineups, nfcManagers } from './server'

const COUNTED = 3   // an association's top three managers
const TAG = 'nfc-ladder'

export type LadderRow = { id: string; team: string; name: string; association: string; image: string | null; frame: string; staff: boolean; total: number; days: number[]; rank: number }

/* Working out a ladder reads every team in the grade, so it is done once and
   shared by everyone who looks. Anything that changes a ladder calls
   ladderChanged; the minute is a safety net for edits made in Supabase itself. */
export const nfcLadder = unstable_cache(async (grade: NfcGrade) => {
  const [days, games, allLineups, captains, allManagers, staffRes] = await Promise.all([
    nfcDays(grade), nfcGames(grade), nfcLineups(grade), nfcCaptains(grade), nfcManagers(),
    createAdminClient().from('profiles').select('id').eq('is_admin', true),
  ])
  if (staffRes.error) throw new Error('NFC ladder: could not load the staff list')
  const managers = new Map(allManagers.map(m => [m.user_id, m]))
  const staff = new Set(staffRes.data.map(s => s.id as string))

  // Staff can't win: left out once public. In the preview they rank, so it can be tested.
  const lineups = allLineups.filter(l => managers.has(l.user_id) && (!NFC_PUBLIC || !staff.has(l.user_id)))
  const table = standings(lineups, games, captains)
  const started = days.filter(d => games.some(g => g.day === d.day)).map(d => {
    const high = Math.max(0, ...table.map(r => r.days[d.day - 1]))
    return { day: d.day, confirmed: !!d.confirmed_at, high, best: high ? table.filter(r => r.days[d.day - 1] === high).map(r => managers.get(r.user_id)!.team_name) : [] }
  })
  const top = highScore(table)

  const groups = new Map<string, typeof table>()
  for (const r of table) {
    const a = managers.get(r.user_id)!.association
    const g = groups.get(a)
    if (g) g.push(r); else groups.set(a, [r])
  }
  const assocs = [...groups].map(([name, rows]) => ({
    name, managers: rows.length, ranked: rows.length >= MIN_MANAGERS_TO_RANK,
    top: rows.slice(0, COUNTED).reduce((n, r) => n + r.total, 0), average: Math.round(rows.reduce((n, r) => n + r.total, 0) / rows.length),
  })).sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.top - a.top || a.name.localeCompare(b.name))

  const rows: LadderRow[] = table.map(r => {
    const m = managers.get(r.user_id)!
    return { id: r.user_id, team: m.team_name, name: m.real_name, association: m.association, image: m.avatar_image, frame: m.avatar_frame, staff: staff.has(r.user_id), total: r.total, days: r.days, rank: r.rank }
  })
  return { started, assocs, rows, high: { points: top.points, tied: top.tied, teams: top.holders.map(id => managers.get(id)!.team_name) } }
}, ['nfc-ladder-1', String(NFC_PUBLIC)], { tags: [TAG], revalidate: 60 })

/* The next person to look gets a fresh ladder */
export const ladderChanged = () => revalidateTag(TAG, { expire: 0 })
