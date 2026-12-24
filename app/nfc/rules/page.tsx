import { BATTING, MIN_MANAGERS_TO_RANK, PITCHING, STAR_CAP } from '@/lib/nfc/config'
import { CAPTAIN, VICE } from '@/lib/nfc/captains'
import { nfcGate } from '@/lib/nfc/server'
import { PRIZES, PRIZES_BY } from '@/lib/nfc/sponsors'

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
        <P>On the field: two pitchers, a catcher, four infielders, three outfielders and a DP who can be any position. On the bench: five players from any position.</P>
      </Box>

      <Box title="Points">
        <P>All 16 of your players score, including your bench. Every point they make in every game that day goes to your team. If a player misses a game, they just don&apos;t score in that one.</P>
        <P>Every player scores everything they do. A pitcher who bats scores for both, and so does an outfielder who pitches.</P>
        <P>Every game counts the same, from Thursday morning to the finals. A player can&apos;t score below zero in a game.</P>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px 32px', marginTop: '14px' }}>
          <Points caption="Batting and running" rows={BATTING} />
          <Points caption="Pitching" rows={PITCHING} />
        </div>
      </Box>

      <Box title="Captain for the Day">
        <P>Choose a Captain and a Vice Captain for each day. Your Captain scores {CAPTAIN}× everything they make that day, and your Vice Captain {VICE}×.</P>
        <P>In the tournament, each player can be your Captain once and your Vice Captain once, on different days. Pick your days.</P>
        <P>You can choose or change them up to first pitch that day, Sunday included. You can also set all four days ahead.</P>
        <P>If your Captain doesn&apos;t play that day, nobody takes the {CAPTAIN}×.</P>
      </Box>

      <Box title="Transfers">
        <P>Squads lock at first pitch on Thursday.</P>
        <P>You can make up to two transfers on Thursday night and one on Friday night. Each transfer is one player out and one in, still within {STAR_CAP} stars.</P>
        <P>You can&apos;t transfer out a player who is your Captain or Vice Captain for a day still to come. Take the armband off them first, then make the transfer, so you never lose a Captain by accident.</P>
        <P>Transfers open after the day&apos;s last game and close at first pitch the next morning.</P>
        <P>After Friday night your team is locked. If you make no changes, your team carries on as it is.</P>
        <P>Missed the start? You can still enter on Thursday or Friday night. You score from the next day.</P>
      </Box>

      <Box title="Ladders">
        <P>The overall winner in each grade has the most points across the four days. There is also a daily winner in each grade on Thursday, Friday and Saturday.</P>
        <P>A tie goes to the team with the highest single day, then to the team that spent fewer stars.</P>
        <P>The association ladder adds up the top three managers from each association. An association needs at least {MIN_MANAGERS_TO_RANK} managers to be ranked.</P>
      </Box>

      <Box title="Prizes">
        <P>There are two prizes in each grade, supplied by {PRIZES_BY.name}.</P>
        {PRIZES.map(([t, d]) => <P key={t}><b>{t}:</b> {d}</P>)}
        <P>If two teams tie for the All Time High Score, both win. If three or more tie, it goes to countback: whoever had the most points on the ladder the day before the score was made, then the day before that, until they are split. Teams that can&apos;t be split share it.</P>
        <P>Daily winners get a shout-out on our social media.</P>
      </Box>

      <Box title="Scores and who can play">
        <P>Scores are provisional each night and can change if the scorers make a correction. The final result is confirmed on Sunday evening.</P>
        <P>Anyone can play, including players in the tournament. You enter with your real name. Black Diamond Labs staff can&apos;t win.</P>
      </Box>
    </>
  )
}
