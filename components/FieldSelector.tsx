'use client'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { theme, type Grade } from '@/lib/clubhouse'
import { splitName } from '@/lib/names'

// Field Selector — My Team's field view.
// Field on the left two-thirds, the whole squad on the right third.
// Tap a position: eligible names light up, the rest darken and lock.
// Then tap a lit name, or drag it across onto the position.
// Non-fielding slots (DP, P(B), DR, bench, reserves) sit in the dugout under the field.

export type FieldSelectorCard = { id: string; playerId: string; name: string; positions: string[]; stats?: Record<string, number> }
type SlotState = { slot: string; card_id: string; batting_order: number | null }

// Positions as a percentage of the field box (180 x 205 drawing) — placed by Nate, Dec 2026
export const FIELD_SLOTS: { slot: string; x: number; y: number }[] = [
  { slot: 'CF', x: 49, y: 20 },
  { slot: 'LF', x: 21, y: 31 },
  { slot: 'RF', x: 77, y: 31 },
  { slot: 'SS', x: 23, y: 46.5 },
  { slot: 'B2', x: 76, y: 46.5 },
  { slot: 'B3', x: 21, y: 72 },
  { slot: 'B1', x: 78, y: 72 },
  { slot: 'P', x: 50, y: 61 },
  { slot: 'C', x: 50, y: 91 },
]
const SPECIAL_SLOTS = ['DP', 'PB', 'DR']
const BENCH_SLOTS = ['BENCH1', 'BENCH2', 'BENCH3', 'BENCH4']
const RES_SLOTS = ['RES1', 'RES2', 'RES3', 'RES4', 'RES5']

const LABELS: Record<string, string> = {
  P: 'P', C: 'C', B1: '1B', B2: '2B', B3: '3B', SS: 'SS',
  LF: 'LF', CF: 'CF', RF: 'RF', DP: 'DP', PB: 'P(B)', DR: 'DR',
  BENCH1: 'B1', BENCH2: 'B2', BENCH3: 'B3', BENCH4: 'B4',
  RES1: 'R1', RES2: 'R2', RES3: 'R3', RES4: 'R4', RES5: 'R5',
}

const POSITION_ORDER = ['P', 'C', 'B1', 'B2', 'B3', 'SS', 'LF', 'CF', 'RF']
// Squad list order: the twelve starting slots first, in this order, then
// everyone else (bench, reserves, spare cards) by season fantasy points
const STARTER_ORDER = [...POSITION_ORDER, 'DP', 'PB', 'DR']

const CAPTAIN_GOLD = '#FFD700'
const VICE_SILVER = '#C9D2DE'
// Round points wear the same cream pill on every theme, so they never blend into an accent
const POINTS_CREAM = '#F5F1E8'
// A zero wears a faded pill so real scores catch the eye first
const pillStyle = (pts: number) => (pts === 0
  ? { color: '#F5F1E8B3', background: '#F5F1E833' }
  : { color: '#141210', background: POINTS_CREAM })

// Some themes have an accent too dark to read on a dark marker (maroon).
// Take the first candidate with enough contrast against the marker; else cream.
function luminance(hex: string): number | null {
  const m = /^#([0-9a-f]{6})/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}
function readable(candidates: (string | undefined | null)[]): string {
  const marker = luminance('#141210') ?? 0
  for (const c of candidates) {
    if (typeof c !== 'string') continue
    const l = luminance(c)
    if (l !== null && (l + 0.05) / (marker + 0.05) >= 3) return c
  }
  return POINTS_CREAM
}

export default function FieldSelector({ grade, siteTheme, cards, slots, unavailable, captainId, viceCaptainId, eligible, onAssign, onClear, onOpenCard, points, pointsLabel }: {
  grade: Grade
  siteTheme: string
  cards: FieldSelectorCard[]
  slots: SlotState[]
  unavailable: Set<string>                              // player ids out this round
  captainId: string | null
  viceCaptainId: string | null
  eligible: (cardId: string, slot: string) => boolean
  onAssign: (slot: string, cardId: string) => void
  onClear: (slot: string) => void
  onOpenCard: (cardId: string) => void
  points: Record<string, number>                        // player id -> points in the latest scored round
  pointsLabel: string | null                            // e.g. "Rd 9"; null before any round is scored
}) {
  const T = theme(grade, siteTheme)
  const dirt = '#8A6A3B'
  const grass = '#1F5132'
  const line = '#F5F1E850'
  const bright = readable([T.accent, T.electric, T.button])

  const [sel, setSel] = useState<string | null>(null)
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null)
  const [note, setNote] = useState('')
  const drag = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const cleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => { cleanup.current?.() }, [])

  const cardById = new Map(cards.map(c => [c.id, c]))
  const cardBySlot = new Map(slots.map(s => [s.slot, cardById.get(s.card_id)]))
  const slotByCard = new Map(slots.map(s => [s.card_id, s.slot]))
  const last = (c: FieldSelectorCard) => splitName(c.name).last || c.name
  const first = (c: FieldSelectorCard) => splitName(c.name).first

  const starterRank = (c: FieldSelectorCard) => STARTER_ORDER.indexOf(slotByCard.get(c.id) ?? '')
  const seasonPoints = (c: FieldSelectorCard) => Number(c.stats?.season_points ?? 0)
  const squad = [...cards].sort((a, b) => {
    const ra = starterRank(a)
    const rb = starterRank(b)
    if (ra >= 0 && rb >= 0) return ra - rb
    if (ra >= 0) return -1
    if (rb >= 0) return 1
    const d = seasonPoints(b) - seasonPoints(a)
    return d !== 0 ? d : last(a).localeCompare(last(b))
  })

  function place(slot: string, cardId: string) {
    const c = cardById.get(cardId)
    if (!c) return
    if (!eligible(cardId, slot)) {
      setNote(`${last(c)} can't play ${LABELS[slot] ?? slot}.`)
      return
    }
    onAssign(slot, cardId)
    setSel(null)
    setNote('')
  }

  function tapSlot(slot: string) {
    setNote('')
    setSel(prev => (prev === slot ? null : slot))
  }

  function tapName(cardId: string) {
    if (justDragged.current) { justDragged.current = false; return }
    if (!sel) { setNote(''); onOpenCard(cardId); return }
    place(sel, cardId)
  }

  // Drag: sideways pulls the name out of the list; up and down still scrolls it
  function startDrag(cardId: string, e: ReactPointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    cleanup.current?.()
    drag.current = { id: cardId, sx: e.clientX, sy: e.clientY, moved: false }
    justDragged.current = false
    const move = (ev: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 8) d.moved = true
      if (d.moved) setGhost({ id: d.id, x: ev.clientX, y: ev.clientY })
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      cleanup.current = null
      drag.current = null
    }
    const up = (ev: PointerEvent) => {
      const d = drag.current
      stop()
      setGhost(null)
      if (!d || !d.moved) return
      justDragged.current = true
      const el = document.elementFromPoint(ev.clientX, ev.clientY)
      const slot = el?.closest('[data-slot]')?.getAttribute('data-slot')
      if (slot) place(slot, d.id)
    }
    const cancel = () => { stop(); setGhost(null) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    cleanup.current = stop
  }

  const ghostCard = ghost ? cardById.get(ghost.id) : null

  function chip(slot: string, pos?: { x: number; y: number }) {
    const c = cardBySlot.get(slot)
    const isSel = sel === slot
    const isTarget = !!ghost && eligible(ghost.id, slot)
    const isBlocked = !!ghost && !isTarget
    const lit = isSel || isTarget
    const isOut = !!c && unavailable.has(c.playerId)
    const band = c && captainId === c.id ? 'C' : c && viceCaptainId === c.id ? 'VC' : null
    const pts = c ? points[c.playerId] : undefined
    return (
      <button key={slot} type="button" data-slot={slot} onClick={() => tapSlot(slot)}
        aria-label={`${LABELS[slot] ?? slot}${c ? `, ${c.name}` : ', empty'}`}
        aria-pressed={isSel}
        className="flex flex-col items-center justify-center transition-all"
        style={{
          ...(pos
            ? { position: 'absolute' as const, left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, -50%)', width: '29%' }
            : { position: 'relative' as const, width: '100%' }),
          height: pos ? '34px' : '42px',
          minWidth: 0,
          padding: '0 3px',
          gap: pos ? '2px' : '3px',
          borderRadius: '9px',
          background: lit ? `${T.accent}30` : c ? '#141210E6' : '#14121099',
          border: lit ? `2px solid ${T.accent}` : c ? `1px solid ${T.accent}55` : '1.5px dashed #F5F1E860',
          boxShadow: lit ? T.glow : 'none',
          opacity: isBlocked ? 0.35 : 1,
          cursor: 'pointer',
        }}>
        <span className="font-black" style={{ fontSize: '9px', letterSpacing: '0.08em', lineHeight: 1, color: bright }}>
          {LABELS[slot] ?? slot}
        </span>
        <span className="font-black uppercase truncate" style={{ fontSize: '10px', lineHeight: 1, maxWidth: '100%', color: c ? T.text : T.textDim, opacity: isOut ? 0.5 : 1 }}>
          {c ? last(c) : 'Empty'}
        </span>
        {pts != null && (
          <span className="font-black flex items-center justify-center"
            style={{ position: 'absolute', top: '-7px', right: '-4px', minWidth: '18px', height: '16px', padding: '0 5px', borderRadius: '999px', fontSize: '10px', lineHeight: 1, ...pillStyle(pts) }}>
            {pts}
          </span>
        )}
        {band && (
          <span className="font-black flex items-center justify-center"
            style={{ position: 'absolute', top: '-6px', left: '-4px', minWidth: '16px', height: '16px', padding: '0 3px', borderRadius: '999px', fontSize: '8px', color: '#141210', background: band === 'C' ? CAPTAIN_GOLD : VICE_SILVER }}>
            {band}
          </span>
        )}
      </button>
    )
  }

  const selCard = sel ? cardBySlot.get(sel) : null
  const canClear = !!sel && !!selCard && (sel.startsWith('BENCH') || sel.startsWith('RES'))
  const hint = note
    ? note
    : sel
      ? `${LABELS[sel] ?? sel} selected · tap or drag a lit name`
      : 'Tap a position to fill it · tap a name for their card'

  const groupLabel = (text: string) => (
    <p className="font-black uppercase" style={{ fontSize: '9px', letterSpacing: '0.25em', color: T.textDim, margin: '10px 0 5px' }}>{text}</p>
  )

  return (
    <div style={{ maxWidth: '640px', marginLeft: 'auto', marginRight: 'auto' }}>
      <div className="flex items-center justify-between" style={{ minHeight: '32px', gap: '10px', marginBottom: '8px' }}>
        <p className="text-[11px] font-black" style={{ color: note ? '#FF9B9B' : bright }}>{hint}</p>
        {!canClear && pointsLabel && (
          <span className="text-[10px] font-black uppercase tracking-widest shrink-0" style={{ color: T.textDim }}>{pointsLabel} pts</span>
        )}
        {canClear && (
          <button type="button" onClick={() => { onClear(sel!); setSel(null) }}
            className="text-[10px] font-black uppercase tracking-widest rounded-full shrink-0"
            style={{ color: '#FF9B9B', border: '1px solid #FF6B6B', padding: '7px 12px' }}>
            Clear
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '8px' }}>

        {/* Left two-thirds — the field, then the dugout */}
        <div style={{ minWidth: 0 }}>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '180 / 205' }}>
            <svg viewBox="0 0 180 205" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
              {/* Fence, outfield, foul territory and backstop */}
              <path d="M90 200 L8 118 L8 90 C8 44 44 12 90 12 C136 12 172 44 172 90 L172 118 Z"
                fill={grass} stroke={T.accent} strokeWidth="2.5" strokeLinejoin="round" />
              {/* Skinned infield */}
              <path d="M90 190 L150 128 A64 64 0 0 0 30 128 Z" fill={dirt} opacity={0.6} />
              {/* Foul lines from home to the fence corners */}
              <path d="M90 172 L8 90 M90 172 L172 90" stroke={line} strokeWidth="1.2" fill="none" />
              {/* Base paths and pitcher's circle */}
              <path d="M128 134 L90 96 L52 134" stroke={line} strokeWidth="1" fill="none" />
              <circle cx="90" cy="138" r="9" fill="none" stroke={line} strokeWidth="1" />
              {/* Bases and home plate */}
              <rect x="86" y="92" width="8" height="8" fill="#F5F1E8" transform="rotate(45 90 96)" />
              <rect x="48" y="130" width="8" height="8" fill="#F5F1E8" transform="rotate(45 52 134)" />
              <rect x="124" y="130" width="8" height="8" fill="#F5F1E8" transform="rotate(45 128 134)" />
              <path d="M85 168 L95 168 L95 173 L90 178 L85 173 Z" fill="#F5F1E8" />
            </svg>
            {FIELD_SLOTS.map(f => chip(f.slot, { x: f.x, y: f.y }))}
          </div>

          {/* Dugout — the slots that don't take the field */}
          <div style={{ marginTop: '10px' }}>
            {groupLabel('Dugout')}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
              {SPECIAL_SLOTS.map(s => chip(s))}
            </div>
            {groupLabel('Bench · 0.75×')}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
              {BENCH_SLOTS.map(s => chip(s))}
            </div>
            {groupLabel('Reserve · no score')}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
              {RES_SLOTS.map(s => chip(s))}
            </div>
          </div>
        </div>

        {/* Right third — the whole squad, scrolling inside the height of the left column */}
        <div style={{ position: 'relative', minWidth: 0 }}>
          <div className="rounded-xl flex flex-col" style={{ position: 'absolute', inset: 0, background: T.surface, border: '1px solid #ffffff12', overflow: 'hidden' }}>
            <div className="flex items-baseline justify-between" style={{ padding: '8px 8px 6px' }}>
              <span className="font-black uppercase" style={{ fontSize: '9px', letterSpacing: '0.25em', color: T.textDim }}>Squad</span>
              <span className="font-black" style={{ fontSize: '10px', color: T.textDim }}>{cards.length}</span>
            </div>
            <div className="flex flex-col" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 5px 8px', gap: '4px' }}>
              {squad.map(c => {
                const ok = sel ? eligible(c.id, sel) : true
                const lit = !!sel && ok
                const inSlot = slotByCard.get(c.id)
                const isOut = unavailable.has(c.playerId)
                const dragging = ghost?.id === c.id
                return (
                  <button key={c.id} type="button" disabled={!ok}
                    onPointerDown={e => startDrag(c.id, e)}
                    onClick={() => tapName(c.id)}
                    className="text-left transition-all"
                    style={{
                      flex: 'none',
                      width: '100%',
                      minWidth: 0,
                      padding: '6px 7px',
                      borderRadius: '8px',
                      touchAction: 'pan-y',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                      background: isOut ? '#8C8C8C2E' : lit ? `${T.accent}26` : ok ? T.surfaceRaised : 'transparent',
                     border: isOut ? `${inSlot ? '2.5px' : '1px'} solid #8C8C8C` : inSlot ? `2.5px solid ${T.accent}` : lit ? `1.5px solid ${T.accent}` : ok ? '1px solid #ffffff14' : '1px solid #ffffff08',
                      opacity: dragging ? 0.4 : ok ? (isOut ? 0.55 : 1) : 0.3,
                      cursor: ok ? 'grab' : 'not-allowed',
                    }}>
                    <span className="flex items-baseline justify-between" style={{ gap: '4px' }}>
                      <span className="truncate" style={{ fontSize: '9px', lineHeight: 1.2, color: T.textDim }}>{first(c)}</span>
                      {points[c.playerId] != null && (
                        <span className="font-black shrink-0" style={{ fontSize: '10px', lineHeight: 1, padding: '3px 6px', borderRadius: '999px', ...pillStyle(points[c.playerId]) }}>{points[c.playerId]}</span>
                      )}
                    </span>
                    <span className="block truncate font-black uppercase" style={{ fontSize: '11px', lineHeight: 1.25, fontFamily: 'var(--font-heading)', color: isOut ? '#8C8C8C' : lit ? bright : T.text }}>
                      {last(c)}
                    </span>
                    <span className="flex items-center justify-between" style={{ gap: '4px', marginTop: '2px' }}>
                      <span className="truncate" style={{ fontSize: '9px', lineHeight: 1.2, color: T.textDim }}>
                        {c.positions.filter(p => POSITION_ORDER.includes(p)).map(p => LABELS[p] ?? p).join(' ')}
                        {isOut ? ' · OUT' : ''}
                      </span>
                      {inSlot && (
                        <span className="font-black shrink-0" style={{ fontSize: '8px', lineHeight: 1, padding: '3px 5px', borderRadius: '999px', color: isOut ? '#141210' : T.buttonText, background: isOut ? '#8C8C8C' : T.button }}>
                          {LABELS[inSlot] ?? inSlot}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* The name under the finger while dragging */}
      {ghost && ghostCard && (
        <div className="font-black uppercase"
          style={{
            position: 'fixed', left: ghost.x, top: ghost.y, transform: 'translate(-50%, -130%)',
            zIndex: 60, pointerEvents: 'none', whiteSpace: 'nowrap',
            padding: '8px 12px', borderRadius: '8px', fontSize: '12px',
            color: T.buttonText, background: T.button, boxShadow: '0 6px 18px #00000080',
          }}>
          {last(ghostCard)}
        </div>
      )}
    </div>
  )
}