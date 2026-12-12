'use client'
import { useState } from 'react'
import PlayerCardFull, { type FullCardPlayer } from '@/components/PlayerCardFull'
import { type NfcPick, ordinal } from '@/lib/aucklandNfc'
import { splitName } from '@/lib/names'

const COBALT = '#2456E6'
const GOLD = '#E8C15A'
const SILVER = '#4DA6FF'

const clubSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')
const pickLine = (n: number) => (n <= 1 ? 'Auckland debut' : `${ordinal(n)} Auckland selection`)

export default function NfcTeamsClient({ team, cards, grade, ownedPlayerIds, siteTheme, cardStyle }: {
  team: NfcPick[]
  cards: Record<string, FullCardPlayer>   // keyed by lower-case full name
  grade: 'mens' | 'womens'
  ownedPlayerIds: string[]
  siteTheme?: string
  cardStyle: 'standard' | 'premium'
}) {
  const owned = new Set(ownedPlayerIds)
  const [open, setOpen] = useState<NfcPick | null>(null)
  const card = open ? cards[open.name.toLowerCase()] : null

  return (
    <>
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2" style={{ maxWidth: '760px', marginLeft: 'auto', marginRight: 'auto' }}>
        {team.map(p => {
          const n = splitName(p.name)
          const canOpen = !!cards[p.name.toLowerCase()]
          return (
            <button key={p.name} type="button" disabled={!canOpen} onClick={() => setOpen(p)}
              className="flex items-center gap-3 rounded-xl text-left transition-all enabled:hover:scale-[1.02] enabled:cursor-pointer"
              style={{ background: '#121215', border: `1px solid ${COBALT}40`, padding: '12px 14px' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/clubs/${clubSlug(p.club)}.jpg`} alt={p.club}
                className="rounded-full object-cover shrink-0" style={{ width: '36px', height: '36px', border: '1px solid #ffffff20' }} />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-black text-white truncate" style={{ fontFamily: 'var(--font-heading)' }}>
                  {n.first} <span className="uppercase">{n.last}</span>
                </span>
                <span className="block text-[10px] font-bold uppercase tracking-widest" style={{ color: SILVER }}>
                  {p.club} · <span style={{ color: p.selections <= 1 ? GOLD : '#F5F1E8B0' }}>{pickLine(p.selections)}</span>
                </span>
              </span>
              <span className="shrink-0 flex flex-col items-center" style={{ minWidth: '40px' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/badges/10-auckland-senior.png" alt="" aria-hidden style={{ height: '30px', width: 'auto' }} />
                <span className="text-[10px] font-black" style={{ color: '#F5F1E8', marginTop: '2px' }}>× {p.selections}</span>
              </span>
            </button>
          )
        })}
      </div>

      {open && card && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: '#000000CC' }} onClick={() => setOpen(null)}>
          <div className="w-full" style={{ maxWidth: '380px' }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-center gap-2 rounded-xl"
              style={{ background: 'linear-gradient(100deg, #1A3FB8 0%, #2456E6 100%)', padding: '8px 12px', marginBottom: '12px' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/badges/10-auckland-senior.png" alt="" aria-hidden style={{ height: '28px', width: 'auto' }} />
              <span className="text-xs font-black uppercase tracking-widest text-white" style={{ fontFamily: 'var(--font-heading)' }}>
                {open.selections <= 1 ? 'Auckland debut · NFC 2027' : `Auckland selections: ${open.selections}`}
              </span>
            </div>
            <PlayerCardFull
              player={card}
              grade={grade}
              owned={owned.has(card.id)}
              siteTheme={siteTheme}
              cardStyle={cardStyle}
              flippable={true}
            />
            <button onClick={() => setOpen(null)} className="w-full text-center text-xs font-bold uppercase tracking-widest mt-4" style={{ color: '#F5F1E880' }}>Close</button>
          </div>
        </div>
      )}
    </>
  )
}
