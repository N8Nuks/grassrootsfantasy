'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { NfcGrade } from '@/lib/nfc/config'
import { showPoints, STAT_COLS } from '@/lib/nfc/scoring'
import { dayName, type NfcDay } from '@/lib/nfc/window'

type Game = { id: string; day: number; game_no: number; team_a: string; team_b: string; players: number }
type Check = { rows: { id: string; name: string; team: string; points: number }[]; unmatched: string[]; warnings: string[] }

const TZ = 'Pacific/Auckland'
const show = (iso: string) => new Date(iso).toLocaleString('en-NZ', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
/* The time box always means New Zealand time, whatever the device is set to */
const toBox = (iso: string) => new Date(iso).toLocaleString('sv-SE', { timeZone: TZ }).slice(0, 16).replace(' ', 'T')
const fromBox = (v: string) => {
  const asUtc = Date.parse(`${v}:00Z`)
  const offset = Date.parse(`${toBox(new Date(asUtc).toISOString())}:00Z`) - asUtc
  return new Date(asUtc - offset).toISOString()
}

export default function AdminClient({ grade, days, games, teams, canReset }: { grade: NfcGrade; days: NfcDay[]; games: Game[]; teams: string[]; canReset: boolean }) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [times, setTimes] = useState<Record<number, string>>({})
  const [day, setDay] = useState(() => days.find(d => !d.confirmed_at)?.day ?? 4)
  const [no, setNo] = useState('1')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [csv, setCsv] = useState('')
  const [check, setCheck] = useState<Check | null>(null)
  const [sure, setSure] = useState('')   // which button is waiting for a second press

  async function send(body: Record<string, unknown>, done?: string) {
    setBusy(true); setMsg(null); setSure('')
    try {
      const r = await fetch('/api/nfc/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grade, ...body }) })
      const j = await r.json().catch(() => null)
      if (!r.ok) { setMsg({ text: j?.error ?? 'That did not work. Try again.', bad: true }); return null }
      if (done) { setMsg({ text: done, bad: false }); router.refresh() }
      return j
    } catch { setMsg({ text: 'No connection. Nothing was changed.', bad: true }); return null } finally { setBusy(false) }
  }
  const game = { day, game_no: Number(no), team_a: a, team_b: b, csv }
  const existing = games.find(g => g.day === day && g.game_no === Number(no))
  async function save() {
    if (await send({ action: 'save-game', ...game }, `${dayName(day)} game ${no} loaded. Scores are updated.`)) { setCheck(null); setCsv(''); setNo(String(Number(no) + 1)) }
  }
  // Changing anything means the check has to be done again
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); setCheck(null) }
  const twice = (key: string, label: string, act: () => void) => (
    <button type="button" className="nfc-btn nfc-btn-quiet" disabled={busy} style={sure === key ? { borderColor: '#ff8c8c', color: '#ffb3b3' } : undefined}
      onClick={() => (sure === key ? act() : setSure(key))}>{sure === key ? `Press again to ${label.toLowerCase()}` : label}</button>
  )
  const box = { padding: '22px 18px', margin: '14px 0' } as const
  const label = { display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 800 } as const

  return (
    <>
      <p role="status" style={{ minHeight: '26px', marginTop: '12px', fontSize: '16px', fontWeight: 800, color: msg?.bad ? '#ffb3b3' : '#9df0b8' }}>{msg?.text}</p>

      <section className="nfc-panel" style={box}>
        <h2>Days</h2>
        <p style={{ fontSize: '15px', lineHeight: 1.6, margin: '10px 0 4px', color: '#dfe7f8' }}>
          Squads lock at first pitch. Press Games finished after the last game. On Thursday and Friday that opens the transfer window. Confirm a day once its scores are final.
        </p>
        {days.map(d => {
          const n = games.filter(g => g.day === d.day).length
          return (
            <div key={d.day} style={{ padding: '16px 0', borderTop: '1px solid var(--nfc-line)', display: 'grid', gap: '10px' }}>
              <p style={{ fontSize: '17px', fontWeight: 800 }}>
                {dayName(d.day)}
                <span style={{ display: 'block', fontSize: '14px', fontWeight: 400, color: 'var(--nfc-dim)' }}>
                  First pitch {show(d.lock_at)}. {n} {n === 1 ? 'game' : 'games'} loaded. {d.confirmed_at ? 'Confirmed.' : d.finished_at ? 'Games finished, scores provisional.' : ''}
                </span>
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {!d.finished_at
                  ? <button type="button" className="nfc-btn" disabled={busy} onClick={() => send({ action: 'finish', day: d.day }, `${dayName(d.day)}'s games are finished.`)}>Games finished</button>
                  : !d.confirmed_at && <>
                      <button type="button" className="nfc-btn" disabled={busy} onClick={() => send({ action: 'confirm', day: d.day }, `${dayName(d.day)} is confirmed.`)}>Confirm {dayName(d.day)}</button>
                      {twice(`f${d.day}`, 'Undo games finished', () => send({ action: 'finish', day: d.day, undo: true }, `${dayName(d.day)} is open again.`))}
                    </>}
                {d.confirmed_at && twice(`c${d.day}`, 'Undo confirm', () => send({ action: 'confirm', day: d.day, undo: true }, `${dayName(d.day)} is provisional again.`))}
              </div>
              {!d.finished_at && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <input className="nfc-field" type="datetime-local" aria-label={`${dayName(d.day)} first pitch, New Zealand time`} style={{ width: 'auto', colorScheme: 'dark' }}
                    value={times[d.day] ?? toBox(d.lock_at)} onChange={e => setTimes({ ...times, [d.day]: e.target.value })} />
                  <button type="button" className="nfc-btn nfc-btn-quiet" disabled={busy || !times[d.day] || times[d.day] === toBox(d.lock_at)}
                    onClick={() => send({ action: 'first-pitch', day: d.day, lock_at: fromBox(times[d.day]) }, `${dayName(d.day)} first pitch changed.`)}>Save time</button>
                </div>
              )}
            </div>
          )
        })}
      </section>

      <section className="nfc-panel" style={box}>
        <h2>Load a game</h2>
        <p style={{ fontSize: '15px', lineHeight: 1.6, margin: '10px 0 14px', color: '#dfe7f8' }}>
          Give each of the day&apos;s games its own number. Loading the same number again replaces that game.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          <label style={label}>Day
            <select className="nfc-field" value={day} onChange={e => edit(setDay)(Number(e.target.value))}>{days.map(d => <option key={d.day} value={d.day}>{dayName(d.day)}</option>)}</select>
          </label>
          <label style={label}>Game number
            <input className="nfc-field" inputMode="numeric" value={no} onChange={e => edit(setNo)(e.target.value)} />
          </label>
          <label style={label}>Team
            <select className="nfc-field" value={a} onChange={e => edit(setA)(e.target.value)}><option value="">Choose</option>{teams.map(t => <option key={t}>{t}</option>)}</select>
          </label>
          <label style={label}>Against
            <select className="nfc-field" value={b} onChange={e => edit(setB)(e.target.value)}><option value="">Choose</option>{teams.filter(t => t !== a).map(t => <option key={t}>{t}</option>)}</select>
          </label>
        </div>
        <label style={{ ...label, marginTop: '14px' }}>Stats, both teams
          <textarea className="nfc-field" rows={8} spellCheck={false} style={{ padding: '12px 14px', fontFamily: 'monospace', fontSize: '14px' }}
            placeholder={`player,gp,${STAT_COLS.join(',')}`} value={csv} onChange={e => edit(setCsv)(e.target.value)} />
        </label>
        <label style={{ ...label, margin: '12px 0' }}>Or choose a CSV file
          <input type="file" accept=".csv,.txt,.tsv" onChange={async e => { const f = e.target.files?.[0]; if (f) edit(setCsv)(await f.text()) }} />
        </label>
        <button type="button" className="nfc-btn" disabled={busy || !a || !b || !csv.trim()} onClick={async () => setCheck(await send({ action: 'check-game', ...game }))}>Check game</button>

        {check && (
          <div style={{ marginTop: '18px' }}>
            {check.unmatched.length > 0 && <p style={{ color: '#ffb3b3', fontWeight: 800, fontSize: '15px', lineHeight: 1.6 }}>Not on either team, so they will be left out: {check.unmatched.join(', ')}.</p>}
            {check.warnings.map(w => <p key={w} style={{ color: 'var(--nfc-gold)', fontSize: '15px', lineHeight: 1.6 }}>{w}</p>)}
            <table className="nfc-tab" style={{ margin: '10px 0 16px' }}>
              <thead><tr><th>Player</th><th style={{ textAlign: 'left' }}>Team</th><th>Points</th></tr></thead>
              <tbody>{check.rows.map(r => <tr key={r.id}><td>{r.name}</td><td>{r.team}</td><td>{showPoints(r.points)}</td></tr>)}</tbody>
            </table>
            <button type="button" className="nfc-btn" disabled={busy} onClick={save}>{existing ? `Replace ${dayName(day)} game ${no}` : `Save ${dayName(day)} game ${no}`}</button>
          </div>
        )}
      </section>

      {games.length > 0 && (
        <section className="nfc-panel" style={box}>
          <h2>Games loaded</h2>
          {games.map(g => (
            <div key={g.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '12px 0', borderBottom: '1px solid var(--nfc-line)' }}>
              <p style={{ fontSize: '15px' }}><b>{dayName(g.day)} game {g.game_no}</b><br />{g.team_a} v {g.team_b}, {g.players} players</p>
              {!days.find(d => d.day === g.day)?.confirmed_at && twice(g.id, 'Delete game', () => send({ action: 'delete-game', day: g.day, game_no: g.game_no }, 'Game deleted.'))}
            </div>
          ))}
        </section>
      )}

      {canReset && (
        <section className="nfc-panel" style={box}>
          <h2>Clear the test</h2>
          <p style={{ fontSize: '15px', lineHeight: 1.6, margin: '10px 0 14px', color: '#dfe7f8' }}>
            Deletes every loaded game and confirmed team in this grade, and puts the days back to February. This section disappears once the NFC is public.
          </p>
          {twice('reset', 'Clear all test data', () => send({ action: 'reset' }, 'Test data cleared.'))}
        </section>
      )}
    </>
  )
}
