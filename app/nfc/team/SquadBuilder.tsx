'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PointerEvent as ReactPointerEvent } from 'react'
import NfcCard, { kitVars } from '@/components/nfc/NfcCard'
import { kitOf, SLOTS, STAR_CAP, type NfcGrade } from '@/lib/nfc/config'
import { eligible, emptySlots, maxForSlot, slotDef, starsUsed, type NfcPlayer, type Squad } from '@/lib/nfc/squad'
import { armbandFirst } from '@/lib/nfc/captains'
import { splitName } from '@/lib/names'
import { newPlayers, transfersAllowed } from '@/lib/nfc/window'

/* Field on the left two-thirds, every player on the right third — the same
   layout as the NFSPL Field view. Tap a spot: players who fit it, and who you
   can afford, light up. Then tap a name, or drag it onto the spot. */

const SPOTS: Record<string, [number, number]> = {
  OF2: [50, 11], OF1: [17, 20], OF3: [83, 20], IF2: [32, 38], IF3: [68, 38], IF1: [13, 56], IF4: [87, 56],
  P1: [38, 57], P2: [62, 57], C: [50, 87], DP: [83, 87],
}
/* The last squad saved in this visit. Going back to this page shows it as it was
   first loaded, so a newer save has to win. */
const latest = new Map<string, { squad: Squad; at: string }>()

const BENCH = SLOTS.filter(s => !s.live)
const last = (p: NfcPlayer) => splitName(p.name).last || p.name
const same = (a: Squad, b: Squad | null) => !!b && SLOTS.every(s => (a[s.slot] ?? '') === (b[s.slot] ?? ''))

export default function SquadBuilder({ grade, players, draft: loaded, savedAt, confirmed: initialConfirmed, base, armbands, day, lockAt, lockDay, readOnly, readOnlyNote }: {
  grade: NfcGrade; players: NfcPlayer[]; draft: Squad; savedAt: string | null; confirmed: Squad | null
  base: Squad | null; armbands: Record<string, string>; day: number; lockAt: string | null; lockDay: string; readOnly: boolean; readOnlyNote: string
}) {
  const router = useRouter()
  const byId = useMemo(() => new Map(players.map(p => [p.id, p])), [players])
  const visit = `${grade}-${day}`
  const [draft] = useState(() => { const l = latest.get(visit); return l && (!savedAt || Date.parse(l.at) > Date.parse(savedAt)) ? l.squad : loaded })
  // A player taken off the market since the last save leaves an empty spot
  const [squad, setSquad] = useState<Squad>(() => Object.fromEntries(Object.entries(draft).filter(([, id]) => byId.has(id))))
  const [confirmed, setConfirmed] = useState(initialConfirmed)
  const [sel, setSel] = useState<string | null>(null)
  const [open, setOpen] = useState<NfcPlayer | null>(null)
  const [q, setQ] = useState('')
  const [assoc, setAssoc] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [ghost, setGhost] = useState<string | null>(null)   // the player being dragged
  const at = useRef({ x: 0, y: 0 })
  const ghostEl = useRef<HTMLDivElement | null>(null)

  // Two players can share a surname (Enoka, Evans, Wildbore): add the initial
  const shared = useMemo(() => {
    const n = new Map<string, number>()
    for (const p of players) n.set(last(p), (n.get(last(p)) ?? 0) + 1)
    return n
  }, [players])
  const tag = (p: NfcPlayer) => ((shared.get(last(p)) ?? 0) > 1 ? `${p.name[0]} ${last(p)}` : last(p))

  // A player with an armband still to use has to give it up before leaving
  const holds = (id: string | undefined) => (id && armbands[id] && byId.has(id) ? armbandFirst(byId.get(id)!.name, armbands[id]) : null)

  const used = starsUsed(squad, byId)
  const empty = emptySlots(squad)
  const filled = SLOTS.length - empty.length
  const slotOf = useMemo(() => new Map(Object.entries(squad).map(([s, id]) => [id, s])), [squad])
  const nextMax = empty.length ? maxForSlot(empty[0].slot, squad, byId) : 0
  const isConfirmed = same(squad, confirmed)
  // Overnight only: a team that has already played can bring in one new player
  const limited = day > 1 && !!base
  const allowed = transfersAllowed(day)
  const usedTransfers = base ? newPlayers(squad, base).length : 0
  const closes = lockAt ? new Date(lockAt).toLocaleTimeString('en-NZ', { timeZone: 'Pacific/Auckland', hour: 'numeric', minute: '2-digit' }) : ''

  /* Saves run one at a time, in order, so a slow early save can't land on top
     of a later one. */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const save = useCallback((s: Squad, confirm: boolean) => {
    const run = queue.current.then(async () => {
      setSaving('saving')
      try {
        const r = await fetch('/api/nfc/squad', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grade, squad: s, confirm }) })
        if (r.ok) {
          latest.set(visit, { squad: s, at: (await r.json()).at })
          setSaving('saved'); if (confirm) { setConfirmed(s); setNote(''); router.refresh() }
          return
        }
        setNote((await r.json().catch(() => null))?.error ?? 'Your squad did not save. Try again.')
      } catch { setNote('No connection. Your last change is not saved yet.') }
      setSaving('error')
    })
    queue.current = run
    return run
  }, [grade, router, visit])

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unsaved = useRef<Squad | null>(null)
  // Leaving the page before the last change has gone sends it now
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (unsaved.current) save(unsaved.current, false) }, [save])
  function change(next: Squad) {
    setSquad(next)
    if (timer.current) clearTimeout(timer.current)
    unsaved.current = next
    timer.current = setTimeout(() => { unsaved.current = null; save(next, false) }, 700)
  }
  function confirmTeam() {
    if (timer.current) clearTimeout(timer.current)
    unsaved.current = null
    save(squad, true)
  }

  /* Why this player can't go in this spot, or null if they can. A player
     already in the squad moves, and trades places if the spot is taken. */
  function blocked(p: NfcPlayer, slot: string): string | null {
    if (!eligible(slot, p.positions)) return `${tag(p)} can't play ${slotDef(slot)?.label}.`
    const from = slotOf.get(p.id)
    if (from) {
      const other = squad[slot] ? byId.get(squad[slot]) : null
      return other && from !== slot && !eligible(from, other.positions) ? `${tag(other)} can't take ${tag(p)}'s spot.` : null
    }
    const held = holds(squad[slot])
    if (held) return held
    if (limited && base && !Object.values(base).includes(p.id)) {
      const rest = { ...squad }
      delete rest[slot]
      if (newPlayers(rest, base).length >= allowed) return `You have used tonight's ${allowed === 1 ? 'transfer' : `${allowed} transfers`}.`
    }
    const max = maxForSlot(slot, squad, byId)
    return p.stars > max ? `${tag(p)} costs ${p.stars} stars. You can spend up to ${max} here.` : null
  }
  function place(p: NfcPlayer, slot: string) {
    if (readOnly) return
    const why = blocked(p, slot)
    if (why) { setNote(why); return }
    const next = { ...squad }
    const from = slotOf.get(p.id)
    if (from === slot) { setSel(null); return }
    if (from) { if (squad[slot]) next[from] = squad[slot]; else delete next[from] }
    next[slot] = p.id
    setNote(''); setSel(null); setOpen(null)
    change(next)
  }
  function clear(slot: string) {
    const held = holds(squad[slot])
    if (held) { setNote(held); setOpen(null); return }
    const next = { ...squad }
    delete next[slot]
    setSel(null); setOpen(null); setNote('')
    change(next)
  }

  // Drag: sideways pulls the name out; up and down still scrolls the list
  const justDragged = useRef(false)
  const stopDrag = useRef<(() => void) | null>(null)
  useEffect(() => () => stopDrag.current?.(), [])
  function startDrag(p: NfcPlayer, e: ReactPointerEvent) {
    if (readOnly || (e.pointerType === 'mouse' && e.button !== 0)) return
    stopDrag.current?.()
    const sx = e.clientX, sy = e.clientY
    let moved = false
    justDragged.current = false
    const move = (ev: PointerEvent) => {
      // The label follows the finger directly; only picking it up redraws the page
      at.current = { x: ev.clientX, y: ev.clientY }
      if (ghostEl.current) { ghostEl.current.style.left = `${ev.clientX}px`; ghostEl.current.style.top = `${ev.clientY}px` }
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { moved = true; setGhost(p.id) }
    }
    const stop = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', stop)
      stopDrag.current = null
      setGhost(null)
    }
    const up = (ev: PointerEvent) => {
      stop()
      if (!moved) return
      justDragged.current = true
      const slot = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]')?.getAttribute('data-slot')
      if (slot) place(p, slot)
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', stop)
    stopDrag.current = stop
  }
  function tapName(p: NfcPlayer) {
    if (justDragged.current) { justDragged.current = false; return }
    if (sel) place(p, sel); else setOpen(p)
  }

  const assocs = [...new Set(players.map(p => p.association))].sort((a, b) => kitOf(a).name.localeCompare(kitOf(b).name))
  const list = players
    .filter(p => (!assoc || p.association === assoc) && p.name.toLowerCase().includes(q.trim().toLowerCase()) && (!sel || eligible(sel, p.positions)))
    .map(p => ({ p, ok: !sel || !blocked(p, sel) }))
    .sort((a, b) => Number(b.ok) - Number(a.ok))
  const dragged = ghost ? byId.get(ghost) : null

  function spot(slot: string, label: string, at?: [number, number]) {
    const p = squad[slot] ? byId.get(squad[slot]) : undefined
    const target = !!dragged && !blocked(dragged, slot)
    return (
      <button key={slot} type="button" data-slot={slot} aria-pressed={sel === slot}
        aria-label={`${label}, ${p ? `${p.name}, ${p.stars} stars` : 'empty'}`}
        className={`nfc-spot${p ? ' full' : ''}${sel === slot || target ? ' on' : ''}${dragged && !target ? ' off' : ''}`}
        style={{ ...(p ? kitVars(p.association) : {}), ...(at ? { left: `${at[0]}%`, top: `${at[1]}%` } : {}) }}
        onClick={() => { setNote(''); if (readOnly) { if (p) setOpen(p) } else setSel(s => (s === slot ? null : slot)) }}>
        <span className="l">{label}</span>
        {p && <span className={`n nfc-narrow${tag(p).length > 9 ? ' long' : tag(p).length > 6 ? ' mid' : ''}`}>{tag(p)}</span>}
        {p && <span className="s">★{p.stars}</span>}
      </button>
    )
  }

  const selPlayer = sel && squad[sel] ? byId.get(squad[sel]) : null
  const held = !readOnly && sel ? holds(squad[sel]) : null
  const hint = readOnly ? readOnlyNote
    : held || note || (sel ? `${slotDef(sel)?.label}: tap a lit name. Up to ${maxForSlot(sel, squad, byId)} stars.` : 'Tap a spot to fill it. Tap a name to see their card.')
  // From a card: the first empty spot this player fits, live spots first
  const openSlot = open ? empty.find(s => !blocked(open, s.slot)) : null

  return (
    <div style={{ marginTop: '12px' }}>
      <div className="nfc-panel nfc-bar">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', marginBottom: '9px' }}>
          <p><span className="nfc-wide" style={{ fontSize: '32px', color: 'var(--nfc-gold)' }}>★ {STAR_CAP - used}</span> <span className="nfc-narrow" style={{ fontSize: '18px' }}>stars left</span></p>
          <p style={{ fontSize: '14px', fontWeight: 800, textAlign: 'right', lineHeight: 1.35 }}>
            {filled} of {SLOTS.length} picked
            {empty.length > 0 && <><br /><span style={{ color: 'var(--nfc-dim)' }}>Next player: up to {nextMax}</span></>}
          </p>
        </div>
        <div className="nfc-track" aria-hidden="true"><i style={{ width: `${Math.max(0, STAR_CAP - used)}%` }} /></div>
      </div>

      {!readOnly && day > 1 && (
        <p className="nfc-panel" style={{ padding: '13px 14px', marginTop: '8px', fontSize: '15px', lineHeight: 1.5, borderColor: '#ffd84a80' }}>
          <b style={{ color: 'var(--nfc-gold)' }}>Your team for {lockDay}.</b> Changes close at {closes}.{' '}
          {!base ? 'Pick any 16. You score from this day on.'
            : usedTransfers >= allowed ? `You have used tonight's ${allowed === 1 ? 'transfer' : `${allowed} transfers`}.`
            : usedTransfers ? `${allowed - usedTransfers} transfer left tonight.`
            : `You can make ${allowed === 1 ? 'one transfer' : `up to ${allowed} transfers`} tonight. Each one is a player out and a player in.`}
        </p>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', minHeight: '52px' }}>
        <p role="status" style={{ fontSize: '14px', fontWeight: 800, color: held || note ? '#ffb3b3' : '#dfe7f8' }}>{hint}</p>
        {held && <a href="#captains" className="nfc-btn nfc-btn-quiet" style={{ flex: 'none', minHeight: '44px', padding: '0 14px', fontSize: '14px' }}>Captains</a>}
        {selPlayer && sel && !readOnly && !held && (
          <button type="button" onClick={() => clear(sel)} style={{ flex: 'none', minHeight: '40px', padding: '0 14px', borderRadius: '9px', fontSize: '14px', fontWeight: 800, color: '#ffb3b3', border: '1px solid #ff8c8c', cursor: 'pointer' }}>Take out {tag(selPlayer)}</button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
        <input className="nfc-field" type="search" placeholder="Search by name" aria-label="Search by name" value={q} onChange={e => setQ(e.target.value)} />
        <select className="nfc-field" aria-label="Association" value={assoc} onChange={e => setAssoc(e.target.value)}>
          <option value="">All associations</option>
          {assocs.map(a => <option key={a} value={a}>{kitOf(a).name}</option>)}
        </select>
      </div>

      <div className="nfc-build">
        <div style={{ minWidth: 0 }}>
          <div className="nfc-turf">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M50 92 L14 58 Q50 14 86 58 Z" fill="#7d4322" />
              <path d="M50 80 L27 58 L50 37 L73 58 Z" fill="#1c6a35" />
              <path d="M50 90 L0 42 M50 90 L100 42" stroke="#ffffffb0" strokeWidth=".7" fill="none" />
              <ellipse cx="50" cy="59" rx="7" ry="5.4" fill="#7d4322" />
              <ellipse cx="50" cy="88" rx="12" ry="9" fill="#7d4322" />
            </svg>
            {SLOTS.filter(s => s.live).map(s => spot(s.slot, s.label, SPOTS[s.slot]))}
          </div>
        </div>

        <div className="nfc-market">
          <div className="nfc-panel">
            <p className="nfc-narrow" style={{ fontSize: '15px', padding: '10px 8px 8px' }}>{sel ? `${slotDef(sel)?.label} options` : 'Players'} ({list.length})</p>
            <div className="nfc-list" key={sel ?? 'all'}>
              {list.map(({ p, ok }) => (
                <button key={p.id} type="button" disabled={!ok} className={`nfc-name${sel && ok ? ' lit' : ''}${slotOf.has(p.id) ? ' in' : ''}`} style={kitVars(p.association)}
                  onPointerDown={e => startDrag(p, e)} onClick={() => tapName(p)}
                  aria-label={`${p.name}, ${kitOf(p.association).name}, ${p.positions.join(' and ')}, ${p.stars} stars${slotOf.has(p.id) ? ', in your squad' : ''}`}>
                  <span style={{ display: 'block', fontSize: '11px', lineHeight: 1.2, color: 'var(--nfc-dim)' }}>{splitName(p.name).last ? splitName(p.name).first : ''}</span>
                  <span className="n nfc-narrow">{last(p)}</span>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: '4px', fontSize: '12px', lineHeight: 1.2, fontWeight: 800 }}>
                    <span style={{ color: 'var(--nfc-dim)' }}>{p.positions.join('/')}</span><span style={{ color: 'var(--nfc-gold)' }}>★{p.stars}</span>
                  </span>
                </button>
              ))}
              {!list.length && <p style={{ fontSize: '14px', padding: '8px 4px' }}>No players match.</p>}
            </div>
          </div>
        </div>
      </div>

      <p className="nfc-narrow" style={{ fontSize: '17px', margin: '12px 0 7px' }}>Bench, any position. They score too.</p>
      <div className="nfc-row">{BENCH.map(s => spot(s.slot, s.label))}</div>

      {!readOnly && (
        <div className="nfc-panel" style={{ marginTop: '12px', padding: '18px', textAlign: 'center' }}>
          <button type="button" className="nfc-btn" style={{ width: '100%', maxWidth: '380px' }} disabled={empty.length > 0 || isConfirmed || saving === 'saving'} onClick={confirmTeam}>
            {isConfirmed ? 'Team confirmed' : empty.length ? `${empty.length} ${empty.length === 1 ? 'spot' : 'spots'} to fill` : 'Confirm team'}
          </button>
          <p style={{ fontSize: '14px', lineHeight: 1.5, marginTop: '11px', color: '#dfe7f8' }}>
            {isConfirmed ? `This team plays on ${lockDay}. All 16 score. You can change it until first pitch at ${closes}. Now choose your Captain for the Day below.`
              : empty.length ? `Still empty: ${empty.map(s => s.label).join(', ')}.`
              : 'All 16 spots are filled.'}
            {confirmed && !isConfirmed && ' Your last confirmed team plays unless you confirm these changes.'}
          </p>
          <p role="status" style={{ fontSize: '13px', marginTop: '6px', color: 'var(--nfc-dim)', minHeight: '18px' }}>
            {saving === 'saving' ? 'Saving…' : saving === 'saved' ? 'Changes saved' : saving === 'error' ? 'Not saved' : ''}
          </p>
        </div>
      )}

      {open && (
        <div className="nfc-modal" role="dialog" aria-modal="true" aria-label={open.name} onClick={() => setOpen(null)}>
          <div style={{ display: 'grid', justifyItems: 'center', gap: '16px', margin: 'auto' }} onClick={e => e.stopPropagation()}>
            <NfcCard name={open.name} association={open.association} positions={open.positions} stars={open.stars} width={280} />
            {!readOnly && holds(open.id) && slotOf.has(open.id) && <p style={{ maxWidth: '300px', textAlign: 'center', fontSize: '15px', lineHeight: 1.5 }}>{holds(open.id)}</p>}
            {!readOnly && (slotOf.has(open.id) && holds(open.id)
              ? <a href="#captains" className="nfc-btn" onClick={() => setOpen(null)}>Go to Captains</a>
              : slotOf.has(open.id)
              ? <button type="button" className="nfc-btn" onClick={() => clear(slotOf.get(open.id)!)}>Take out of squad</button>
              : <button type="button" className="nfc-btn" disabled={!openSlot} onClick={() => openSlot && place(open, openSlot.slot)}>
                  {openSlot ? `Add at ${openSlot.label}` : empty.length ? 'No open spot fits, or not enough stars' : 'Your squad is full'}
                </button>)}
            <button type="button" className="nfc-btn nfc-btn-quiet" autoFocus onClick={() => setOpen(null)}>Close</button>
          </div>
        </div>
      )}
      {ghost && dragged && <div className="nfc-ghost" ref={el => { ghostEl.current = el; if (el) { el.style.left = `${at.current.x}px`; el.style.top = `${at.current.y}px` } }}>{tag(dragged)} ★{dragged.stars}</div>}
    </div>
  )
}
