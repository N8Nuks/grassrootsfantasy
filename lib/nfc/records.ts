import { createAdminClient } from '@/lib/supabase/admin'
import { normName } from '@/lib/nameMatch'
import type { NfcGrade } from './config'
import DATA from './records.json'
import WINNERS from './winners.json'

/* NFC career and single-championship records, from the 12 championships on
   file (2011/12 to 2025/26; no stats for 2014/15, 2015/16 or 2021/22). Each list
   holds 70 names so that 50 still show when somebody has to be left out. */
export type RecordRow = { name: string; value: string; teams: string; span: string; rank: number }
export type RecordList = { key: string; label: string; note?: string; rows: RecordRow[] }
export type Scope = 'career' | 'single'
export type Side = 'bat' | 'pit' | 'fld'
type Raw = { key: string; label: string; note?: string; rows: string[][] }

const TOP = 50

/* Same rule as the Book of Records: an under-18 without consent never shows.
   If that can't be checked, nothing is shown. */
async function hiddenNames(): Promise<Set<string>> {
  const db = createAdminClient()
  const [{ data, error }, nfc] = await Promise.all([
    db.from('players').select('full_name, has_consent').eq('is_under18', true),
    db.from('nfc_players').select('full_name').eq('under_18', true).eq('consent', false),
  ])
  if (nfc.error) throw new Error(`NFC records: ${nfc.error.message}`)
  if (error) throw new Error(`NFC records: ${error.message}`)
  return new Set([...(data ?? []).filter(p => !p.has_consent), ...nfc.data].map(p => normName(p.full_name as string)))
}

/* Champions since 2001/02 (Softball NZ's list, seasons checked by Nate), and every
   player who was in a winning team. A win counts if the player is in the stats for
   the champions that season. The stats start in 2011/12 and miss 2014/15 and
   2015/16, so wins outside them are only there where Nate has confirmed them. */
export type Champion = { season: string; team: string | null }
export async function nfcWinners(grade: NfcGrade): Promise<{ champions: Champion[]; players: RecordRow[] }> {
  const hidden = await hiddenNames()
  const all = WINNERS[grade] as { champions: [string, string][]; players: [string, [string, string[]][]][] }
  const wins = (teams: [string, string[]][]) => teams.reduce((n, [, seasons]) => n + seasons.length, 0)
  const players = all.players.filter(([name]) => !hidden.has(normName(name)))
  return {
    champions: all.champions.map(([season, team]) => ({ season, team: team || null })),
    players: players.map(([name, teams]) => ({
      name, value: String(wins(teams)), teams: teams.map(([team, seasons]) => `${team} ${seasons.join(', ')}`).join('; '), span: '',
      rank: players.findIndex(p => wins(p[1]) === wins(teams)) + 1,
    })),
  }
}

export async function nfcRecords(grade: NfcGrade, scope: Scope, side: Side): Promise<RecordList[]> {
  const hidden = await hiddenNames()
  return (DATA[grade][scope][side] as Raw[]).map(({ rows, ...set }) => {
    const top = rows.filter(r => !hidden.has(normName(r[0]))).slice(0, TOP)
    // Level on the figure shown means level on the ladder
    return { ...set, rows: top.map(([name, value, teams, span]) => ({ name, value, teams, span, rank: top.findIndex(r => r[1] === value) + 1 })) }
  }).filter(set => set.rows.length)
}
