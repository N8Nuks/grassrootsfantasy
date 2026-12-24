import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ASSOCIATIONS } from '@/lib/nfc/config'
import { nfcAccess, nfcSettings } from '@/lib/nfc/server'
import { teamNameProblem } from '@/lib/team-name'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

/* Enter the NFC: real name, team name and association, once per person. */
export async function POST(request: Request) {
  const { user, isAdmin, allowed } = await nfcAccess()
  if (!allowed) return bad('Not found', 404)
  if (!user) return bad('Log in first.', 401)

  const body = await request.json().catch(() => null) as { real_name?: unknown; team_name?: unknown; association?: unknown } | null
  const realName = String(body?.real_name ?? '').trim().replace(/\s+/g, ' ')
  const teamName = String(body?.team_name ?? '').trim()
  const association = String(body?.association ?? '')

  if (realName.length > 80 || !/^\S+ \S/.test(realName)) return bad('Enter your real first and last name.')
  const problem = teamNameProblem(teamName)
  if (problem) return bad(problem)
  if (!ASSOCIATIONS.includes(association)) return bad('Choose your association from the list.')
  if (!isAdmin && !(await nfcSettings()).market_open) return bad('Entries are not open yet.', 403)

  const { error } = await createAdminClient().from('nfc_managers')
    .insert({ user_id: user.id, real_name: realName, team_name: teamName, association })
  if (error) {
    if (error.code === '23505') {
      return bad(/team_name/.test(error.message) ? `"${teamName}" is already taken. Choose a different team name.` : 'You have already entered.', 409)
    }
    return bad('Something went wrong saving your entry. Try again.', 500)
  }
  return NextResponse.json({ ok: true })
}
