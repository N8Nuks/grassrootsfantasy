import GradeTabs from '@/components/nfc/GradeTabs'
import { MIN_MANAGERS_TO_RANK, NFC_PUBLIC } from '@/lib/nfc/config'
import NfcAvatar from '@/components/nfc/NfcAvatar'
import Sponsors from '@/components/nfc/Sponsors'
import { showPoints, standings } from '@/lib/nfc/scoring'
import { nfcDays, nfcGames, nfcCaptains, nfcGate, nfcLineups, nfcManagers } from '@/lib/nfc/server'
import { HIGH_SCORE_DAYS } from '@/lib/nfc/sponsors'
import { dayName } from '@/lib/nfc/window'
import { createAdminClient } from '@/lib/supabase/admin'

const COUNTED = 3   // an association's top three managers

export default async function NfcLadder({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  const { user } = await nfcGate()
  const db = createAdminClient()
  const [days, games, allLineups, captains, allManagers, staffRes] = await Promise.all([
    nfcDays(grade), nfcGames(grade), nfcLineups(grade), nfcCaptains(grade),
    nfcManagers(),
    db.from('profiles').select('id').eq('is_admin', true),
  ])
  if (staffRes.error) throw new Error('NFC ladder: could not load the staff list')
  const managers = new Map(allManagers.map(m => [m.user_id, m]))
  const staff = new Set(staffRes.data.map(s => s.id as string))

  // Staff can't win: left out once public. In the preview they rank, so it can be tested.
  const lineups = allLineups.filter(l => managers.has(l.user_id) && (!NFC_PUBLIC || !staff.has(l.user_id)))
  const table = standings(lineups, games, captains)
  const started = days.filter(d => games.some(g => g.day === d.day))

  // The prize for the best single day, over the first three days
  const early = table.map(r => ({ user_id: r.user_id, best: Math.max(...r.days.slice(0, HIGH_SCORE_DAYS)) }))
  const highScore = Math.max(0, ...early.map(r => r.best))

  const groups = new Map<string, typeof table>()
  for (const r of table) {
    const a = managers.get(r.user_id)!.association
    groups.set(a, [...(groups.get(a) ?? []), r])
  }
  const assocs = [...groups].map(([name, rows]) => ({
    name, managers: rows.length, ranked: rows.length >= MIN_MANAGERS_TO_RANK,
    top: rows.slice(0, COUNTED).reduce((n, r) => n + r.total, 0), average: Math.round(rows.reduce((n, r) => n + r.total, 0) / rows.length),
  })).sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.top - a.top || a.name.localeCompare(b.name))

  const lead = { fontSize: '16px', lineHeight: 1.6, margin: '10px 0', color: '#dfe7f8' } as const
  const box = { padding: '24px 18px', margin: '14px 0' } as const
  const dim = { color: 'var(--nfc-dim)', fontSize: '14px' } as const
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Ladders</h1></header>
      <GradeTabs grade={grade} path="/nfc/ladder" />
      <div className="nfc-panel" style={{ padding: '16px 18px', margin: '14px 0 0' }}><Sponsors size={16} /></div>

      {started.length > 0 && (
        <section className="nfc-panel" style={box}>
          <h2>Best of the day</h2>
          <table className="nfc-tab" style={{ marginTop: '8px' }}>
            <tbody>{started.map(d => {
              const high = Math.max(0, ...table.map(r => r.days[d.day - 1]))
              const top = high ? table.filter(r => r.days[d.day - 1] === high) : []
              return (
                <tr key={d.day}>
                  <td>{dayName(d.day)}{!d.confirmed_at && <span style={{ ...dim, display: 'block' }}>Provisional</span>}</td>
                  <td><b>{top.length ? top.map(r => managers.get(r.user_id)!.team_name).join(', ') : 'No points yet'}</b></td>
                  <td>{showPoints(high)}</td>
                </tr>
              )
            })}</tbody>
          </table>
          {highScore > 0 && (
            <p style={{ ...lead, marginBottom: 0 }}>
              <span className="nfc-narrow" style={{ color: 'var(--nfc-gold)', fontSize: '18px', display: 'block' }}>All Time High Score</span>
              <b>{showPoints(highScore)}</b>, {early.filter(r => r.best === highScore).map(r => managers.get(r.user_id)!.team_name).join(', ')}
            </p>
          )}
        </section>
      )}

      <section className="nfc-panel" style={box}>
        <h2>{started.length ? 'Overall' : 'Teams in'}</h2>
        {!started.length && <p style={lead}>{table.length ? 'Points start on Thursday 18 February.' : 'No confirmed teams yet. Points start on Thursday 18 February.'}</p>}
        {started.some(d => !d.confirmed_at) && <p style={lead}>Provisional scores. They can change if the scorers make a correction.</p>}
        {table.length > 0 && (
          <table className="nfc-tab">
            <thead><tr>{started.length > 0 && <th style={{ width: '44px' }}>#</th>}<th>Team</th><th>{started.length ? 'Points' : 'Association'}</th></tr></thead>
            <tbody>{table.map(r => {
              const m = managers.get(r.user_id)!
              return (
                <tr key={r.user_id} style={r.user_id === user?.id ? { background: '#ffd84a1f' } : undefined}>
                  {started.length > 0 && <td>{r.rank}</td>}
                  <td>
                    <div style={{ display: 'flex', gap: '11px' }}>
                    <NfcAvatar association={m.association} image={m.avatar_image} frame={m.avatar_frame} size={40} />
                    <div style={{ minWidth: 0 }}>
                    <b style={{ overflowWrap: 'anywhere' }}>{m.team_name}</b>
                    <span style={{ ...dim, display: 'block' }}>{m.real_name}{started.length > 0 ? `, ${m.association}` : ''}{staff.has(r.user_id) ? ' (staff)' : ''}</span>
                    {started.length > 1 && <span style={{ ...dim, display: 'block' }}>{started.map(d => `${dayName(d.day).slice(0, 3)} ${showPoints(r.days[d.day - 1])}`).join(', ')}</span>}
                    </div>
                    </div>
                  </td>
                  <td>{started.length ? showPoints(r.total) : m.association}</td>
                </tr>
              )
            })}</tbody>
          </table>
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
