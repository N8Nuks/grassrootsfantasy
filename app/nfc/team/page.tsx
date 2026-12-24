import GradeTabs from '@/components/nfc/GradeTabs'
import { armbandsAhead, DAYS, inTeam, type Picks } from '@/lib/nfc/captains'
import { SLOTS } from '@/lib/nfc/config'
import { lineupFor } from '@/lib/nfc/scoring'
import { early, nfcCaptains, nfcDays, nfcDraft, nfcEveryone, nfcGames, nfcGate, nfcLineups, nfcManager, nfcMarketOpen, nfcPlayers } from '@/lib/nfc/server'
import { currentWindow, dayName, shutReason } from '@/lib/nfc/window'
import Captains from './Captains'
import AvatarPicker from './AvatarPicker'
import EnterForm from './EnterForm'
import MyPoints from './MyPoints'
import SquadBuilder from './SquadBuilder'

export default async function NfcTeam({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  // The reads that are the same for everyone don't need to wait for the login check
  const shared = early(Promise.all([nfcMarketOpen(), nfcDays(grade), nfcGames(grade), nfcEveryone(grade)]))
  const { user, isAdmin } = await nfcGate()

  if (!user) return (
    <section style={{ padding: '40px 0' }}>
      <h1>My squad</h1>
      <p style={{ fontSize: '17px', lineHeight: 1.6, margin: '18px 0 22px' }}>Join to pick your team, or log in if you already have a Grassroots Fantasy account.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <a className="nfc-btn" href="/nfc/join">Join</a>
        <a className="nfc-btn nfc-btn-quiet" href="/nfc/login">Log in</a>
      </div>
    </section>
  )

  const [[marketOpen, days, games, everyone], manager, lineups, saved, captains] = await Promise.all([
    shared, nfcManager(user.id), nfcLineups(grade, user.id), nfcDraft(user.id, grade), nfcCaptains(grade, user.id),
  ])
  if (!manager) return <EnterForm />

  // eslint-disable-next-line react-hooks/purity -- rendered on the server for each request
  const win = currentWindow(days, Date.now())
  const base = lineupFor(lineups, win.day - 1)?.squad ?? null   // played the day before; null for a new team
  const inForce = lineupFor(lineups, win.day)?.squad ?? null    // plays next as things stand
  const players = await nfcPlayers(grade, isAdmin, Object.values(inForce ?? {}).concat(Object.values(base ?? {})))
  // A draft left over from before tonight's window opened is out of date
  const fresh = saved && (!inForce || !win.openedAt || Date.parse(saved.updated_at) > Date.parse(win.openedAt))
  const start = win.open && fresh ? saved.draft : inForce ?? {}
  const shut = !marketOpen && !isAdmin ? 'Team selection is not open yet.'
    : !win.open ? shutReason(win.day) : null
  // Captain for the Day: each day's own team, and any armband whose player has left it dropped
  const names = new Map(everyone.map(p => [p.id, p.name]))
  const stored = captains.get(user.id) ?? {}
  const picks: Picks = {}
  const rows = DAYS.flatMap(day => {
    const squad = lineupFor(lineups, day)?.squad
    if (!squad) return []
    picks[day] = inTeam(stored[day], squad)
    const lock = days.find(d => d.day === day)!.lock_at
    return [{
      day, locked: win.day > day,
      closes: new Date(lock).toLocaleString('en-NZ', { timeZone: 'Pacific/Auckland', weekday: 'short', hour: 'numeric', minute: '2-digit' }),
      players: Object.values(squad).map(id => ({ id, name: names.get(id) ?? 'Player' })).sort((a, b) => a.name.localeCompare(b.name)),
    }]
  })
  return (
    <>
      <header style={{ padding: '30px 0 14px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <AvatarPicker association={manager.association} image={manager.avatar_image} frame={manager.avatar_frame} />
        <div style={{ minWidth: 0 }}>
        <h1 style={{ fontSize: 'clamp(28px, 7.4vw, 54px)', overflowWrap: 'anywhere' }}>{manager.team_name}</h1>
        <p style={{ fontSize: '15px', color: '#dfe7f8', marginTop: '8px' }}>{manager.real_name}, {manager.association}</p>
        </div>
      </header>
      <GradeTabs grade={grade} path="/nfc/team" />
      {players.length < SLOTS.length && !inForce   // too few to fill a team yet
        ? <p className="nfc-panel" style={{ padding: '24px 20px', marginTop: '14px', fontSize: '16px' }}>Team selection opens once more {grade === 'mens' ? "men's" : "women's"} teams are named.</p>
        : <SquadBuilder key={`${grade}-${win.day}-${win.open}`} grade={grade} players={players} draft={start} savedAt={fresh ? saved.updated_at : null} confirmed={inForce} base={base} armbands={armbandsAhead(picks, inForce, win.day)}
            day={win.day} lockAt={win.lockAt} lockDay={win.day <= 4 ? dayName(win.day) : ''} readOnly={!!shut} readOnlyNote={shut ?? ''} />}
      {rows.length > 0 && <Captains key={`${grade}-${JSON.stringify(rows)}`} grade={grade} rows={rows} saved={picks} readOnly={!marketOpen && !isAdmin} />}
      <MyPoints days={days} lineups={lineups} games={games} everyone={everyone} picks={picks} />
    </>
  )
}
