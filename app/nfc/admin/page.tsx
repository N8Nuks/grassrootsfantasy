import { notFound } from 'next/navigation'
import AdminTabs from '@/components/nfc/AdminTabs'
import GradeTabs from '@/components/nfc/GradeTabs'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { nfcDays, nfcEveryone, nfcGames, nfcGate, nfcIsOwner } from '@/lib/nfc/server'
import AdminClient from './AdminClient'

export default async function NfcAdmin({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  await nfcGate()
  if (!(await nfcIsOwner())) notFound()
  const [days, games, everyone] = await Promise.all([nfcDays(grade), nfcGames(grade), nfcEveryone(grade)])
  const teams = [...new Set(everyone.map(p => p.team).filter((t): t is string => !!t))].sort()
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Admin</h1></header>
      <AdminTabs on="games" grade={grade} />
      <GradeTabs grade={grade} path="/nfc/admin" />
      <AdminClient key={grade} grade={grade} days={days} teams={teams} canReset={!NFC_PUBLIC}
        games={games.map(g => ({ id: g.id, day: g.day, game_no: g.game_no, team_a: g.team_a, team_b: g.team_b, players: Object.keys(g.lines).length }))} />
    </>
  )
}
