import { nfcGate } from '@/lib/nfc/server'
import { nfcRecords, type Scope, type Side } from '@/lib/nfc/records'
import type { NfcGrade } from '@/lib/nfc/config'

const SIDES: [Side, string][] = [['bat', 'Batting'], ['pit', 'Pitching'], ['fld', 'Fielding']]
const SCOPES: [Scope, string][] = [['career', 'Career'], ['single', 'Single championship']]
const GRADES: [NfcGrade, string][] = [['mens', "Men's"], ['womens', "Women's"]]

export default async function NfcRecords({ searchParams }: { searchParams: Promise<{ grade?: string; scope?: string; side?: string }> }) {
  const q = await searchParams
  await nfcGate()
  const grade: NfcGrade = q.grade === 'womens' ? 'womens' : 'mens'
  const scope: Scope = q.scope === 'single' ? 'single' : 'career'
  const side: Side = q.side === 'pit' || q.side === 'fld' ? q.side : 'bat'
  const lists = await nfcRecords(grade, scope, side)

  const tabs = <T extends string>(label: string, options: [T, string][], on: T, key: string) => (
    <div className="nfc-nav" role="navigation" aria-label={label}>
      {options.map(([v, t]) => (
        <a key={v} href={`/nfc/records?${new URLSearchParams({ grade, scope, side, [key]: v })}`} aria-current={v === on ? 'page' : undefined}>{t}</a>
      ))}
    </div>
  )
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}>
        <h1>Records</h1>
        <p style={{ fontSize: '16px', lineHeight: 1.6, marginTop: '12px', color: '#dfe7f8', maxWidth: '56ch' }}>
          {scope === 'career'
            ? 'Career totals at the National Fastpitch Championship, for players with two or more championships.'
            : 'The best a player has done at one National Fastpitch Championship.'} Tap a record for the top 10.
        </p>
      </header>
      {tabs('Grade', GRADES, grade, 'grade')}
      {tabs('Records', SCOPES, scope, 'scope')}
      {tabs('Category', SIDES, side, 'side')}

      <div className="nfc-recs">
        {lists.map(l => {
          const first = l.rows.filter(r => r.rank === 1)
          return (
            <details key={l.key} className="nfc-panel nfc-rec">
              <summary>
                <div className="top">
                  <p className="cat nfc-narrow">{l.label}</p>
                  <p className="who">{first.length > 2 ? `${first.length} players level` : first.map(r => r.name).join(', ')}</p>
                </div>
                <span className="val nfc-wide">{l.rows[0].value}</span>
                <i className="arr" aria-hidden="true" />
              </summary>
              <ol>
                {l.note && <li style={{ fontSize: '14px', color: 'var(--nfc-dim)' }}>{l.note}.</li>}
                {l.rows.map(r => (
                  <li key={`${r.name} ${r.span} ${r.teams}`}>
                    <span className="rk">{r.rank}</span>
                    <span className="nm">{r.name}<small>{r.teams}, {r.span}</small></span>
                    <b>{r.value}</b>
                  </li>
                ))}
              </ol>
            </details>
          )
        })}
      </div>
      <p style={{ fontSize: '14px', lineHeight: 1.6, marginTop: '20px', color: 'var(--nfc-dim)', maxWidth: '68ch' }}>
        From the official stats of 12 championships, 2011/12 to 2025/26. There are no stats on file for 2014/15 or 2015/16, and no championship was played in 2021/22, so some careers are longer than shown here. ERA is over seven innings.
      </p>
    </>
  )
}
