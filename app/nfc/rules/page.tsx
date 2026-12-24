import { BATTING, MIN_MANAGERS_TO_RANK, PITCHING, STAR_CAP } from '@/lib/nfc/config'
import { nfcGate } from '@/lib/nfc/server'

const P = ({ children }: { children: React.ReactNode }) => <p style={{ fontSize: '16px', lineHeight: 1.65, color: '#dfe7f8', maxWidth: '68ch', marginTop: '10px' }}>{children}</p>
const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="nfc-panel" style={{ padding: '24px 20px', marginBottom: '14px' }}><h2>{title}</h2>{children}</section>
)
const Points = ({ caption, rows }: { caption: string; rows: [string, string][] }) => (
  <table className="nfc-tab">
    <thead><tr><th>{caption}</th><th>Points</th></tr></thead>
    <tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>
  </table>
)

export default async function NfcRules() {
  await nfcGate()
  return (
    <>
      <header style={{ padding: '34px 0 24px' }}><h1>Rules</h1></header>

      <Box title="Your squad">
        <P>Pick 16 players for {STAR_CAP} stars or less. Every player costs 5 to 10 stars, and the price stays the same all tournament.</P>
        <P>You need all 16 spots filled to confirm your team.</P>
        <table className="nfc-tab" style={{ marginTop: '12px' }}>
          <thead><tr><th>Spot</th><th style={{ textAlign: 'left' }}>What counts</th></tr></thead>
          <tbody>
            {[
              ['P1, one pitcher', 'Pitching, batting and running'],
              ['P2, one pitcher', 'Pitching only'],
              ['C, one catcher', 'Batting and running'],
              ['IF, four infielders', 'Batting and running'],
              ['OF, three outfielders', 'Batting and running'],
              ['DP, any position', 'Batting and running'],
              ['Bench, five in order', 'Scores only when covering'],
            ].map(([a, b]) => <tr key={a}><td>{a}</td><td style={{ textAlign: 'left', fontWeight: 400, whiteSpace: 'normal' }}>{b}</td></tr>)}
          </tbody>
        </table>
      </Box>

      <Box title="Your bench">
        <P>If one of your 11 doesn&apos;t play in a game, the first player on your bench who can play that spot, and did play, comes in and scores there. If nobody can cover, that spot scores nothing for that game.</P>
      </Box>

      <Box title="Points">
        <P>Every game counts the same, from Thursday morning to the finals. A player can&apos;t score below zero in a game.</P>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px 32px', marginTop: '14px' }}>
          <Points caption="Batting and running" rows={BATTING} />
          <Points caption="Pitching" rows={PITCHING} />
        </div>
      </Box>

      <Box title="Changes each night">
        <P>Squads lock at first pitch on Thursday. After each day&apos;s last game you can swap players between your bench and your 11, until first pitch the next morning.</P>
        <P>On Thursday night and Friday night you can also make one transfer: one player out, one in, still within {STAR_CAP} stars.</P>
        <P>If you make no changes, your team carries on as it is.</P>
        <P>Missed the start? You can still enter on Thursday or Friday night. You score from the next day.</P>
      </Box>

      <Box title="Ladders">
        <P>The overall winner in each grade has the most points across the four days. There is also a daily winner in each grade on Thursday, Friday and Saturday.</P>
        <P>A tie goes to the team with the highest single day, then to the team that spent fewer stars.</P>
        <P>The association ladder adds up the top three managers from each association. An association needs at least {MIN_MANAGERS_TO_RANK} managers to be ranked.</P>
      </Box>

      <Box title="Scores and who can play">
        <P>Scores are provisional each night and can change if the scorers make a correction. The final result is confirmed on Sunday evening.</P>
        <P>Anyone can play, including players in the tournament. You enter with your real name. Black Diamond Labs staff can&apos;t win.</P>
      </Box>
    </>
  )
}
