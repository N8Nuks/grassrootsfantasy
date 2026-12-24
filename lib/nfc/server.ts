import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NFC_PUBLIC, type NfcGrade } from './config'
import type { NfcPlayer, Squad } from './squad'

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

/* Every NFC page starts with this, so none can render without the check even
   if the proxy or the layout is changed later. */
export async function nfcGate() {
  const access = await nfcAccess()
  if (!access.allowed) notFound()
  return access
}

/* Players who have not signed in with Softball NZ are never shown to the
   public. Admins see them, so the market can be built and checked first. */
export async function nfcPlayers(grade: NfcGrade, isAdmin: boolean): Promise<NfcPlayer[]> {
  let q = createAdminClient().from('nfc_players')
    .select('id, full_name, grade, association, team, positions, stars')
    .eq('grade', grade).eq('active', true)
  if (!isAdmin) q = q.eq('signed_in', true)
  const { data, error } = await q.order('stars', { ascending: false }).order('full_name')
  if (error) throw new Error(`nfc_players: ${error.message}`)
  return (data ?? []).map(p => ({
    id: p.id, name: p.full_name, grade: p.grade, association: p.association, team: p.team,
    positions: p.positions ?? [], stars: p.stars,
  }))
}

export type NfcSettings = { market_open: boolean; lock_at: string }
export async function nfcSettings(): Promise<NfcSettings> {
  const { data, error } = await createAdminClient().from('nfc_settings').select('market_open, lock_at').eq('id', 1).single()
  if (error) throw new Error(`nfc_settings: ${error.message}`)
  return data
}

export type NfcManager = { user_id: string; real_name: string; team_name: string; association: string }
export async function nfcManager(userId: string): Promise<NfcManager | null> {
  const { data, error } = await createAdminClient().from('nfc_managers')
    .select('user_id, real_name, team_name, association').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(`nfc_managers: ${error.message}`)
  return data
}

export type NfcSquadRow = { draft: Squad; confirmed: Squad | null; confirmed_at: string | null }
export async function nfcSquad(userId: string, grade: NfcGrade): Promise<NfcSquadRow | null> {
  const { data, error } = await createAdminClient().from('nfc_squads')
    .select('draft, confirmed, confirmed_at').eq('user_id', userId).eq('grade', grade).maybeSingle()
  if (error) throw new Error(`nfc_squads: ${error.message}`)
  return data as NfcSquadRow | null
}
