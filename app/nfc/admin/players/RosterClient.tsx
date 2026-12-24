'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { normName } from '@/lib/nameMatch'
import { KITS, MAX_STARS, MIN_STARS, type NfcGrade } from '@/lib/nfc/config'
import { POSITIONS, type RosterPlayer, type SignInCheck, type TeamCheck } from '@/lib/nfc/roster'

type Form = { id: string | null; name: string; association: string; team: string; positions: string[]; stars: number; named: boolean; signed_in: boolean; active: boolean }
const BLANK: Form = { id: null, name: '', association: '', team: '', positions: [], stars: MIN_STARS, named: true, signed_in: false, active: true }
const STAR_CHOICES = Array.from({ length: MAX_STARS - MIN_STARS + 1 }, (_, i) => MAX_STARS - i)
const CODES = Object.keys(KITS).sort((a, b) => KITS[a].name.localeCompare(KITS[b].name))

const box = { padding: '22px 18px', margin: '14px 0' } as const
const label = { display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 800 } as const
const tick = { display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', fontSize: '15px', fontWeight: 700 } as const
const lead = { fontSize: '15px', lineHeight: 1.6, margin: '10px 0 14px', color: '#dfe7f8' } as const
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' } as const
const red = { color: '#ffb3b3', fontWeight: 800, fontSize: '15px', lineHeight: 1.6 } as const
const gold = { color: 'var(--nfc-gold)', fontSize: '15px', lineHeight: 1.6 } as const
const small = { minHeight: '44px', padding: '0 14px', fontSize: '13px' } as const

export default function RosterClient({ grade, players, held, marketOpen }: { grade: NfcGrade; players: RosterPlayer[]; held: Record<string, number>; marketOpen: boolean }) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [sure, setSure] = useState(false)
  const [find, setFind] = useState('')
  const [form, setForm] = useState<Form | null>(null)
  const [mode, setMode] = useState<'team' | 'signins'>('team')
  const [association, setAssociation] = useState('')
  const [team, setTeam] = useState('')
  const [list, setList] = useState('')
  const [teamCheck, setTeamCheck] = useState<TeamCheck | null>(null)
  const [signCheck, setSignCheck] = useState<SignInCheck | null>(null)

  async function send(body: Record<string, unknown>, done?: string) {
    setBusy(true); setMsg(null); setSure(false)
    try {
      const r = await fetch('/api/nfc/admin/players', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grade, ...body }) })
      const j = await r.json().catch(() => null)
      if (!r.ok) { setMsg({ text: j?.error ?? 'That did not work. Try again.', bad: true }); return null }
      if (done) { setMsg({ text: done, bad: false }); router.refresh() }
      return j
    } catch { setMsg({ text: 'No connection. Reload the page to see what was saved.', bad: true }); return null } finally { setBusy(false) }
  }
  const clear = () => { setTeamCheck(null); setSignCheck(null) }

  const on = players.filter(p => p.active)
  const teamNames = [...new Set(on.map(p => p.team).filter((t): t is string => !!t))].sort()
  const key = normName(find)
  const shown = players.filter(p => !key || normName(`${p.name} ${p.team ?? ''}`).includes(key))
  const groups = teamNames.map(t => ({ name: t, rows: shown.filter(p => p.active && p.team === t) })).filter(g => g.rows.length)
  const noTeam = shown.filter(p => p.active && !p.team), off = shown.filter(p => !p.active)
  if (noTeam.length) groups.push({ name: 'No team', rows: noTeam })
  if (off.length) groups.push({ name: 'Off the market', rows: off })

  const status = <p role="status" style={{ fontSize: '16px', fontWeight: 800, lineHeight: 1.5, color: msg?.bad ? '#ffb3b3' : '#9df0b8' }}>{msg?.text}</p>

  const editor = form && (
    <form style={{ padding: '16px 0', display: 'grid', gap: '12px' }} onSubmit={async e => {
      e.preventDefault()
      if (await send({ action: 'save-player', ...form }, `${form.name.trim()} saved.`)) setForm(null)
    }}>
      <div style={grid}>
        <label style={label}>Name<input className="nfc-field" autoComplete="off" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label style={label}>Association
          <select className="nfc-field" value={form.association} onChange={e => setForm({ ...form, association: e.target.value })}><option value="">Choose</option>{CODES.map(c => <option key={c} value={c}>{KITS[c].name}</option>)}</select>
        </label>
        <label style={label}>Team<input className="nfc-field" list="nfc-teams" value={form.team} onChange={e => setForm({ ...form, team: e.target.value })} /></label>
        <label style={label}>Stars
          <select className="nfc-field" value={form.stars} onChange={e => setForm({ ...form, stars: Number(e.target.value) })}>{STAR_CHOICES.map(s => <option key={s}>{s}</option>)}</select>
        </label>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 22px' }}>
        {POSITIONS.map(p => (
          <label key={p} style={tick}><input type="checkbox" style={{ width: '22px', height: '22px' }} checked={form.positions.includes(p)}
            onChange={e => setForm({ ...form, positions: e.target.checked ? [...form.positions, p] : form.positions.filter(x => x !== p) })} />{p}</label>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 22px' }}>
        {([['named', 'Named for 2027'], ['signed_in', 'Signed in with SNZ'], ['active', 'On the market']] as const).map(([k, t]) => (
          <label key={k} style={tick}><input type="checkbox" style={{ width: '22px', height: '22px' }} checked={form[k]} onChange={e => setForm({ ...form, [k]: e.target.checked })} />{t}</label>
        ))}
      </div>
      {msg?.bad && status}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="submit" className="nfc-btn" disabled={busy}>Save player</button>
        <button type="button" className="nfc-btn nfc-btn-quiet" onClick={() => { setForm(null); setMsg(null) }}>Cancel</button>
      </div>
    </form>
  )

  const signed = on.filter(p => p.signed_in).length
  return (
    <>
      <datalist id="nfc-teams">{teamNames.map(t => <option key={t} value={t} />)}</datalist>
      <div style={{ minHeight: '26px', marginTop: '12px' }}>{status}</div>

      <section className="nfc-panel" style={box}>
        <h2>Team selection is {marketOpen ? 'open' : 'closed'}</h2>
        <p style={lead}>
          {marketOpen ? 'Managers can pick their squads, in both grades.' : 'Managers cannot pick squads yet, in either grade. Admins still can, for testing.'} The public only sees players who have signed in with SNZ: {signed} of {on.length} here so far.
        </p>
        <button type="button" className="nfc-btn nfc-btn-quiet" disabled={busy} style={sure ? { borderColor: '#ff8c8c', color: '#ffb3b3' } : undefined}
          onClick={() => (sure ? send({ action: 'market', open: !marketOpen }, `Team selection is ${marketOpen ? 'closed' : 'open'}.`) : setSure(true))}>
          {sure ? `Press again to ${marketOpen ? 'close' : 'open'}` : `${marketOpen ? 'Close' : 'Open'} team selection`}
        </button>
      </section>

      <section className="nfc-panel" style={box}>
        <h2>Paste a list</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 22px', marginTop: '10px' }}>
          {([['team', 'A 2027 team'], ['signins', 'SNZ sign-ins']] as const).map(([m, t]) => (
            <label key={m} style={tick}><input type="radio" name="mode" style={{ width: '22px', height: '22px' }} checked={mode === m} onChange={() => { setMode(m); clear() }} />{t}</label>
          ))}
        </div>
        <p style={lead}>
          {mode === 'team'
            ? 'Paste the whole team, one player a line: name, position, stars. For players already here, the name is enough. Anyone on that team now but not on your list comes off the market.'
            : 'Paste the names of players who have signed in, one a line. Nobody is signed out by this.'}
        </p>
        {mode === 'team' && (
          <div style={{ ...grid, marginBottom: '12px' }}>
            <label style={label}>Association
              <select className="nfc-field" value={association} onChange={e => { setAssociation(e.target.value); clear() }}><option value="">Choose</option>{CODES.map(c => <option key={c} value={c}>{KITS[c].name}</option>)}</select>
            </label>
            <label style={label}>Team name<input className="nfc-field" list="nfc-teams" value={team} onChange={e => { setTeam(e.target.value); clear() }} /></label>
          </div>
        )}
        <label style={{ ...label, marginBottom: '12px' }}>{mode === 'team' ? 'Players' : 'Names'}
          <textarea className="nfc-field" rows={8} spellCheck={false} style={{ padding: '12px 14px' }} placeholder={mode === 'team' ? 'First Last, IF/OF, 8' : 'First Last'}
            value={list} onChange={e => { setList(e.target.value); clear() }} />
        </label>
        <button type="button" className="nfc-btn" disabled={busy || !list.trim() || (mode === 'team' && (!association || !team.trim()))} onClick={async () => {
          const j = await send(mode === 'team' ? { action: 'check-team', association, team, list } : { action: 'check-sign-ins', list })
          if (j && mode === 'team') setTeamCheck(j.check)
          if (j && mode === 'signins') setSignCheck(j.check)
        }}>Check list</button>

        {teamCheck && (
          <div style={{ marginTop: '18px' }}>
            {teamCheck.problems.map(p => <p key={p} style={red}>{p}</p>)}
            {teamCheck.notes.map(n => <p key={n} style={gold}>{n}</p>)}
            {teamCheck.rows.length > 0 && (
              <table className="nfc-tab" style={{ margin: '10px 0 16px' }}>
                <thead><tr><th>Player</th><th>Position</th><th>Stars</th></tr></thead>
                <tbody>{teamCheck.rows.map(r => {
                  const changes = !r.was ? 'New player' : [
                    !r.was.active ? 'Back on the market' : r.was.team !== team.trim() && `From ${r.was.team ?? 'no team'}`,
                    r.was.positions.join() !== r.positions.join() && `Was ${r.was.positions.join('/')}`,
                    r.was.stars !== r.stars && `Was ${r.was.stars} stars`,
                  ].filter(Boolean).join('. ')
                  return <tr key={r.name}><td>{r.name}{changes && <span style={{ display: 'block', fontSize: '14px', color: 'var(--nfc-gold)' }}>{changes}</span>}</td><td>{r.positions.join('/')}</td><td>{r.stars}</td></tr>
                })}</tbody>
              </table>
            )}
            {teamCheck.leaving.length > 0 && <p style={{ ...gold, marginBottom: '14px' }}><b>Coming off the market:</b> {teamCheck.leaving.map(p => p.name).join(', ')}.</p>}
            {teamCheck.problems.length > 0
              ? <p style={lead}>Fix the lines in red, then check again.</p>
              : <button type="button" className="nfc-btn" disabled={busy} onClick={async () => {
                  if (await send({ action: 'save-team', association, team, list }, `${team.trim()} saved: ${teamCheck.rows.length} players.`)) { clear(); setList('') }
                }}>Save {team.trim()}, {teamCheck.rows.length} players</button>}
          </div>
        )}
        {signCheck && (
          <div style={{ marginTop: '18px' }}>
            {signCheck.unmatched.length > 0 && <p style={red}>Not found, so they will be left out: {signCheck.unmatched.join(', ')}.</p>}
            {signCheck.already > 0 && <p style={gold}>{signCheck.already} already signed in.</p>}
            {signCheck.rows.length > 0 && <>
              <p style={lead}><b>Signing in:</b> {signCheck.rows.map(p => p.name).join(', ')}.</p>
              <button type="button" className="nfc-btn" disabled={busy} onClick={async () => {
                if (await send({ action: 'save-sign-ins', list }, `${signCheck.rows.length} signed in.`)) { clear(); setList('') }
              }}>Sign in {signCheck.rows.length}</button>
            </>}
          </div>
        )}
      </section>

      <section className="nfc-panel" style={box}>
        <h2>{on.length} players</h2>
        <p style={lead}>{on.filter(p => p.named).length} named for 2027. {signed} signed in.</p>
        <label style={{ ...label, marginBottom: '12px' }}>Find a player or team<input className="nfc-field" type="search" value={find} onChange={e => setFind(e.target.value)} /></label>
        {form && form.id === null ? editor : <button type="button" className="nfc-btn nfc-btn-quiet" onClick={() => { setForm(BLANK); setMsg(null) }}>Add one player</button>}
        {!shown.length && <p style={lead}>{players.length ? 'Nobody matches that.' : 'No players in this grade yet.'}</p>}
        {groups.map(g => (
          <div key={g.name} style={{ marginTop: '26px' }}>
            <h3 className="nfc-narrow" style={{ fontSize: '20px' }}>{g.name} <span style={{ color: 'var(--nfc-dim)' }}>{g.rows.length}</span></h3>
            {g.rows.map(p => (
              <div key={p.id} style={{ borderBottom: '1px solid var(--nfc-line)', padding: '10px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <p style={{ flex: 1, minWidth: 0, fontSize: '16px', fontWeight: 800, lineHeight: 1.35 }}>
                    {p.name}
                    <span style={{ display: 'block', fontSize: '14px', fontWeight: 400, color: 'var(--nfc-dim)' }}>
                      {p.positions.join('/')}, {p.stars} stars{p.active && !p.named ? ', not named yet' : ''}{held[p.id] ? `, in ${held[p.id]} confirmed` : ''}
                    </span>
                  </p>
                  <button type="button" className="nfc-btn nfc-btn-quiet" disabled={busy} aria-pressed={p.signed_in} aria-label={`${p.name} signed in`}
                    style={{ ...small, ...(p.signed_in ? { color: '#9df0b8', borderColor: '#9df0b8' } : {}) }}
                    onClick={() => send({ action: 'signed-in', id: p.id, value: !p.signed_in }, `${p.name} is ${p.signed_in ? 'no longer signed in' : 'signed in'}.`)}>{p.signed_in ? '✓ Signed in' : 'Sign in'}</button>
                  <button type="button" className="nfc-btn nfc-btn-quiet" style={small} aria-label={`Edit ${p.name}`}
                    onClick={() => { setForm({ ...p, team: p.team ?? '' }); setMsg(null) }}>Edit</button>
                </div>
                {form?.id === p.id && editor}
              </div>
            ))}
          </div>
        ))}
      </section>
    </>
  )
}
