import GradeTabs from '@/components/nfc/GradeTabs'
import { nfcGate, nfcPlayers } from '@/lib/nfc/server'
import PlayersClient from './PlayersClient'

export default async function NfcPlayers({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  const { isAdmin } = await nfcGate()
  const players = await nfcPlayers(grade, isAdmin)
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Players</h1></header>
      <GradeTabs grade={grade} path="/nfc/players" />
      <PlayersClient key={grade} players={players} />
    </>
  )
}
