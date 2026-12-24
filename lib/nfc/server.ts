import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NFC_PUBLIC, type NfcGrade } from './config'
import type { Picks } from './captains'
import { normName } from '@/lib/nameMatch'
import type { RosterPlayer } from './roster'
import type { Lineup, NfcGame } from './scoring'
import type { NfcPlayer, Squad } from './squad'
import type { NfcDay } from './window'

/* Server only. The nfc_ tables have row-level security on and no policies, so
   the browser can never read them directly: everything goes through here. */

export const nfcAccess = cache(async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let isAdmin = false
  if (user) {
    const { data } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle()
    isAdmin = data?.is_admin === true
  }
  return { user, isAdmin, allowed: NFC_PUBLIC || isAdmin }
})

/* The NFC Admin page and its actions belong to one account: the owner set in
   nfc_settings. Other admins can preview the section but never see Admin.
   No owner set, or any error, means nobody gets in. */
export const nfcIsOwner = cache(async (): Promise<boolean> => {
  const { user, isAdmin } = await nfcAccess()
  if (!user || !isAdmin) return false
  const { data } = await createAdminClient().from('nfc_settings').select('owner_id').eq('id', 1).maybeSingle()
  return !!data?.owner_id && data.owner_id === user.id
})

/* Starts a read before the access check has finished, so the two don't wait in
   line. Await it after nfcGate: nothing is shown until that has passed. */
export function early<T>(read: Promise<T>): Promise<T> {
  read.catch(() => {})   // reported where it is awaited; here it only keeps a refused visitor's read quiet
  return read
}

/* Every NFC page starts with this, so none can render without the check even
   if the proxy or the layout is changed later. */
export async function nfcGate() {
  const access = await nfcAccess()
  if (!access.allowed) notFound()
  return access
}

/* The public sees players named for 2027 who haven't opted out. Admins also see
   those not named yet, so the market can be built and checked first. Nobody
   can pick a player who has opted out, or an under-18 without a parent's consent.
   A player in `keep` (already in this manager's team) stays, so taking someone
   off the market never leaves a hole in a team that is playing. */
export async function nfcPlayers(grade: NfcGrade, isAdmin: boolean, keep: string[] = []): Promise<NfcPlayer[]> {
  const kept = new Set(keep)
  return (await nfcEveryone(grade)).filter(p => kept.has(p.id) || (p.active && p.signed_in && (!p.under18 || p.consent) && (isAdmin || p.named)))
    .map(({ id, name, grade, association, team, positions, stars }) => ({ id, name, grade, association, team, positions, stars }))
}

/* Every player ever loaded, for scoring */
export const nfcEveryone = cache(async (grade: NfcGrade) => {
  const { data, error } = await createAdminClient().from('nfc_players')
    .select('id, full_name, grade, association, team, positions, stars, active, signed_in, named_2027, under_18, consent')
    .eq('grade', grade).order('stars', { ascending: false }).order('full_name')
  if (error) throw new Error(`nfc_players: ${error.message}`)
  return (data ?? []).map(p => ({
    id: p.id as string, name: p.full_name as string, grade: p.grade as NfcGrade, association: p.association as string,
    team: p.team as string | null, positions: (p.positions ?? []) as string[], stars: p.stars as number,
    active: p.active as boolean, signed_in: p.signed_in as boolean, named: p.named_2027 as boolean, under18: p.under_18 as boolean, consent: p.consent as boolean,
  }))
})

export async function nfcMarketOpen(): Promise<boolean> {
  const { data, error } = await createAdminClient().from('nfc_settings').select('market_open').eq('id', 1).single()
  if (error) throw new Error(`nfc_settings: ${error.message}`)
  return data.market_open
}

export async function nfcDays(grade: NfcGrade): Promise<NfcDay[]> {
  const { data, error } = await createAdminClient().from('nfc_days')
    .select('day, lock_at, finished_at, confirmed_at').eq('grade', grade).order('day')
  if (error) throw new Error(`nfc_days: ${error.message}`)
  if (data?.length !== 4) throw new Error(`nfc_days: expected 4 days for ${grade}`)
  return data
}

export async function nfcGames(grade: NfcGrade): Promise<NfcGame[]> {
  const { data, error } = await createAdminClient().from('nfc_games')
    .select('id, day, game_no, team_a, team_b, lines').eq('grade', grade).order('day').order('game_no')
  if (error) throw new Error(`nfc_games: ${error.message}`)
  return (data ?? []) as NfcGame[]
}

export async function nfcLineups(grade: NfcGrade, userId?: string): Promise<Lineup[]> {
  return everyRow<Lineup>('nfc_lineups', (from, to) => {
    let q = createAdminClient().from('nfc_lineups').select('user_id, day, squad, stars').eq('grade', grade)
    if (userId) q = q.eq('user_id', userId)
    return q.order('user_id').order('day').range(from, to)
  })
}

/* Captain for the Day picks, by manager */
export async function nfcCaptains(grade: NfcGrade, userId?: string): Promise<Map<string, Picks>> {
  const rows = await everyRow<{ user_id: string; picks: Picks }>('nfc_captains', (from, to) => {
    let q = createAdminClient().from('nfc_captains').select('user_id, picks').eq('grade', grade)
    if (userId) q = q.eq('user_id', userId)
    return q.order('user_id').range(from, to)
  })
  return new Map(rows.map(r => [r.user_id, r.picks]))
}

/* Supabase returns 1,000 rows at most and doesn't say when it has stopped
   short, so anything that grows with the number of managers is read in pages. */
const PAGE = 1000
async function everyRow<T>(what: string, page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const read = async (from: number) => {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw new Error(`${what}: ${error.message}`)
    return (data ?? []) as T[]
  }
  const all = await read(0)
  // More than one page: the rest come four at a time
  for (let from = PAGE; all.length === from; from += 4 * PAGE) {
    for (const rows of await Promise.all([0, 1, 2, 3].map(i => read(from + i * PAGE)))) all.push(...rows)
  }
  return all
}

/* The owner's Players page: everyone, with the flags the public never sees */
export async function nfcRoster(grade: NfcGrade): Promise<RosterPlayer[]> {
  const { data, error } = await createAdminClient().from('nfc_players')
    .select('id, full_name, association, team, positions, stars, named_2027, signed_in, active, under_18, consent')
    .eq('grade', grade).order('stars', { ascending: false }).order('full_name')
  if (error) throw new Error(`nfc_players: ${error.message}`)
  return (data ?? []).map(p => ({
    id: p.id, name: p.full_name, association: p.association, team: p.team, positions: p.positions, stars: p.stars,
    named: p.named_2027, signed_in: p.signed_in, active: p.active, under18: p.under_18, consent: p.consent,
  }))
}

/* Players the NFSPL side of GF knows are under 18: name -> consent held. Used
   so nobody has to remember to mark them again here. */
export async function gfUnder18(grade: NfcGrade): Promise<Map<string, boolean>> {
  const { data, error } = await createAdminClient().from('players').select('full_name, has_consent').eq('grade', grade).eq('is_under18', true)
  if (error) throw new Error(`players: ${error.message}`)
  return new Map((data ?? []).map(p => [normName(p.full_name as string), p.has_consent === true]))
}

/* How many managers have each player in a confirmed team, on any day */
export async function nfcHeld(grade: NfcGrade): Promise<Record<string, number>> {
  const seen = new Set<string>(), held: Record<string, number> = {}
  for (const l of await nfcLineups(grade)) for (const id of Object.values(l.squad)) {
    const key = `${l.user_id} ${id}`
    if (!seen.has(key)) { seen.add(key); held[id] = (held[id] ?? 0) + 1 }
  }
  return held
}

export type NfcManager = { user_id: string; real_name: string; team_name: string; association: string; avatar_image: string | null; avatar_frame: string }
export const nfcManagers = () => everyRow<NfcManager>('nfc_managers', (from, to) => createAdminClient().from('nfc_managers')
  .select('user_id, real_name, team_name, association, avatar_image, avatar_frame').order('team_name').order('user_id').range(from, to))

export async function nfcManager(userId: string): Promise<NfcManager | null> {
  const { data, error } = await createAdminClient().from('nfc_managers')
    .select('user_id, real_name, team_name, association, avatar_image, avatar_frame').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`nfc_managers: ${error.message}`)
  return data
}

export async function nfcDraft(userId: string, grade: NfcGrade): Promise<{ draft: Squad; updated_at: string } | null> {
  const { data, error } = await createAdminClient().from('nfc_squads')
    .select('draft, updated_at').eq('user_id', userId).eq('grade', grade).maybeSingle()
  if (error) throw new Error(`nfc_squads: ${error.message}`)
  return data as { draft: Squad; updated_at: string } | null
}
