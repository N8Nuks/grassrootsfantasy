'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import NfcAvatar from '@/components/nfc/NfcAvatar'
import { avatarLabel } from '@/lib/avatars'
import { AVATAR_FRAMES } from '@/components/ClubAvatar'
import { NFC_AVATARS } from '@/lib/nfc/avatars'

export default function AvatarPicker({ association, image, frame }: { association: string; image: string | null; frame: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState({ image, frame })
  const [pick, setPick] = useState(now)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const close = () => { setOpen(false); setPick(now); setError('') }

  async function save() {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/nfc/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pick) })
      if (r.ok) { setNow(pick); setOpen(false); router.refresh() }
      else setError((await r.json().catch(() => null))?.error ?? 'That did not save. Try again.')
    } catch { setError('No connection. That did not save.') }
    setBusy(false)
  }
  const cell = (on: boolean) => ({ display: 'grid', justifyItems: 'center', gap: '6px', padding: '8px 4px', borderRadius: '12px', cursor: 'pointer', color: 'var(--nfc-ink)', background: on ? '#ffd84a22' : 'transparent', border: `2px solid ${on ? '#ffd84a' : '#ffffff1f'}` }) as const
  return (
    <>
      <button type="button" onClick={() => { setPick(now); setOpen(true) }} style={{ flex: 'none', display: 'grid', justifyItems: 'center', gap: '7px', cursor: 'pointer', background: 'none', border: 0, color: 'var(--nfc-gold)', fontSize: '14px', fontWeight: 800 }}>
        <NfcAvatar association={association} {...now} size={68} />
        Change icon
      </button>
      {open && (
        <div className="nfc-modal" role="dialog" aria-modal="true" aria-label="Your icon" onClick={close} onKeyDown={e => { if (e.key === 'Escape') close() }}>
          <div className="nfc-panel" style={{ width: '100%', maxWidth: '440px', maxHeight: '88vh', margin: 'auto', padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '14px', background: '#0b1326' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <NfcAvatar association={association} {...pick} size={76} />
              <h2>Your icon</h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {AVATAR_FRAMES.map(f => (
                <button key={f.key} type="button" aria-pressed={pick.frame === f.key} style={cell(pick.frame === f.key)} onClick={() => setPick({ ...pick, frame: f.key })}>
                  <NfcAvatar association={association} image={pick.image} frame={f.key} size={40} /><span style={{ fontSize: '13px', fontWeight: 700 }}>{f.label}</span>
                </button>
              ))}
            </div>
            <div style={{ flex: 1, minHeight: '120px', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', alignContent: 'start' }}>
              {[null, ...NFC_AVATARS].map(img => (
                <button key={img ?? 'association'} type="button" aria-pressed={pick.image === img} aria-label={img ? avatarLabel(img) : association} style={cell(pick.image === img)} onClick={() => setPick({ ...pick, image: img })}>
                  <NfcAvatar association={association} image={img} frame={pick.frame} size={54} />
                </button>
              ))}
            </div>
            {error && <p role="alert" style={{ color: '#ffb3b3', fontWeight: 700, fontSize: '15px' }}>{error}</p>}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="nfc-btn" style={{ flex: 1 }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save icon'}</button>
              <button type="button" className="nfc-btn nfc-btn-quiet" autoFocus onClick={close}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
