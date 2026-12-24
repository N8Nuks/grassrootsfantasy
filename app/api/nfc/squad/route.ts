import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { lineupFor } from '@/lib/nfc/scoring'
import { nfcAccess, nfcDays, nfcLineups, nfcManager, nfcMarketOpen, nfcPlayers } from '@/lib/nfc/server'
import { squadProblem, starsUsed, type Squad } from '@/lib/nfc/squad'
import { changeProblem, currentWindow } from '@/lib/nfc/window'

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

  const [manager, marketOpen, days, lineups] = await Promise.all([nfcManager(user.id), nfcMarketOpen(), nfcDays(grade), nfcLineups(grade, user.id)])
  if (!manager) return bad('Enter the NFC first.', 403)
  if (!isAdmin && !marketOpen) return bad('Team selection is not open yet.', 403)

  const win = currentWindow(days, Date.now())
  if (!win.open) return bad(win.day > 4 ? 'The tournament has finished.' : "Squads are locked until today's last game is over.", 423)

  // The team this change starts from: the one that played the day before
  const base = lineupFor(lineups, win.day - 1)?.squad ?? null
  const byId = new Map((await nfcPlayers(grade, isAdmin, base ? Object.values(base) : [])).map(p => [p.id, p]))
  const problem = squadProblem(squad, byId, confirm) ?? (confirm ? changeProblem(squad, base, win.day) : null)
  if (problem) return bad(problem)

  const db = createAdminClient()
  const now = new Date().toISOString()
  if (confirm) {
    const { error } = await db.from('nfc_lineups').upsert(
      { user_id: user.id, grade, day: win.day, squad, stars: starsUsed(squad, byId), confirmed_at: now },
      { onConflict: 'user_id,grade,day' })
    if (error) return bad('Your team did not confirm. Try again.', 500)
  }
  const { error } = await db.from('nfc_squads').upsert({ user_id: user.id, grade, draft: squad, updated_at: now }, { onConflict: 'user_id,grade' })
  if (error && !confirm) return bad('Your squad did not save. Try again.', 500)
  return NextResponse.json({ ok: true, day: win.day })
}
