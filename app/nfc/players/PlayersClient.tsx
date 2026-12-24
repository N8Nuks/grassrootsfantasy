'use client'
import { useMemo, useState } from 'react'
import NfcCard from '@/components/nfc/NfcCard'
import { kitOf } from '@/lib/nfc/config'
import type { NfcPlayer } from '@/lib/nfc/squad'

export default function PlayersClient({ players }: { players: NfcPlayer[] }) {
  const [q, setQ] = useState('')
  const [assoc, setAssoc] = useState('')
  const [pos, setPos] = useState('')
  const assocs = useMemo(() => [...new Set(players.map(p => p.association))].sort((a, b) => kitOf(a).name.localeCompare(kitOf(b).name)), [players])
  const shown = players.filter(p => (!assoc || p.association === assoc) && (!pos || p.positions.includes(pos)) && p.name.toLowerCase().includes(q.trim().toLowerCase()))

  if (!players.length) return (
    <p className="nfc-panel" style={{ padding: '24px 20px', marginTop: '14px', fontSize: '16px' }}>Players appear here once the teams are named.</p>
  )
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', margin: '14px 0' }}>
        <input className="nfc-field" type="search" placeholder="Search by name" aria-label="Search by name" value={q} onChange={e => setQ(e.target.value)} />
        <select className="nfc-field" aria-label="Association" value={assoc} onChange={e => setAssoc(e.target.value)}>
          <option value="">All associations</option>
          {assocs.map(a => <option key={a} value={a}>{kitOf(a).name}</option>)}
        </select>
        <select className="nfc-field" aria-label="Position" value={pos} onChange={e => setPos(e.target.value)}>
          <option value="">All positions</option>
          <option value="P">Pitchers</option><option value="C">Catchers</option><option value="IF">Infielders</option><option value="OF">Outfielders</option>
        </select>
      </div>
      <p style={{ fontSize: '14px', color: 'var(--nfc-dim)', marginBottom: '14px' }} aria-live="polite">{shown.length} {shown.length === 1 ? 'player' : 'players'}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))', gap: '18px 10px', justifyItems: 'center' }}>
        {shown.map(p => <NfcCard key={p.id} name={p.name} association={p.association} positions={p.positions} stars={p.stars} width={158} />)}
      </div>
    </>
  )
}
