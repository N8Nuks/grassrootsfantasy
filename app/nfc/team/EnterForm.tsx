'use client'
import { useState } from 'react'
import { ASSOCIATIONS } from '@/lib/nfc/config'
import { createClient } from '@/lib/supabase/client'

/* Entering the NFC. account = true is for people new to GF and also makes
   their log-in; everyone else already has one. Nothing here touches the NFSPL:
   no club, no packs, no NFSPL team. preview = an admin looking before release. */
export default function EnterForm({ account = false, preview = false }: { account?: boolean; preview?: boolean }) {
  const [f, setF] = useState({ real_name: '', team_name: '', association: '', email: '', password: '', again: '' })
  const [error, setError] = useState('')
  const [known, setKnown] = useState(false)   // that email already has a GF account
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function post(extra = {}): Promise<string | null> {
    const r = await fetch('/api/nfc/manager', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ real_name: f.real_name, team_name: f.team_name, association: f.association, ...extra }) })
    return r.ok ? null : (await r.json().catch(() => null))?.error ?? 'Something went wrong. Try again.'
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (preview) return
    setError(''); setKnown(false)
    if (account && f.password.length < 8) { setError('Your password needs at least 8 characters.'); return }
    if (account && f.password !== f.again) { setError("Those passwords don't match."); return }
    setBusy(true)
    try {
      if (account) {
        // Everything is checked before the account is made, so a taken team name can't leave half an entry
        const problem = await post({ check: true })
        if (problem) { setError(problem); setBusy(false); return }
        const { data, error: authError } = await createClient().auth.signUp({ email: f.email.trim(), password: f.password })
        if (authError || !data.session) {
          const exists = /already/i.test(authError?.message ?? '') || (!authError && data.user?.identities?.length === 0)
          if (exists) setKnown(true)
          else setError(authError?.message ?? 'Check your email for a link to confirm your account, then log in.')
          setBusy(false); return
        }
      }
      const problem = await post()
      // The account exists by now, so My squad asks for the entry again if it didn't save
      if (!problem || account) { window.location.href = '/nfc/team'; return }
      setError(problem)
    } catch { setError('No connection. Check your internet and try again.') }
    setBusy(false)
  }

  const label = { display: 'block', fontSize: '15px', fontWeight: 800, marginBottom: '7px' } as const
  const help = { fontSize: '14px', color: 'var(--nfc-dim)', marginTop: '6px' } as const
  return (
    <div style={{ maxWidth: '520px', margin: '0 auto', padding: '34px 0' }}>
      <h1 style={{ marginBottom: '22px' }}>Enter the NFC</h1>
      <form onSubmit={submit} className="nfc-panel" style={{ padding: '24px 20px', display: 'grid', gap: '20px' }}>
        <div>
          <label htmlFor="nfc-real" style={label}>Your real name</label>
          <input id="nfc-real" className="nfc-field" autoComplete="name" required maxLength={80} value={f.real_name} onChange={set('real_name')} />
          <p style={help}>First and last name. It shows beside your team on the ladder.</p>
        </div>
        {account && <>
          <div>
            <label htmlFor="nfc-email" style={label}>Email</label>
            <input id="nfc-email" className="nfc-field" type="email" autoComplete="email" required value={f.email} onChange={set('email')} />
          </div>
          <div>
            <label htmlFor="nfc-pass" style={label}>Password</label>
            <input id="nfc-pass" className="nfc-field" type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} />
            <p style={help}>At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="nfc-again" style={label}>Password again</label>
            <input id="nfc-again" className="nfc-field" type="password" autoComplete="new-password" required value={f.again} onChange={set('again')} />
          </div>
        </>}
        <div>
          <label htmlFor="nfc-team" style={label}>Team name</label>
          <input id="nfc-team" className="nfc-field" autoComplete="off" required minLength={3} maxLength={30} value={f.team_name} onChange={set('team_name')} />
        </div>
        <div>
          <label htmlFor="nfc-assoc" style={label}>Association you play for</label>
          <select id="nfc-assoc" className="nfc-field" required value={f.association} onChange={set('association')}>
            <option value="" disabled>Choose one</option>
            {ASSOCIATIONS.map(a => <option key={a}>{a}</option>)}
          </select>
          <p style={help}>It doesn&apos;t have to be at the tournament. Don&apos;t have one? Choose Softball NZ.</p>
        </div>
        {error && <p role="alert" style={{ color: '#ffb3b3', fontWeight: 700, fontSize: '15px', lineHeight: 1.5 }}>{error}</p>}
        {known && <p role="alert" style={{ color: '#ffb3b3', fontWeight: 700, fontSize: '15px', lineHeight: 1.5 }}>
          That email already has a Grassroots Fantasy account. <a href="/nfc/login" style={{ textDecoration: 'underline', color: 'var(--nfc-gold)' }}>Log in</a> and enter with it.
        </p>}
        <button className="nfc-btn" disabled={busy || preview}>{busy ? 'Saving…' : account ? 'Join and start picking' : 'Start picking'}</button>
        {preview && <p style={help}>Preview only. The button works once the league is public.</p>}
        {account && <p style={{ fontSize: '15px', textAlign: 'center' }}>Already have a Grassroots Fantasy account? <a href="/nfc/login" style={{ color: 'var(--nfc-gold)', fontWeight: 800, textDecoration: 'underline' }}>Log in</a></p>}
      </form>
    </div>
  )
}
