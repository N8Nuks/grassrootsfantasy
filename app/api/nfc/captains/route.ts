import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ladderChanged } from '@/lib/nfc/ladder'
import { DAYS, inTeam, pickProblem, type Picks } from '@/lib/nfc/captains'
import { lineupFor } from '@/lib/nfc/scoring'
import { nfcAccess, nfcCaptains, nfcDays, nfcEveryone, nfcLineups, nfcManager, nfcMarketOpen } from '@/lib/nfc/server'
import { dayName } from '@/lib/nfc/window'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

/* Saves the armbands for the days that haven't started. A day that has is
   never touched, whatever is sent. */
export async function POST(request: Request) {
  const { user, isAdmin, allowed } = await nfcAccess()
  if (!allowed) return bad('Not found', 404)
  if (!user) return bad('Log in first.', 401)
  const body = await request.json().catch(() => null) as { grade?: unknown; picks?: Record<string, { c?: unknown; v?: unknown } | null> } | null
  const grade = body?.grade
  if (grade !== 'mens' && grade !== 'womens') return bad('Unknown grade.')
  const sent = body?.picks
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) return bad('Nothing to save.')

  const [manager, marketOpen, days, lineups, stored, everyone] = await Promise.all([
    nfcManager(user.id), nfcMarketOpen(), nfcDays(grade), nfcLineups(grade, user.id), nfcCaptains(grade, user.id), nfcEveryone(grade),
  ])
  if (!manager) return bad('Enter the NFC first.', 403)
  if (!isAdmin && !marketOpen) return bad('Team selection is not open yet.', 403)

  const id = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
  const saved = stored.get(user.id) ?? {}
  const next: Picks = {}
  const now = Date.now()
  for (const day of DAYS) {
    const squad = lineupFor(lineups, day)?.squad
    if (now >= Date.parse(days.find(d => d.day === day)!.lock_at)) {
      if (day in sent) return bad(`${dayName(day)} has started, so its armbands are locked.`, 423)
      next[day] = inTeam(saved[day], squad)
      continue
    }
    if (!(day in sent)) { next[day] = inTeam(saved[day], squad); continue }
    const pick = { c: id(sent[day]?.c), v: id(sent[day]?.v) }
    const ok = inTeam(pick, squad)
    if (ok.c !== pick.c || ok.v !== pick.v) return bad(`${dayName(day)}'s Captain and Vice Captain have to be in your confirmed team.`)
    next[day] = ok
  }
  const names = new Map(everyone.map(p => [p.id, p.name]))
  const problem = pickProblem(next, x => names.get(x) ?? 'That player')
  if (problem) return bad(problem)

  const { error } = await createAdminClient().from('nfc_captains').upsert(
    { user_id: user.id, grade, picks: next, updated_at: new Date().toISOString() }, { onConflict: 'user_id,grade' })
  if (!error) ladderChanged()
  return error ? bad('Your armbands did not save. Try again.', 500) : NextResponse.json({ ok: true })
}
