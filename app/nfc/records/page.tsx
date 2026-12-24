import NavLink from '@/components/nfc/NavLink'
import { early, nfcGate } from '@/lib/nfc/server'
import { LOGOS } from '@/lib/nfc/config'
import { nfcRecords, nfcWinners, type Champion, type RecordRow, type Scope, type Side } from '@/lib/nfc/records'
import type { NfcGrade } from '@/lib/nfc/config'

type Tab = Side | 'win'
const SIDES: [Tab, string][] = [['bat', 'Batting'], ['pit', 'Pitching'], ['fld', 'Fielding'], ['win', 'Winners']]
const SCOPES: [Scope, string][] = [['career', 'Career'], ['single', 'Single championship']]
const GRADES: [NfcGrade, string][] = [['mens', "Men's"], ['womens', "Women's"]]

const FIRST = 10   // shown straight away; the rest of the top 50 is in the drop-down

const row = (r: RecordRow) => (
  <li key={`${r.name} ${r.span} ${r.teams}`} className={r.rank === 1 ? 'one' : undefined}>
    <span className="rk">{r.rank}</span>
    <span className="nm">{r.name}<small>{r.teams}{r.span && `, ${r.span}`}</small></span>
    <b>{r.value}</b>
  </li>
)

const champion = ({ season, team }: Champion) => (
  <li key={season}>
    <span className="yr">{season}</span>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <span className="lg">{team && LOGOS[team] && <img src={LOGOS[team].src} alt="" loading="lazy" />}</span>
    <span className="nm">{team ?? <small>Not played (Covid)</small>}</span>
  </li>
)

/* The first few of a list, with the rest behind a drop-down */
function List({ id, title, note, first, rest, more }: { id: string; title: string; note?: string; first: React.ReactNode[]; rest: React.ReactNode[]; more: string }) {
  return (
    <section id={id} className="nfc-panel nfc-rec">
      <h2 className="nfc-narrow">{title}</h2>
      {note && <p className="note">{note}</p>}
      <ol>{first}</ol>
      {rest.length > 0 && (
        <details>
          <summary>
            <span className="shut">{more}</span>
            <span className="open">Show fewer</span>
            <i className="arr" aria-hidden="true" />
          </summary>
          <ol>{rest}</ol>
        </details>
      )}
    </section>
  )
}

export default async function NfcRecords({ searchParams }: { searchParams: Promise<{ grade?: string; scope?: string; side?: string }> }) {
  const q = await searchParams
  const grade: NfcGrade = q.grade === 'womens' ? 'womens' : 'mens'
  const scope: Scope = q.scope === 'single' ? 'single' : 'career'
  const side: Tab = q.side === 'pit' || q.side === 'fld' || q.side === 'win' ? q.side : 'bat'
  const loading = early(Promise.all([side === 'win' ? [] : nfcRecords(grade, scope, side), side === 'win' ? nfcWinners(grade) : null]))
  await nfcGate()
  const [lists, winners] = await loading

  const tabs = <T extends string>(label: string, options: [T, string][], on: T, key: string) => (
    <div className="nfc-nav" role="navigation" aria-label={label}>
      {options.map(([v, t]) => (
        <NavLink key={v} href={`/nfc/records?${new URLSearchParams({ grade, scope, side, [key]: v })}`} current={v === on}>{t}</NavLink>
      ))}
    </div>
  )
  return (
    <>
      <header style={{ padding: '34px 0 16px' }}>
        <h1>Records</h1>
        <p style={{ fontSize: '16px', lineHeight: 1.6, marginTop: '12px', color: '#dfe7f8', maxWidth: '56ch' }}>
          {winners ? 'Who won each championship, and the players who have won the most.' : scope === 'career'
            ? 'Career totals at the National Fastpitch Championship, for players with two or more championships.'
            : 'The best a player has done at one National Fastpitch Championship.'}
        </p>
      </header>
      {tabs('Grade', GRADES, grade, 'grade')}
      {tabs('Category', SIDES, side, 'side')}
      {!winners && tabs('Records', SCOPES, scope, 'scope')}

      {!winners && <nav className="nfc-nav nfc-jump" aria-label="Jump to a record">
        {lists.map(l => <a key={l.key} href={`#${l.key}`}>{l.label}</a>)}
      </nav>}

      <div className="nfc-recs">
        {lists.map(l => (
          <List key={l.key} id={l.key} title={l.label} note={l.note && `${l.note}.`} first={l.rows.slice(0, FIRST).map(row)} rest={l.rows.slice(FIRST).map(row)}
            more={`Show the ${l.rows.length === 50 ? 'top 50' : `full list of ${l.rows.length}`}`} />
        ))}
        {winners && <>
          <List id="champions" title={`${grade === 'mens' ? "Men's" : "Women's"} champions`} first={winners.champions.slice(0, FIRST).map(champion)} rest={winners.champions.slice(FIRST).map(champion)}
            more={`Show every champion back to ${winners.champions.at(-1)!.season}`} />
          <List id="players" title="Players with the most championships" first={winners.players.slice(0, FIRST).map(row)} rest={winners.players.slice(FIRST).map(row)}
            more={`Show all ${winners.players.length} winners`} />
        </>}
      </div>
      <p style={{ fontSize: '14px', lineHeight: 1.6, marginTop: '20px', color: 'var(--nfc-dim)', maxWidth: '68ch' }}>
        {winners
          ? 'Champions include the National League years from 2002/03 and the last Interprovincials in 2001/02. Player wins come from the official stats, which start in 2011/12 and have nothing for 2014/15 or 2015/16. Wins from other years are added as they are confirmed, so some players have won more than shown here.'
          : 'From the official stats of 12 championships, 2011/12 to 2025/26. There are no stats on file for 2014/15 or 2015/16, and no championship was played in 2021/22, so some careers are longer than shown here. ERA is over seven innings.'}
      </p>
    </>
  )
}
