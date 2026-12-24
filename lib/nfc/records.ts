import { createAdminClient } from '@/lib/supabase/admin'
import { normName } from '@/lib/nameMatch'
import type { NfcGrade } from './config'
import DATA from './records.json'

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
export async function nfcRecords(grade: NfcGrade, scope: Scope, side: Side): Promise<RecordList[]> {
  const { data, error } = await createAdminClient().from('players').select('full_name, has_consent').eq('is_under18', true)
  const nfc = await createAdminClient().from('nfc_players').select('full_name').eq('under_18', true).eq('consent', false)
  if (nfc.error) throw new Error(`NFC records: ${nfc.error.message}`)
  if (error) throw new Error(`NFC records: ${error.message}`)
  const hidden = new Set([...(data ?? []).filter(p => !p.has_consent), ...nfc.data].map(p => normName(p.full_name as string)))

  return (DATA[grade][scope][side] as Raw[]).map(({ rows, ...set }) => {
    const top = rows.filter(r => !hidden.has(normName(r[0]))).slice(0, TOP)
    // Level on the figure shown means level on the ladder
    return { ...set, rows: top.map(([name, value, teams, span]) => ({ name, value, teams, span, rank: top.findIndex(r => r[1] === value) + 1 })) }
  }).filter(set => set.rows.length)
}
