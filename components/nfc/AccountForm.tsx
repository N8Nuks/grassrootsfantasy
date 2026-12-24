'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { RESET_FROM } from '@/lib/nfc/config'

const TITLE = { login: 'Log in', forgot: 'Reset your password', reset: 'New password' }
const link = { color: 'var(--nfc-gold)', fontWeight: 800, textDecoration: 'underline' } as const
const lead = { fontSize: '16px', lineHeight: 1.6 } as const
const label = { display: 'grid', gap: '7px', fontSize: '15px', fontWeight: 800 } as const

/* Log in, ask for a reset link, set a new password: the NFC's own copies, so
   nobody in this league is sent through an NFSPL page. Same GF accounts. */
export default function AccountForm({ mode }: { mode: 'login' | 'forgot' | 'reset' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [link_, setLink] = useState<'checking' | 'ok' | 'bad'>(mode === 'reset' ? 'checking' : 'ok')

  useEffect(() => {
    if (mode !== 'reset') return
    try { localStorage.removeItem(RESET_FROM) } catch { /* ignore */ }
    const auth = createClient().auth
    const hash = new URLSearchParams(window.location.search).get('token_hash')
    if (hash) { auth.verifyOtp({ token_hash: hash, type: 'recovery' }).then(({ error: e }) => setLink(e ? 'bad' : 'ok')); return }
    auth.getSession().then(({ data }) => setLink(data.session ? 'ok' : 'bad'))
    const { data } = auth.onAuthStateChange((_, session) => { if (session) setLink('ok') })
    return () => data.subscription.unsubscribe()
  }, [mode])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (mode === 'reset' && password.length < 8) { setError('Your password needs at least 8 characters.'); return }
    if (mode === 'reset' && password !== again) { setError("Those passwords don't match."); return }
    setBusy(true)
    try {
      const auth = createClient().auth
      const { error: e2 } = mode === 'login' ? await auth.signInWithPassword({ email: email.trim(), password })
        : mode === 'forgot' ? await auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` })
        : await auth.updateUser({ password })
      if (e2) { setError(/invalid login/i.test(e2.message) ? "That email and password don't match an account." : e2.message); setBusy(false); return }
      if (mode === 'login') { window.location.href = '/nfc/team'; return }
      // The email link opens the site's one reset page; this sends them back here from it
      if (mode === 'forgot') try { localStorage.setItem(RESET_FROM, 'nfc') } catch { /* ignore */ }
      setDone(true)
    } catch { setError('No connection. Check your internet and try again.') }
    setBusy(false)
  }

  return (
    <div style={{ maxWidth: '520px', margin: '0 auto', padding: '34px 0' }}>
      <h1 style={{ marginBottom: '22px' }}>{TITLE[mode]}</h1>
      <form onSubmit={submit} className="nfc-panel" style={{ padding: '24px 20px', display: 'grid', gap: '20px' }}>
        {link_ === 'checking' ? <p style={lead}>Checking your link…</p>
        : link_ === 'bad' ? <p style={lead}>This link has expired or was already used. <a href="/nfc/forgot-password" style={link}>Send a new one</a></p>
        : done ? (mode === 'forgot'
            ? <p style={lead}>If {email.trim()} has an account, a reset link is on its way. It works for one hour. Check your spam folder too.</p>
            : <><p style={lead}>Your password is changed.</p><a className="nfc-btn" href="/nfc/team">Go to my squad</a></>)
        : <>
          {mode !== 'reset' && <label style={label}>Email<input className="nfc-field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>}
          {mode !== 'forgot' && <label style={label}>{mode === 'reset' ? 'New password, at least 8 characters' : 'Password'}
            <input className="nfc-field" type="password" autoComplete={mode === 'reset' ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} /></label>}
          {mode === 'reset' && <label style={label}>Password again<input className="nfc-field" type="password" autoComplete="new-password" required value={again} onChange={e => setAgain(e.target.value)} /></label>}
          {error && <p role="alert" style={{ color: '#ffb3b3', fontWeight: 700, fontSize: '15px', lineHeight: 1.5 }}>{error}</p>}
          <button className="nfc-btn" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Log in' : mode === 'forgot' ? 'Send reset link' : 'Save new password'}</button>
          {mode === 'login' && <p style={{ fontSize: '15px', lineHeight: 2 }}><a href="/nfc/forgot-password" style={link}>Forgot your password?</a><br />New here? <a href="/nfc/join" style={link}>Join the NFC</a></p>}
        </>}
      </form>
    </div>
  )
}
