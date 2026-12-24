import GradeTabs from '@/components/nfc/GradeTabs'
import { nfcGate, nfcManager, nfcPlayers, nfcSettings, nfcSquad } from '@/lib/nfc/server'
import EnterForm from './EnterForm'
import SquadBuilder from './SquadBuilder'

export default async function NfcTeam({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  const { user, isAdmin } = await nfcGate()

  if (!user) return (
    <section style={{ padding: '40px 0' }}>
      <h1>My squad</h1>
      <p style={{ fontSize: '17px', lineHeight: 1.6, margin: '18px 0 22px' }}>Log in to pick your team.</p>
      <a className="nfc-btn" href="/login">Log in</a>
    </section>
  )

  const [manager, settings, players, saved] = await Promise.all([
    nfcManager(user.id), nfcSettings(), nfcPlayers(grade, isAdmin), nfcSquad(user.id, grade),
  ])
  if (!manager) return <EnterForm />

  const locked = new Date() >= new Date(settings.lock_at)
  return (
    <>
      <header style={{ padding: '30px 0 14px' }}>
        <h1 style={{ fontSize: 'clamp(28px, 7.4vw, 54px)', overflowWrap: 'anywhere' }}>{manager.team_name}</h1>
        <p style={{ fontSize: '15px', color: '#dfe7f8', marginTop: '8px' }}>{manager.real_name}, {manager.association}</p>
      </header>
      <GradeTabs grade={grade} path="/nfc/team" />
      {players.length === 0
        ? <p className="nfc-panel" style={{ padding: '24px 20px', marginTop: '14px', fontSize: '16px' }}>Team selection opens once the {grade === 'mens' ? "men's" : "women's"} players are named.</p>
        : <SquadBuilder key={grade} grade={grade} players={players} draft={saved?.draft ?? {}} confirmed={saved?.confirmed ?? null}
            readOnly={locked || (!isAdmin && !settings.market_open)} readOnlyNote={locked ? 'Squads are locked.' : 'Team selection is not open yet.'} />}
    </>
  )
}
