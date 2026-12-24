import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { armbandFirst, armbandsAhead } from '@/lib/nfc/captains'
import { ladderChanged } from '@/lib/nfc/ladder'
import { lineupFor } from '@/lib/nfc/scoring'
import { early, nfcAccess, nfcCaptains, nfcDays, nfcEveryone, nfcLineups, nfcManager, nfcMarketOpen, nfcPlayers } from '@/lib/nfc/server'
import { squadProblem, starsUsed, type Squad } from '@/lib/nfc/squad'
import { changeProblem, currentWindow, shutReason } from '@/lib/nfc/window'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

/* Saves a squad. A draft can have gaps; confirming needs all 16 spots within
   100 stars. A confirmed team is stored against the day it will play, so last
   night's change can never rewrite yesterday's score, and changing the draft
   never takes a confirmed team out of the competition. */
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

  early(nfcEveryone(grade))   // nfcPlayers picks this up
  const [manager, marketOpen, days, lineups, captains] = await Promise.all([nfcManager(user.id), nfcMarketOpen(), nfcDays(grade), nfcLineups(grade, user.id), nfcCaptains(grade, user.id)])
  if (!manager) return bad('Enter the NFC first.', 403)
  if (!isAdmin && !marketOpen) return bad('Team selection is not open yet.', 403)

  const win = currentWindow(days, Date.now())
  if (!win.open) return bad(shutReason(win.day), 423)

  // The team this change starts from: the one that played the day before
  const base = lineupFor(lineups, win.day - 1)?.squad ?? null
  const byId = new Map((await nfcPlayers(grade, isAdmin, base ? Object.values(base) : [])).map(p => [p.id, p]))
  const problem = squadProblem(squad, byId, confirm) ?? (confirm ? changeProblem(squad, base, win.day) : null)
  if (problem) return bad(problem)

  // Nobody leaves a confirmed team while they have an armband still to use
  if (confirm) {
    const staying = new Set(Object.values(squad))
    const held = armbandsAhead(captains.get(user.id) ?? {}, lineupFor(lineups, win.day)?.squad, win.day)
    const out = Object.keys(held).find(id => !staying.has(id))
    if (out) return bad(armbandFirst((await nfcEveryone(grade)).find(p => p.id === out)?.name ?? 'That player', held[out]))
  }

  const db = createAdminClient()
  const now = new Date().toISOString()
  const [team, draft] = await Promise.all([
    confirm ? db.from('nfc_lineups').upsert(
      { user_id: user.id, grade, day: win.day, squad, stars: starsUsed(squad, byId), confirmed_at: now },
      { onConflict: 'user_id,grade,day' }) : null,
    db.from('nfc_squads').upsert({ user_id: user.id, grade, draft: squad, updated_at: now }, { onConflict: 'user_id,grade' }),
  ])
  if (team?.error) return bad('Your team did not confirm. Try again.', 500)
  if (confirm) ladderChanged()
  if (draft.error && !confirm) return bad('Your squad did not save. Try again.', 500)
  return NextResponse.json({ ok: true, day: win.day, at: now })
}
