'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { NfcGrade } from '@/lib/nfc/config'
import { blocked, CAPTAIN, VICE, type Picks } from '@/lib/nfc/captains'
import { dayName } from '@/lib/nfc/window'

type Row = { day: number; closes: string; locked: boolean; players: { id: string; name: string }[] }

/* One Captain and Vice Captain a day. Every choice saves straight away. */
export default function Captains({ grade, rows, saved, readOnly }: { grade: NfcGrade; rows: Row[]; saved: Picks; readOnly: boolean }) {
  const router = useRouter()
  const [picks, setPicks] = useState(saved)
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  async function choose(day: number, band: 'c' | 'v', id: string) {
    const next = { ...picks, [day]: { ...picks[day], [band]: id || undefined } }
    setPicks(next); setBusy(true); setMsg(null)
    try {
      const open = Object.fromEntries(rows.filter(r => !r.locked).map(r => [r.day, next[r.day] ?? {}]))
      const r = await fetch('/api/nfc/captains', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grade, picks: open }) })
      if (r.ok) { setMsg({ text: 'Saved', bad: false }); router.refresh() }   // the squad above needs to know who has an armband
      else { setPicks(picks); setMsg({ text: (await r.json().catch(() => null))?.error ?? 'That did not save. Try again.', bad: true }); if (r.status === 423) router.refresh() }
    } catch { setPicks(picks); setMsg({ text: 'No connection. That did not save.', bad: true }) }
    setBusy(false)
  }

  return (
    <section id="captains" className="nfc-panel" style={{ marginTop: '14px', padding: '20px 16px' }}>
      <h2>Captain for the Day</h2>
      <p style={{ fontSize: '15px', lineHeight: 1.55, margin: '10px 0 0', color: '#dfe7f8' }}>
        Your Captain scores {CAPTAIN}× for that day and your Vice Captain {VICE}×. In the tournament, each player can be Captain once and Vice Captain once, on different days. Choose any day up to its first pitch. To transfer a Captain or Vice Captain out, change them here first.
      </p>
      <p role="status" style={{ minHeight: '24px', marginTop: '8px', fontSize: '15px', fontWeight: 800, color: msg?.bad ? '#ffb3b3' : '#9df0b8' }}>{msg?.text}</p>
      {rows.map(({ day, closes, locked, players }) => (
        <div key={day} style={{ padding: '14px 0', borderTop: '1px solid var(--nfc-line)' }}>
          <p style={{ fontSize: '16px', fontWeight: 800, marginBottom: '8px' }}>
            {dayName(day)} <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--nfc-dim)' }}>{locked ? 'Locked' : `Closes ${closes}`}</span>
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {([['c', 'Captain', CAPTAIN], ['v', 'Vice Captain', VICE]] as const).map(([band, title, times]) => {
              const id = picks[day]?.[band] ?? ''
              return (
                <label key={band} style={{ display: 'grid', gap: '5px', fontSize: '14px', fontWeight: 800, minWidth: 0 }}>
                  <span>{title} <span style={{ color: 'var(--nfc-gold)' }}>{times}×</span></span>
                  {locked || readOnly
                    ? <span style={{ fontSize: '16px', lineHeight: 1.4 }}>{players.find(p => p.id === id)?.name ?? 'None'}</span>
                    : <select className="nfc-field" style={{ padding: '0 8px' }} aria-label={`${dayName(day)} ${title}`} value={id} disabled={busy} onChange={e => choose(day, band, e.target.value)}>
                        <option value="">{id ? 'None' : 'Choose'}</option>
                        {players.map(p => {
                          const at = p.id === id ? null : blocked(picks, day, band, p.id)
                          return <option key={p.id} value={p.id} disabled={!!at}>{p.name}{at ? ` (${dayName(at.day).slice(0, 3)} ${at.band})` : ''}</option>
                        })}
                      </select>}
                </label>
              )
            })}
          </div>
        </div>
      ))}
    </section>
  )
}
