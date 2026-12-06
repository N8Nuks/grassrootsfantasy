'use client'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { splitName } from '@/lib/names'
import { FIELD_SLOTS } from '@/components/FieldSelector'

// Coaches' Field tab — a second way to name the same team as the List tab.
// Tap a position, then tap or drag a name onto it. Tap two batting numbers to
// swap those players in the order. Nothing new is saved: a batter still carries
// only P, C, IF, OF or DP, so the exact infield and outfield spots hold while
// the page is open and are laid out in batting-order sequence when it reopens.

type Entry = {
  key: string
  player_id: string | null
  name: string
  shown: boolean
  pos: string
  number: string | number | null
  active?: boolean
}

/* Daylight palette — matches the coach page */
const CREAM = '#F5F1E8'
const INK = '#0B1A45'
const BLUE = '#2B5BD7'
const GREEN = '#23873F'
const RED = '#B3261E'
const LINE = '#0B1A451F'
const GRASS = '#3E8E55'
const DIRT = '#C9A56B'

const LABELS: Record<string, string> = {
  P: 'P', C: 'C', B1: '1B', B2: '2B', B3: '3B', SS: 'SS', LF: 'LF', CF: 'CF', RF: 'RF', DP: 'DP',
}
// Which saved position each spot on the field belongs to, and the spots each one fills in order
const SPOT_GROUP: Record<string, string> = {
  P: 'P', C: 'C', B1: 'IF', B2: 'IF', B3: 'IF', SS: 'IF', LF: 'OF', CF: 'OF', RF: 'OF',
}
const GROUP_SPOTS: Record<string, string[]> = {
  P: ['P'], C: ['C'], IF: ['B1', 'B2', 'B3', 'SS'], OF: ['LF', 'CF', 'RF'],
}
const orderLabel = (i: number) => (i === 9 ? 'FL' : String(i + 1))

export default function CoachField({ batters, relievers, runners, squad, editable, isOut, onSwapOrder, onReplaceBatter, onSetPositions, onAddBatter, onRemoveBatter, onPutExtra, onRemoveReliever, onRemoveRunner, onToggleOut, onNote }: {
  batters: Entry[]
  relievers: Entry[]
  runners: Entry[]
  squad: Entry[]
  editable: boolean
  isOut: (e: Entry) => boolean
  onSwapOrder: (i: number, j: number) => void                              // two batting slots trade places
  onReplaceBatter: (index: number, key: string) => void                    // a non-batter takes that batting slot
  onSetPositions: (changes: Record<string, string>) => void                // batter key -> P, C, IF, OF or DP
  onAddBatter: (key: string, pos: string) => void                          // a non-batter joins the order
  onRemoveBatter: (index: number) => void
  onPutExtra: (kind: 'r' | 'd', index: number | null, key: string) => void // relief pitcher or DR, from the squad
  onRemoveReliever: (index: number) => void
  onRemoveRunner: (index: number) => void
  onToggleOut: (e: Entry) => void                                          // unavailable for the round, or available again
  onNote: (text: string) => void
}) {
  const [sel, setSel] = useState<string | null>(null)     // the spot waiting for a player
  const [pick, setPick] = useState<string | null>(null)   // the batter whose number is picked
  const [openRow, setOpenRow] = useState<string | null>(null)   // the squad name showing its availability button
  const [ghost, setGhost] = useState<{ key: string; x: number; y: number } | null>(null)
  const [, setTick] = useState(0)
  const remembered = useRef<Record<string, string>>({})   // batter key -> the spot they hold this visit
  const drag = useRef<{ key: string; sx: number; sy: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const cleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => { cleanup.current?.() }, [])

  const last = (e: Entry) => splitName(e.name).last || e.name
  const first = (e: Entry) => (splitName(e.name).last ? splitName(e.name).first : '')

  // ── Who stands where ──
  // Batters keep the spot they held; anyone new takes the first free spot for
  // their position. A fifth infielder or fourth outfielder has no spot to take.
  const atSpot: Record<string, Entry> = {}
  const spotOf: Record<string, string> = {}
  const noSpot: Entry[] = []
  for (const b of batters) {
    const spots = GROUP_SPOTS[b.pos]
    const want = remembered.current[b.key]
    if (spots && want && spots.includes(want) && !atSpot[want]) { atSpot[want] = b; spotOf[b.key] = want }
  }
  for (const b of batters) {
    if (spotOf[b.key]) continue
    const spots = GROUP_SPOTS[b.pos]
    if (!spots) continue
    const free = spots.find(s => !atSpot[s])
    if (free) { atSpot[free] = b; spotOf[b.key] = free } else noSpot.push(b)
  }
  remembered.current = spotOf
  const dps = batters.filter(b => b.pos === 'DP')
  const dp = dps[0]
  for (const extra of dps.slice(1)) noSpot.push(extra)

  const batIndex = (key: string) => batters.findIndex(b => b.key === key)
  const everyone = [...batters, ...relievers, ...runners, ...squad]
  const byKey = (key: string) => everyone.find(e => e.key === key)

  function occupant(target: string): Entry | undefined {
    if (target === 'DP') return dp
    if (target.startsWith('P2:')) return target === 'P2:new' ? undefined : relievers[Number(target.slice(3))]
    if (target.startsWith('DR:')) return runners[Number(target.slice(3))]
    return atSpot[target]
  }
  function targetLabel(target: string): string {
    if (target.startsWith('P2:')) return 'Relief pitcher'
    if (target.startsWith('DR:')) return 'DR'
    return LABELS[target] ?? target
  }

  function place(target: string, key: string) {
    if (!editable) return
    const who = byKey(key)
    if (!who) return
    if (isOut(who)) { onNote(`${who.name} is marked unavailable.`); return }
    setSel(null)
    setPick(null)

    if (target.startsWith('P2:') || target.startsWith('DR:')) {
      const raw = target.slice(3)
      onPutExtra(target.startsWith('P2:') ? 'r' : 'd', raw === 'new' ? null : Number(raw), key)
      return
    }

    const group = target === 'DP' ? 'DP' : SPOT_GROUP[target]
    const there = occupant(target)
    if (there && there.key === key) return
    const i = batIndex(key)

    if (i >= 0) {
      const mine = spotOf[key]
      if (batters[i].pos === group) {
        if (group === 'DP') return
        // Same part of the field — only the spots trade; what is saved does not change
        if (there) { if (mine) remembered.current[there.key] = mine; else delete remembered.current[there.key] }
        remembered.current[key] = target
        setTick(t => t + 1)
        return
      }
      if (target !== 'DP') remembered.current[key] = target
      if (there) {
        if (mine) remembered.current[there.key] = mine; else delete remembered.current[there.key]
        onSetPositions({ [key]: group, [there.key]: batters[i].pos })
      } else {
        onSetPositions({ [key]: group })
      }
      return
    }

    if (target !== 'DP') remembered.current[key] = target
    if (there) onReplaceBatter(batIndex(there.key), key)
    else onAddBatter(key, group)
  }

  function tapTarget(target: string) {
    if (!editable) return
    setPick(null)
    setSel(prev => (prev === target ? null : target))
  }

  function tapNumber(key: string) {
    if (!editable) return
    setSel(null)
    if (pick === null) { setPick(key); return }
    if (pick === key) { setPick(null); return }
    const a = batIndex(pick)
    const b = batIndex(key)
    setPick(null)
    if (a >= 0 && b >= 0) onSwapOrder(a, b)
  }

  function takeOut(target: string) {
    const there = occupant(target)
    setSel(null)
    if (!there) return
    if (target.startsWith('P2:')) onRemoveReliever(Number(target.slice(3)))
    else if (target.startsWith('DR:')) onRemoveRunner(Number(target.slice(3)))
    else onRemoveBatter(batIndex(there.key))
  }

  function tapName(key: string) {
    if (justDragged.current) { justDragged.current = false; return }
    if (!sel) {
      // No position waiting: a tap opens that player's availability button
      const who = byKey(key)
      if (who && who.player_id) setOpenRow(prev => (prev === key ? null : key))
      else onNote('Tap a position first, or drag this name onto the field.')
      return
    }
    place(sel, key)
  }

  // Drag: sideways pulls the name out of the list; up and down still scrolls it
  function startDrag(key: string, e: ReactPointerEvent) {
    if (!editable) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    cleanup.current?.()
    drag.current = { key, sx: e.clientX, sy: e.clientY, moved: false }
    justDragged.current = false
    const move = (ev: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 8) d.moved = true
      if (d.moved) setGhost({ key: d.key, x: ev.clientX, y: ev.clientY })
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
      const target = el?.closest('[data-slot]')?.getAttribute('data-slot')
      if (target) place(target, d.key)
    }
    const cancel = () => { stop(); setGhost(null) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    cleanup.current = stop
  }

  // One marker: a spot on the field or a place in the dugout
  function marker(target: string | null, label: string, e: Entry | undefined, pos?: { x: number; y: number }, emptyText = 'Empty') {
    const isSel = target !== null && sel === target
    const flagged = !!e && isOut(e)
    const n = e ? batIndex(e.key) : -1
    const picked = !!e && pick === e.key
    const wrap: CSSProperties = pos
      ? { position: 'absolute', left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, -50%)', width: '29%', height: '34px' }
      : { position: 'relative', height: '38px', minWidth: 0 }
    return (
      <div key={target ?? `none-${e?.key}`} data-slot={target ?? undefined} style={wrap}>
        <button type="button" disabled={!editable || target === null}
          onClick={() => target !== null && tapTarget(target)}
          aria-label={`${label}${e ? `, ${e.name}` : ', empty'}`}
          aria-pressed={isSel}
          className="flex flex-col items-center justify-center"
          style={{
            width: '100%', height: '100%', minWidth: 0, padding: '0 3px', gap: '2px', borderRadius: '9px',
            background: isSel ? BLUE : flagged ? '#FBE9E7' : e ? '#FFFFFF' : '#FFFFFFB3',
            border: flagged ? `1px solid ${RED}` : e || isSel ? `1px solid ${BLUE}` : `1.5px dashed ${BLUE}99`,
            cursor: editable && target !== null ? 'pointer' : 'default',
          }}>
          <span className="font-black" style={{ fontSize: '9px', letterSpacing: '0.08em', lineHeight: 1, color: isSel ? '#FFFFFF' : BLUE }}>{label}</span>
          <span className="font-black uppercase truncate"
            style={{ fontSize: '10px', lineHeight: 1, maxWidth: '100%', color: isSel ? '#FFFFFF' : e ? INK : `${INK}80`, textDecoration: flagged ? 'line-through' : 'none' }}>
            {e ? last(e) : emptyText}
          </span>
        </button>
        {e && n >= 0 && (
          <button type="button" disabled={!editable} onClick={() => tapNumber(e.key)}
            aria-label={`${e.name} bats ${orderLabel(n)}. Tap to change the batting order`}
            className="font-black flex items-center justify-center"
            style={{
              position: 'absolute', top: '-11px', left: '-7px', minWidth: '22px', height: '22px', padding: '0 5px',
              borderRadius: '999px', fontSize: '11px', lineHeight: 1, color: '#FFFFFF',
              background: picked ? GREEN : INK, border: `2px solid ${CREAM}`, cursor: editable ? 'pointer' : 'default',
            }}>
            {orderLabel(n)}
          </button>
        )}
      </div>
    )
  }

  const selThere = sel ? occupant(sel) : undefined
  const pickEntry = pick ? byKey(pick) : undefined
  const hint = !editable
    ? 'Lineup is closed for this game.'
    : pickEntry
      ? `${last(pickEntry)} bats ${orderLabel(batIndex(pickEntry.key))}. Tap another number to swap.`
      : sel
        ? `${targetLabel(sel)} selected. Tap or drag a name to put them there.`
        : 'Tap a position to fill it, a number to change the order, or a name to mark them unavailable.'

  const label = (text: string) => (
    <p className="font-black uppercase" style={{ fontSize: '9px', letterSpacing: '0.2em', color: `${INK}73`, margin: '14px 0 12px' }}>{text}</p>
  )
  const strip: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '14px 6px' }

  const teamKeys = new Set([...batters, ...relievers, ...runners].map(e => e.key))
  const rowTag = (e: Entry): string | null => {
    const i = batIndex(e.key)
    if (i >= 0) return LABELS[spotOf[e.key]] ?? e.pos
    if (relievers.some(r => r.key === e.key)) return 'P2'
    if (runners.some(r => r.key === e.key)) return 'DR'
    return null
  }
  const ghostEntry = ghost ? byKey(ghost.key) : undefined

  return (
    <div style={{ padding: '0 10px' }}>
      <div className="flex items-center justify-between" style={{ minHeight: '34px', gap: '10px', padding: '0 4px 6px' }}>
        <p className="text-[11px] font-black" style={{ color: BLUE }}>{hint}</p>
        {editable && sel && selThere && (
          <button type="button" onClick={() => takeOut(sel)}
            className="text-[10px] font-black uppercase tracking-widest rounded-full shrink-0"
            style={{ color: RED, border: `1px solid ${RED}`, background: '#FFFFFF', padding: '7px 12px' }}>
            Take out
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '8px' }}>

        {/* Left two-thirds — the field, then the dugout */}
        <div style={{ minWidth: 0, paddingTop: '6px' }}>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '180 / 205' }}>
            <svg viewBox="0 0 180 205" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
              <path d="M90 200 L8 118 L8 90 C8 44 44 12 90 12 C136 12 172 44 172 90 L172 118 Z"
                fill={GRASS} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
              <path d="M90 190 L150 128 A64 64 0 0 0 30 128 Z" fill={DIRT} />
              <path d="M90 172 L8 90 M90 172 L172 90" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth="1.2" fill="none" />
              <path d="M128 134 L90 96 L52 134" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth="1" fill="none" />
              <circle cx="90" cy="138" r="9" fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth="1" />
              <rect x="86" y="92" width="8" height="8" fill="#FFFFFF" transform="rotate(45 90 96)" />
              <rect x="48" y="130" width="8" height="8" fill="#FFFFFF" transform="rotate(45 52 134)" />
              <rect x="124" y="130" width="8" height="8" fill="#FFFFFF" transform="rotate(45 128 134)" />
              <path d="M85 168 L95 168 L95 173 L90 178 L85 173 Z" fill="#FFFFFF" />
            </svg>
            {FIELD_SLOTS.map(f => marker(f.slot, LABELS[f.slot] ?? f.slot, atSpot[f.slot], { x: f.x, y: f.y }))}
          </div>

          {label('Dugout')}
          <div style={strip}>
            {marker('DP', 'DP', dp)}
            {relievers.map((r, i) => marker(`P2:${i}`, 'RELIEF', r))}
            {editable && marker('P2:new', 'RELIEF', undefined, undefined, 'Add')}
            {marker('DR:0', 'DR', runners[0], undefined, editable ? 'Add' : 'Empty')}
            {runners[1] && marker('DR:1', 'DR', runners[1])}
          </div>

          {noSpot.length > 0 && (
            <>
              {label('Batting, no field spot')}
              <div style={strip}>
                {noSpot.map(e => marker(null, e.pos, e))}
              </div>
              <p className="text-[10px]" style={{ color: `${INK}80`, marginTop: '8px' }}>
                Tap a spot on the field, then one of these names, to give them a position.
              </p>
            </>
          )}
        </div>

        {/* Right third — the team, then the squad, scrolling inside the height of the left column */}
        <div style={{ position: 'relative', minWidth: 0, minHeight: '360px' }}>
          <div className="flex flex-col" style={{ position: 'absolute', inset: 0, background: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: '10px', overflow: 'hidden' }}>
            <div className="flex items-baseline justify-between" style={{ padding: '8px 8px 6px' }}>
              <span className="font-black uppercase" style={{ fontSize: '9px', letterSpacing: '0.2em', color: `${INK}73` }}>Squad</span>
              <span className="font-black" style={{ fontSize: '10px', color: `${INK}73` }}>{everyone.length}</span>
            </div>
            <div className="flex flex-col" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 5px 8px', gap: '4px' }}>
              {everyone.map(e => {
                const flagged = isOut(e)
                const ok = editable
                const lit = !!sel && ok && !flagged
                const tagText = rowTag(e)
                const dragging = ghost?.key === e.key
                return (
                  <div key={e.key} style={{ flex: 'none' }}>
                  <button type="button" disabled={!ok}
                    onPointerDown={ev => startDrag(e.key, ev)}
                    onClick={() => tapName(e.key)}
                    className="text-left"
                    style={{
                      flex: 'none', width: '100%', minWidth: 0, padding: '6px 7px', borderRadius: '8px',
                      touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none',
                      background: flagged ? '#DEDBD3' : lit ? `${BLUE}14` : teamKeys.has(e.key) ? '#EEF3FF' : '#FFFFFF',
                      border: flagged ? `${teamKeys.has(e.key) ? '2.5px' : '1px'} solid #8C8C8C` : teamKeys.has(e.key) ? `2.5px solid ${BLUE}` : lit ? `1.5px solid ${BLUE}` : `1px solid ${LINE}`,
                      opacity: dragging ? 0.4 : flagged ? 0.7 : 1,
                      cursor: ok ? 'grab' : 'default',
                    }}>
                    {first(e) && <span className="block truncate" style={{ fontSize: '9px', lineHeight: 1.2, color: `${INK}99` }}>{first(e)}</span>}
                    <span className="block truncate font-black uppercase" style={{ fontSize: '11px', lineHeight: 1.25, color: flagged ? '#6B6B6B' : INK }}>{last(e)}</span>
                    <span className="flex items-center justify-between" style={{ gap: '4px', marginTop: '2px', minHeight: '14px' }}>
                      <span className="truncate" style={{ fontSize: '9px', lineHeight: 1.2, color: flagged ? RED : `${INK}80` }}>
                        {flagged ? 'Unavailable' : !e.shown ? (e.player_id ? '* Not shown in GF' : '* Not in GF yet') : ''}
                      </span>
                      {tagText && (
                        <span className="font-black shrink-0" style={{ fontSize: '8px', lineHeight: 1, padding: '3px 5px', borderRadius: '999px', color: '#FFFFFF', background: flagged ? '#8C8C8C' : BLUE }}>
                          {tagText}
                        </span>
                      )}
                    </span>
                  </button>
                  {editable && openRow === e.key && e.player_id && (
                    <button type="button" onClick={() => { onToggleOut(e); setOpenRow(null) }}
                      className="font-black uppercase"
                      style={{
                        width: '100%', marginTop: '3px', padding: '9px 4px', borderRadius: '8px',
                        fontSize: '9px', letterSpacing: '0.06em', lineHeight: 1.2, background: '#FFFFFF',
                        color: flagged ? BLUE : RED, border: `1px solid ${flagged ? BLUE : RED}`,
                      }}>
                      {flagged ? 'Mark available' : 'Mark unavailable'}
                    </button>
                  )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[10px]" style={{ color: `${INK}66`, padding: '12px 4px 0' }}>
        Exact infield and outfield spots hold while this page is open. Players on file who are not in your squad list, and new names, are added on the List tab.
      </p>

      {/* The name under the finger while dragging */}
      {ghost && ghostEntry && (
        <div className="font-black uppercase"
          style={{
            position: 'fixed', left: ghost.x, top: ghost.y, transform: 'translate(-50%, -130%)',
            zIndex: 60, pointerEvents: 'none', whiteSpace: 'nowrap',
            padding: '8px 12px', borderRadius: '8px', fontSize: '12px',
            color: '#FFFFFF', background: BLUE, boxShadow: '0 6px 18px #00000055',
          }}>
          {last(ghostEntry)}
        </div>
      )}
    </div>
  )
}
