'use client'
import { useState } from 'react'
import { ASSOCIATIONS } from '@/lib/nfc/config'

export default function EnterForm() {
  const [name, setName] = useState('')
  const [team, setTeam] = useState('')
  const [assoc, setAssoc] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const r = await fetch('/api/nfc/manager', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ real_name: name, team_name: team, association: assoc }) })
      if (r.ok) { window.location.reload(); return }
      setError((await r.json().catch(() => null))?.error ?? 'Something went wrong. Try again.')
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
          <input id="nfc-real" className="nfc-field" autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
          <p style={help}>First and last name. It shows beside your team on the ladder.</p>
        </div>
        <div>
          <label htmlFor="nfc-team" style={label}>Team name</label>
          <input id="nfc-team" className="nfc-field" required minLength={3} maxLength={30} value={team} onChange={e => setTeam(e.target.value)} />
        </div>
        <div>
          <label htmlFor="nfc-assoc" style={label}>Association you play for</label>
          <select id="nfc-assoc" className="nfc-field" required value={assoc} onChange={e => setAssoc(e.target.value)}>
            <option value="" disabled>Choose one</option>
            {ASSOCIATIONS.map(a => <option key={a}>{a}</option>)}
          </select>
          <p style={help}>It doesn&apos;t have to be at the tournament.</p>
        </div>
        {error && <p role="alert" style={{ color: '#ffb3b3', fontWeight: 700, fontSize: '15px' }}>{error}</p>}
        <button className="nfc-btn" disabled={busy}>{busy ? 'Saving…' : 'Start picking'}</button>
      </form>
    </div>
  )
}
