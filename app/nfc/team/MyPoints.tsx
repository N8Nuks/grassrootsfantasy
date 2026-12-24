import type { Picks } from '@/lib/nfc/captains'
import { slotDef, type NfcPlayer } from '@/lib/nfc/squad'
import { lineupFor, scoreDay, showPoints, type Lineup, type NfcGame } from '@/lib/nfc/scoring'
import { dayName, type NfcDay } from '@/lib/nfc/window'

export default function MyPoints({ days, lineups, games, everyone, picks }: { days: NfcDay[]; lineups: Lineup[]; games: NfcGame[]; everyone: NfcPlayer[]; picks: Picks }) {
  const byId = new Map(everyone.map(p => [p.id, p]))
  const scored = days.flatMap(d => {
    const played = games.filter(g => g.day === d.day)
    const l = lineupFor(lineups, d.day)
    return played.length && l ? [{ d, ...scoreDay(l.squad, played, picks[d.day]) }] : []
  }).reverse()
  if (!scored.length) return null
  const total = scored.reduce((n, s) => n + s.total, 0)
  return (
    <section style={{ marginTop: '34px' }}>
      <h2>My points <span style={{ color: 'var(--nfc-gold)' }}>{showPoints(total)}</span></h2>
      {scored.map(({ d, total: t, slots }, i) => (
        <details key={d.day} className="nfc-panel" open={i === 0} style={{ marginTop: '12px', padding: '4px 16px' }}>
          <summary style={{ cursor: 'pointer', padding: '13px 0', fontSize: '17px', fontWeight: 800 }}>
            {dayName(d.day)}: {showPoints(t)}
            {!d.confirmed_at && <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--nfc-dim)', marginLeft: '10px' }}>Provisional</span>}
          </summary>
          <table className="nfc-tab">
            <tbody>
              {slots.map(s => (
                <tr key={s.slot}>
                  <td style={{ width: '64px', color: 'var(--nfc-dim)' }}>{slotDef(s.slot)?.label}</td>
                  <td>
                    {byId.get(s.playerId)?.name ?? 'Player'}
                    {s.times > 1 && <b style={{ color: 'var(--nfc-gold)' }}> {s.times === 2 ? 'Captain' : 'Vice Captain'} {s.times}×</b>}
                    <span style={{ display: 'block', fontSize: '13px', color: 'var(--nfc-dim)' }}>{s.games === 0 ? 'No games' : s.games === 1 ? '1 game' : `${s.games} games`}</span>
                  </td>
                  <td>{showPoints(s.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </section>
  )
}
