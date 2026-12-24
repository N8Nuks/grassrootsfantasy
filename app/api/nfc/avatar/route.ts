import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ladderChanged } from '@/lib/nfc/ladder'
import { NFC_AVATARS, NFC_FRAMES } from '@/lib/nfc/avatars'
import { nfcAccess, nfcManager } from '@/lib/nfc/server'

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status })

/* A manager's icon: a figure, or null for their association's letters */
export async function POST(request: Request) {
  const { user, allowed } = await nfcAccess()
  if (!allowed) return bad('Not found', 404)
  if (!user) return bad('Log in first.', 401)
  const body = await request.json().catch(() => null) as { image?: unknown; frame?: unknown } | null
  const image = body?.image ?? null, frame = body?.frame
  if (typeof frame !== 'string' || !NFC_FRAMES.includes(frame)) return bad('Choose a frame.')
  if (image !== null && (typeof image !== 'string' || !NFC_AVATARS.includes(image))) return bad('Choose an icon from the list.')
  if (!(await nfcManager(user.id))) return bad('Enter the NFC first.', 403)
  const { error } = await createAdminClient().from('nfc_managers').update({ avatar_image: image, avatar_frame: frame }).eq('user_id', user.id)
  if (!error) ladderChanged()
  return error ? bad('That did not save. Try again.', 500) : NextResponse.json({ ok: true })
}
