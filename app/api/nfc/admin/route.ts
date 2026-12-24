import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ladderChanged } from '@/lib/nfc/ladder'
import { NFC_PUBLIC, type NfcGrade } from '@/lib/nfc/config'
import { parseGame } from '@/lib/nfc/parse'
import { gamePoints } from '@/lib/nfc/scoring'
import { nfcDays, nfcEveryone, nfcGames, nfcIsOwner } from '@/lib/nfc/server'
import { dayName } from '@/lib/nfc/window'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })
const FIRST_PITCH = ['2027-02-18T09:00:00+13:00', '2027-02-19T09:00:00+13:00', '2027-02-20T09:00:00+13:00', '2027-02-21T09:00:00+13:00']

/* Running the tournament: the owner's account only, before and after release */
export async function POST(request: Request) {
  const done = await act(request)
  ladderChanged()   // even after an error, in case part of it was saved
  return done
}

async function act(request: Request) {
  if (!(await nfcIsOwner())) return bad('Not found', 404)
  const b = await request.json().catch(() => null) as Record<string, unknown> | null
  const grade = b?.grade as NfcGrade
  if (!b || (grade !== 'mens' && grade !== 'womens')) return bad('Unknown grade.')
  const db = createAdminClient()
  const now = new Date().toISOString()
  const days = await nfcDays(grade)
  const day = days.find(d => d.day === Number(b.day))

  if (b.action === 'reset') {
    if (NFC_PUBLIC) return bad('Not available once the section is public.', 403)
    for (const t of ['nfc_games', 'nfc_captains', 'nfc_lineups']) {
      const { error } = await db.from(t).delete().eq('grade', grade)
      if (error) return bad(`Reset stopped at ${t}: ${error.message}`, 500)
    }
    for (const d of days) {
      const { error } = await db.from('nfc_days').update({ lock_at: FIRST_PITCH[d.day - 1], finished_at: null, confirmed_at: null }).eq('grade', grade).eq('day', d.day)
      if (error) return bad(`Reset stopped at the days: ${error.message}`, 500)
    }
    return NextResponse.json({ ok: true })
  }

  if (!day) return bad('Unknown day.')
  const name = dayName(day.day)
  const setDay = async (values: Record<string, string | null>) => {
    const { error } = await db.from('nfc_days').update(values).eq('grade', grade).eq('day', day.day)
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true })
  }

  if (b.action === 'first-pitch') {
    const at = Date.parse(String(b.lock_at))
    if (!Number.isFinite(at)) return bad('Enter a date and time.')
    const before = days.find(d => d.day === day.day - 1), after = days.find(d => d.day === day.day + 1)
    if (before && at <= Date.parse(before.lock_at)) return bad(`${name} has to start after ${dayName(before.day)}.`)
    if (after && at >= Date.parse(after.lock_at)) return bad(`${name} has to start before ${dayName(after.day)}.`)
    return setDay({ lock_at: new Date(at).toISOString() })
  }
  if (b.action === 'finish') {
    if (b.undo === true) return setDay({ finished_at: null })
    if (Date.now() < Date.parse(day.lock_at)) return bad(`${name} hasn't started yet.`)
    return setDay({ finished_at: now })
  }
  if (b.action === 'confirm') {
    if (b.undo === true) return setDay({ confirmed_at: null })
    if (!day.finished_at) return bad(`Mark ${name}'s games finished first.`)
    if (!(await nfcGames(grade)).some(g => g.day === day.day)) return bad(`No games are loaded for ${name}.`)
    return setDay({ confirmed_at: now })
  }

  // Anything below changes a day's stats
  if (day.confirmed_at) return bad(`${name} is confirmed. Undo that first to change its games.`, 423)
  const no = Number(b.game_no)
  if (!Number.isInteger(no) || no < 1 || no > 30) return bad('Game number must be 1 to 30.')

  if (b.action === 'delete-game') {
    const { error } = await db.from('nfc_games').delete().eq('grade', grade).eq('day', day.day).eq('game_no', no)
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true })
  }
  if (b.action === 'check-game' || b.action === 'save-game') {
    const everyone = await nfcEveryone(grade)
    const teams = new Set(everyone.map(p => p.team))
    const a = String(b.team_a), z = String(b.team_b)
    if (!teams.has(a) || !teams.has(z) || a === z) return bad('Choose two different teams.')
    const pool = everyone.filter(p => p.team === a || p.team === z)
    const { lines, unmatched, warnings, error } = parseGame(String(b.csv ?? ''), pool)
    if (error) return bad(error)
    for (const t of [a, z]) if (!pool.some(p => p.team === t && lines[p.id])) warnings.push(`No ${t} players in this file.`)
    if (b.action === 'check-game') {
      const rows = pool.filter(p => lines[p.id]).map(p => ({ id: p.id, name: p.name, team: p.team, points: gamePoints(lines[p.id]) }))
        .sort((x, y) => y.points - x.points)
      return NextResponse.json({ ok: true, rows, unmatched, warnings })
    }
    // The whole game is one row, so loading it again replaces every line of it
    const { error: e } = await db.from('nfc_games').upsert(
      { grade, day: day.day, game_no: no, team_a: a, team_b: z, lines, updated_at: now }, { onConflict: 'grade,day,game_no' })
    return e ? bad(e.message, 500) : NextResponse.json({ ok: true })
  }
  return bad('Unknown action.')
}
