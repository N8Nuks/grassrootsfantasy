import { NextResponse } from 'next/server'
import { normName } from '@/lib/nameMatch'
import { createAdminClient } from '@/lib/supabase/admin'
import { KITS, MAX_STARS, MIN_STARS, type NfcGrade } from '@/lib/nfc/config'
import { checkOptOuts, checkTeam, fixedProblem, POSITIONS, tidyPositions } from '@/lib/nfc/roster'
import { gfUnder18, nfcHeld, nfcIsOwner, nfcRoster } from '@/lib/nfc/server'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })
const ok = (more = {}) => NextResponse.json({ ok: true, ...more })
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/* The player list: the owner's account only, before and after release */
export async function POST(request: Request) {
  if (!(await nfcIsOwner())) return bad('Not found', 404)
  const b = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!b) return bad('Nothing to save.')
  const db = createAdminClient()

  if (b.action === 'market') {
    const { error } = await db.from('nfc_settings').update({ market_open: b.open === true }).eq('id', 1)
    return error ? bad(error.message, 500) : ok()
  }

  const grade = b.grade as NfcGrade
  if (grade !== 'mens' && grade !== 'womens') return bad('Unknown grade.')
  const [everyone, held] = await Promise.all([nfcRoster(grade), nfcHeld(grade)])

  if (b.action === 'opt-out') {
    const p = everyone.find(x => x.id === b.id)
    if (!p) return bad('That player is no longer here. Reload the page.')
    const { error } = await db.from('nfc_players').update({ signed_in: b.value !== true }).eq('id', p.id)
    return error ? bad(error.message, 500) : ok()
  }

  if (b.action === 'check-opt-outs' || b.action === 'save-opt-outs') {
    const check = checkOptOuts(String(b.list ?? ''), everyone)
    if (b.action === 'check-opt-outs') return ok({ check })
    if (!check.rows.length) return bad('Nobody new to opt out.')
    const { error } = await db.from('nfc_players').update({ signed_in: false }).in('id', check.rows.map(p => p.id))
    return error ? bad(error.message, 500) : ok({ saved: check.rows.length })
  }

  // Everything below sets a team
  const association = String(b.association ?? '')
  const team = text(b.team, 40)
  if (!Object.hasOwn(KITS, association)) return bad('Choose an association.')
  if (!team) return bad('Enter the team name.')
  const other = everyone.find(p => p.active && p.team === team && p.association !== association && p.id !== b.id)
  if (other) return bad(`${team} is already a ${KITS[other.association]?.name ?? other.association} team.`)

  if (b.action === 'check-team' || b.action === 'save-team') {
    const check = checkTeam(String(b.list ?? ''), team, everyone, held, await gfUnder18(grade))
    if (b.action === 'check-team') return ok({ check })
    if (check.problems.length) return bad(check.problems[0])
    // One write for the whole list, so a team is never half saved
    const { error } = await db.from('nfc_players').upsert([
      ...check.rows.map(r => ({ grade, full_name: r.name, association, team, positions: r.positions, stars: r.stars, named_2027: true, active: true, under_18: r.under18, consent: r.consent })),
      ...check.leaving.map(p => ({ grade, full_name: p.name, association: p.association, team: p.team, positions: p.positions, stars: p.stars, named_2027: false, active: false, under_18: p.under18, consent: p.consent })),
    ], { onConflict: 'grade,full_name' })
    return error ? bad(error.message, 500) : ok({ saved: check.rows.length })
  }

  if (b.action === 'save-player') {
    const full_name = text(b.name, 60)
    const positions = tidyPositions(Array.isArray(b.positions) ? b.positions.map(String) : [])
    const stars = Number(b.stars)
    if (!full_name) return bad('Enter the name.')
    if (!positions.length) return bad(`Choose at least one position: ${POSITIONS.join(', ')}.`)
    if (!Number.isInteger(stars) || stars < MIN_STARS || stars > MAX_STARS) return bad(`Stars must be ${MIN_STARS} to ${MAX_STARS}.`)
    const values = { full_name, association, team, positions, stars, named_2027: b.named === true, signed_in: b.signed_in !== false, active: b.active !== false,
      under_18: b.under18 === true, consent: b.under18 === true && b.consent === true }
    const old = b.id ? everyone.find(p => p.id === b.id) : null
    if (b.id && !old) return bad('That player is no longer here. Reload the page.')
    const fixed = old && fixedProblem(old, values, held[old.id] ?? 0)
    if (fixed) return bad(fixed)
    // Someone new here may already be marked under 18 on the NFSPL side
    if (!old) {
      const known = (await gfUnder18(grade)).get(normName(full_name))
      if (known !== undefined) { values.consent = values.consent || known; values.under_18 = true }
    }
    const { error } = old
      ? await db.from('nfc_players').update(values).eq('id', old.id)
      : await db.from('nfc_players').insert({ grade, ...values })
    if (error?.code === '23505') return bad(`There is already a player called ${full_name}.`)
    return error ? bad(error.message, 500) : ok()
  }
  return bad('Unknown action.')
}
