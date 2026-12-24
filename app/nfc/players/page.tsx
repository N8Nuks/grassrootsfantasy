import GradeTabs from '@/components/nfc/GradeTabs'
import { kitOf } from '@/lib/nfc/config'
import { early, nfcEveryone, nfcGate, nfcPlayers } from '@/lib/nfc/server'
import PlayersClient from './PlayersClient'

export default async function NfcPlayers({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  early(nfcEveryone(grade))   // nfcPlayers picks this up
  const { isAdmin } = await nfcGate()
  const players = await nfcPlayers(grade, isAdmin)
  // The first team in is on its own until the next one is named
  const teams = new Set(players.map(p => p.association))
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Players</h1></header>
      <GradeTabs grade={grade} path="/nfc/players" />
      {teams.size === 1 && (
        <p style={{ fontSize: '16px', lineHeight: 1.6, color: '#dfe7f8', marginTop: '14px' }}>
          {kitOf([...teams][0]).name} is the first {grade === 'mens' ? "men's" : "women's"} team in. The others will appear here as they are named.
        </p>
      )}
      <PlayersClient key={grade} players={players} />
    </>
  )
}
