import { notFound } from 'next/navigation'
import AdminTabs from '@/components/nfc/AdminTabs'
import GradeTabs from '@/components/nfc/GradeTabs'
import { nfcGate, nfcHeld, nfcIsOwner, nfcMarketOpen, nfcRoster } from '@/lib/nfc/server'
import RosterClient from './RosterClient'

export default async function NfcAdminPlayers({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  await nfcGate()
  if (!(await nfcIsOwner())) notFound()
  const [players, held, open] = await Promise.all([nfcRoster(grade), nfcHeld(grade), nfcMarketOpen()])
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Admin</h1></header>
      <AdminTabs on="players" grade={grade} />
      <GradeTabs grade={grade} path="/nfc/admin/players" />
      <RosterClient key={grade} grade={grade} players={players} held={held} marketOpen={open} />
    </>
  )
}
