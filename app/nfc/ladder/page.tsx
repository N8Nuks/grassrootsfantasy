import GradeTabs from '@/components/nfc/GradeTabs'
import { MIN_MANAGERS_TO_RANK } from '@/lib/nfc/config'
import NfcAvatar from '@/components/nfc/NfcAvatar'
import Sponsors from '@/components/nfc/Sponsors'
import { nfcLadder, type LadderRow } from '@/lib/nfc/ladder'
import { showPoints } from '@/lib/nfc/scoring'
import { early, nfcGate } from '@/lib/nfc/server'
import { dayName } from '@/lib/nfc/window'

const FIRST = 100   // shown straight away, plus your own team wherever it is

export default async function NfcLadder({ searchParams }: { searchParams: Promise<{ grade?: string; all?: string }> }) {
  const q = await searchParams
  const grade = q.grade === 'womens' ? 'womens' : 'mens'
  const loading = early(nfcLadder(grade))
  const { user } = await nfcGate()
  const { started, assocs, rows: table, high } = await loading

  const shown = q.all === '1' ? table : table.slice(0, FIRST)
  const mine = table.find(r => r.id === user?.id)
  const below = mine && !shown.includes(mine) ? mine : null

  const lead = { fontSize: '16px', lineHeight: 1.6, margin: '10px 0', color: '#dfe7f8' } as const
  const box = { padding: '24px 18px', margin: '14px 0' } as const
  const dim = { color: 'var(--nfc-dim)', fontSize: '14px' } as const
  const line = (r: LadderRow) => (
    <tr key={r.id} style={r.id === user?.id ? { background: '#ffd84a1f' } : undefined}>
      {started.length > 0 && <td>{r.rank}</td>}
      <td>
        <div style={{ display: 'flex', gap: '11px' }}>
          <NfcAvatar association={r.association} image={r.image} frame={r.frame} size={40} />
          <div style={{ minWidth: 0 }}>
            <b style={{ overflowWrap: 'anywhere' }}>{r.team}</b>
            <span style={{ ...dim, display: 'block' }}>{r.name}{started.length > 0 ? `, ${r.association}` : ''}{r.staff ? ' (staff)' : ''}</span>
            {started.length > 1 && <span style={{ ...dim, display: 'block' }}>{started.map(d => `${dayName(d.day).slice(0, 3)} ${showPoints(r.days[d.day - 1])}`).join(', ')}</span>}
          </div>
        </div>
      </td>
      <td>{started.length ? showPoints(r.total) : r.association}</td>
    </tr>
  )
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Ladders</h1></header>
      <GradeTabs grade={grade} path="/nfc/ladder" />
      <div className="nfc-panel" style={{ padding: '16px 18px', margin: '14px 0 0' }}><Sponsors size={16} /></div>

      {started.length > 0 && (
        <section className="nfc-panel" style={box}>
          <h2>Best of the day</h2>
          <table className="nfc-tab" style={{ marginTop: '8px' }}>
            <tbody>{started.map(d => (
              <tr key={d.day}>
                <td>{dayName(d.day)}{!d.confirmed && <span style={{ ...dim, display: 'block' }}>Provisional</span>}</td>
                <td><b>{d.best.length ? d.best.join(', ') : 'No points yet'}</b></td>
                <td>{showPoints(d.high)}</td>
              </tr>
            ))}</tbody>
          </table>
          {high.points > 0 && (
            <p style={{ ...lead, marginBottom: 0 }}>
              <span className="nfc-narrow" style={{ color: 'var(--nfc-gold)', fontSize: '18px', display: 'block' }}>All Time High Score</span>
              <b>{showPoints(high.points)}</b>, {high.teams.join(', ')}
              {high.tied > high.teams.length && <span style={{ ...dim, display: 'block' }}>{high.tied} teams tied. Decided on countback.</span>}
            </p>
          )}
        </section>
      )}

      <section className="nfc-panel" style={box}>
        <h2>{started.length ? 'Overall' : 'Teams in'}</h2>
        {!started.length && <p style={lead}>{table.length ? 'Points start on Thursday 18 February.' : 'No confirmed teams yet. Points start on Thursday 18 February.'}</p>}
        {started.some(d => !d.confirmed) && <p style={lead}>Provisional scores. They can change if the scorers make a correction.</p>}
        {table.length > 0 && (
          <table className="nfc-tab">
            <thead><tr>{started.length > 0 && <th style={{ width: '44px' }}>#</th>}<th>Team</th><th>{started.length ? 'Points' : 'Association'}</th></tr></thead>
            <tbody>
              {shown.map(line)}
              {below && <tr><td colSpan={started.length ? 3 : 2} style={dim}>Your team</td></tr>}
              {below && line(below)}
            </tbody>
          </table>
        )}
        {shown.length < table.length && (
          <p style={{ marginTop: '16px' }}><a className="nfc-btn nfc-btn-quiet" href={`/nfc/ladder?${grade === 'womens' ? 'grade=womens&' : ''}all=1`}>Show all {table.length.toLocaleString('en-NZ')} teams</a></p>
        )}
      </section>

      <section className="nfc-panel" style={box}>
        <h2>Associations</h2>
        <p style={lead}>The top three managers from each association add up. It takes {MIN_MANAGERS_TO_RANK} to be ranked.</p>
        {assocs.length > 0 && (
          <table className="nfc-tab">
            <thead><tr><th style={{ width: '44px' }}>#</th><th>Association</th><th>{started.length ? 'Top three' : 'Managers'}</th></tr></thead>
            <tbody>{assocs.map(a => (
              <tr key={a.name}>
                <td>{a.ranked && started.length ? assocs.filter(x => x.ranked && x.top > a.top).length + 1 : '–'}</td>
                <td>
                  <div style={{ display: 'flex', gap: '11px' }}>
                  <NfcAvatar association={a.name} image={null} frame="gold" size={40} />
                  <div>
                  <b>{a.name}</b>
                  <span style={{ ...dim, display: 'block' }}>
                    {a.ranked ? `${a.managers} managers${started.length ? `, average ${showPoints(a.average)}` : ''}` : `Needs ${MIN_MANAGERS_TO_RANK - a.managers} more to rank`}
                  </span>
                  </div>
                  </div>
                </td>
                <td>{started.length ? showPoints(a.top) : a.managers}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  )
}
