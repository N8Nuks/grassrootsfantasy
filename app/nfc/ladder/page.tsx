import GradeTabs from '@/components/nfc/GradeTabs'
import { MIN_MANAGERS_TO_RANK, NFC_PUBLIC, NO_ASSOCIATION } from '@/lib/nfc/config'
import { createAdminClient } from '@/lib/supabase/admin'
import { nfcGate } from '@/lib/nfc/server'

/* Before the first day is scored this lists who is in. Points, daily winners
   and tie-breaks arrive with the scoring stage. */
export default async function NfcLadder({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const grade = (await searchParams).grade === 'womens' ? 'womens' : 'mens'
  await nfcGate()
  const db = createAdminClient()
  const { data: squads, error } = await db.from('nfc_squads').select('user_id').eq('grade', grade).not('confirmed', 'is', null)
  if (error) throw new Error(`nfc_squads: ${error.message}`)
  const ids = (squads ?? []).map(s => s.user_id)
  const [{ data: managers }, { data: staff }] = ids.length
    ? await Promise.all([
        db.from('nfc_managers').select('user_id, real_name, team_name, association').in('user_id', ids).order('team_name'),
        db.from('profiles').select('id').eq('is_admin', true),
      ])
    : [{ data: [] }, { data: [] }]
  const staffIds = new Set((staff ?? []).map(s => s.id))
  // Staff can't win: hidden from the public ladder, marked in the preview
  const teams = (managers ?? []).filter(m => !NFC_PUBLIC || !staffIds.has(m.user_id))
  const count = new Map<string, number>()
  for (const t of teams) if (t.association !== NO_ASSOCIATION) count.set(t.association, (count.get(t.association) ?? 0) + 1)
  const assocs = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))

  return (
    <>
      <header style={{ padding: '34px 0 16px' }}><h1>Ladders</h1></header>
      <GradeTabs grade={grade} path="/nfc/ladder" />
      <section className="nfc-panel" style={{ padding: '24px 20px', margin: '14px 0' }}>
        <h2>Teams in</h2>
        <p style={{ fontSize: '16px', lineHeight: 1.6, margin: '10px 0', color: '#dfe7f8' }}>{teams.length ? 'Points start on Thursday 18 February.' : 'No confirmed teams yet. Points start on Thursday 18 February.'}</p>
        {teams.length > 0 && (
          <table className="nfc-tab">
            <thead><tr><th>Team</th><th>Association</th></tr></thead>
            <tbody>{teams.map(t => (
              <tr key={t.user_id}><td><b>{t.team_name}</b><br /><span style={{ color: 'var(--nfc-dim)' }}>{t.real_name}{staffIds.has(t.user_id) ? ' (staff, not ranked)' : ''}</span></td><td>{t.association}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <section className="nfc-panel" style={{ padding: '24px 20px' }}>
        <h2>Associations</h2>
        <p style={{ fontSize: '16px', lineHeight: 1.6, margin: '10px 0', color: '#dfe7f8' }}>The top three managers from each association add up. It takes {MIN_MANAGERS_TO_RANK} to be ranked.</p>
        {assocs.length > 0 && (
          <table className="nfc-tab">
            <thead><tr><th>Association</th><th>Managers</th></tr></thead>
            <tbody>{assocs.map(([a, n]) => <tr key={a}><td>{a}</td><td>{n >= MIN_MANAGERS_TO_RANK ? n : `${n}, needs ${MIN_MANAGERS_TO_RANK - n} more`}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  )
}
