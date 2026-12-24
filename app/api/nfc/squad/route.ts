import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { nfcAccess, nfcManager, nfcPlayers, nfcSettings } from '@/lib/nfc/server'
import { squadProblem, starsUsed, type Squad } from '@/lib/nfc/squad'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

/* Saves a squad. A draft can have gaps; confirming needs all 16 spots within
   100 stars. The confirmed team is kept apart from the draft, so changing the
   draft never takes a confirmed team out of the competition. */
export async function POST(request: Request) {
  const { user, isAdmin, allowed } = await nfcAccess()
  if (!allowed) return bad('Not found', 404)
  if (!user) return bad('Log in first.', 401)

  const body = await request.json().catch(() => null) as { grade?: unknown; squad?: unknown; confirm?: unknown } | null
  const grade = body?.grade
  if (grade !== 'mens' && grade !== 'womens') return bad('Unknown grade.')
  const raw = body?.squad
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('Nothing to save.')
  const squad: Squad = {}
  for (const [slot, id] of Object.entries(raw)) if (typeof id === 'string' && id) squad[slot] = id
  const confirm = body?.confirm === true

  const [manager, settings, players] = await Promise.all([nfcManager(user.id), nfcSettings(), nfcPlayers(grade, isAdmin)])
  if (!manager) return bad('Enter the NFC first.', 403)
  if (!isAdmin && !settings.market_open) return bad('Team selection is not open yet.', 403)
  if (Date.now() >= Date.parse(settings.lock_at)) return bad('Squads are locked.', 423)

  const byId = new Map(players.map(p => [p.id, p]))
  const problem = squadProblem(squad, byId, confirm)
  if (problem) return bad(problem)

  const now = new Date().toISOString()
  const { error } = await createAdminClient().from('nfc_squads').upsert({
    user_id: user.id, grade, draft: squad, updated_at: now,
    ...(confirm ? { confirmed: squad, confirmed_at: now, confirmed_stars: starsUsed(squad, byId) } : {}),
  }, { onConflict: 'user_id,grade' })
  if (error) return bad('Your squad did not save. Try again.', 500)
  return NextResponse.json({ ok: true, confirmed_at: confirm ? now : null })
}
