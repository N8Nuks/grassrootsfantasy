import { normName, snapName } from '@/lib/nameMatch'
import { MAX_STARS, MIN_STARS, type Pos } from './config'

/* Reads pasted team lists and opt-out lists for the owner's Players page.
   Only an exact name (ignoring capitals, macrons and hyphens) is treated as
   the same person. Anything close is shown to the owner, never guessed. */

export type RosterPlayer = {
  id: string; name: string; association: string; team: string | null; positions: string[]; stars: number
  named: boolean; signed_in: boolean; active: boolean
  under18: boolean; consent: boolean
}

export const POSITIONS: Pos[] = ['P', 'C', 'IF', 'OF']
const POSITION_WORDS: Record<string, Pos> = {
  p: 'P', c: 'C', if: 'IF', of: 'OF', '1b': 'IF', '2b': 'IF', '3b': 'IF', ss: 'IF', lf: 'OF', cf: 'OF', rf: 'OF',
}
export const tidyPositions = (list: string[]) => POSITIONS.filter(p => list.includes(p))

export type TeamRow = {
  id: string | null; name: string; positions: string[]; stars: number; under18: boolean; consent: boolean
  was: { team: string | null; positions: string[]; stars: number; active: boolean } | null
}
export type TeamCheck = { rows: TeamRow[]; leaving: RosterPlayer[]; problems: string[]; notes: string[] }

const lines = (text: string) => text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(l => l.replace(/[,\t"]/g, '').trim())
const nameOf = (line: string) => line.split(/[,\t]/)[0].replace(/^"|"$/g, '').replace(/\s+/g, ' ').trim()
const isHeader = (line: string) => /^(player|name|full name|player name)$/i.test(nameOf(line))
const where = (p: RosterPlayer) => `${p.name} (${p.team ?? 'no team'}, ${p.stars} stars)`

/* One player a line: name, position, stars. Position and stars can be left out
   for someone already in the database, which keeps what they have. U18 marks an
   under-18 and "consent" says a parent has agreed; under18 carries what the
   NFSPL side of GF already knows. */
export function checkTeam(text: string, team: string, everyone: RosterPlayer[], held: Record<string, number>, under18: Map<string, boolean>): TeamCheck {
  const out: TeamCheck = { rows: [], leaving: [], problems: [], notes: [] }
  const byName = new Map(everyone.map(p => [normName(p.name), p]))
  const seen = new Set<string>()
  const list = lines(text)
  for (const line of list[0] && isHeader(list[0]) ? list.slice(1) : list) {
    const name = nameOf(line)
    const key = normName(name)
    if (!key) { out.problems.push(`No name on this line: ${line}`); continue }
    if (seen.has(key)) { out.problems.push(`${name} is on the list twice.`); continue }
    seen.add(key)

    const positions: string[] = [], stars: number[] = [], unread: string[] = []
    let u18 = false, consent = false
    for (const word of line.split(/[,\t]/).slice(1).join(' ').split(/[\s"/&+★*]+/).filter(Boolean)) {
      const pos = POSITION_WORDS[word.toLowerCase()]
      if (pos) positions.push(pos)
      else if (/^(u|under)-?18s?$/i.test(word)) u18 = true
      else if (/^consent(ed)?$/i.test(word)) u18 = consent = true
      else if (/^\d+$/.test(word)) stars.push(Number(word))
      else if (!/^stars?$/i.test(word)) unread.push(word)
    }
    if (unread.length) { out.problems.push(`${name}: can't read "${unread.join(' ')}". Use name, position, stars.`); continue }
    if (stars.length > 1) { out.problems.push(`${name} has more than one star value.`); continue }
    if (stars.length && (stars[0] < MIN_STARS || stars[0] > MAX_STARS)) { out.problems.push(`${name}: stars must be ${MIN_STARS} to ${MAX_STARS}, not ${stars[0]}.`); continue }

    const old = byName.get(key) ?? null
    const row: TeamRow = {
      id: old?.id ?? null, name: old?.name ?? name,
      positions: positions.length ? tidyPositions(positions) : old?.positions ?? [], stars: stars[0] ?? old?.stars ?? 0,
      under18: u18 || !!old?.under18 || (!old && under18.has(key)), consent: consent || !!old?.consent || (!old && under18.get(key) === true),
      was: old && { team: old.team, positions: old.positions, stars: old.stars, active: old.active },
    }
    if (!old) {
      const close = snapName(name, everyone)
      if (close) out.notes.push(`${name} is new, but looks like ${where(close)}. If they are the same person, use that spelling.`)
      const need = [!row.positions.length && 'a position', !row.stars && 'stars'].filter(Boolean)
      if (need.length) { out.problems.push(`${name} is new, so needs ${need.join(' and ')}.${close ? ` Or did you mean ${where(close)}?` : ''}`); continue }
    }
    const fixed = old && fixedProblem(old, row, held[old.id] ?? 0)
    if (fixed) { out.problems.push(fixed); continue }
    out.rows.push(row)
  }
  if (!seen.size) out.problems.push('Paste at least one player.')
  out.leaving = everyone.filter(p => p.active && p.team === team && !seen.has(normName(p.name)))
  for (const p of out.leaving) if (held[p.id]) out.notes.push(`${p.name} is in ${teams(held[p.id])} and stays there, but nobody else can pick them.`)
  return out
}

const teams = (n: number) => `${n} confirmed ${n === 1 ? 'team' : 'teams'}`

/* Once a confirmed team has a player, changing his stars could put that team
   over 100, and taking a position away could leave him in a spot he can't play. */
export function fixedProblem(old: { name: string; positions: string[]; stars: number }, next: { positions: string[]; stars: number }, held: number): string | null {
  if (!held) return null
  if (next.stars !== old.stars) return `${old.name} is in ${teams(held)}, so has to stay on ${old.stars} stars.`
  const lost = old.positions.filter(p => !next.positions.includes(p))
  return lost.length ? `${old.name} is in ${teams(held)}, so has to keep ${lost.join(' and ')}.` : null
}

/* signed_in is true for everyone (all NFC players sign in with Softball NZ);
   false means the player has opted out. */
export type OptOutCheck = { rows: RosterPlayer[]; already: number; unmatched: string[] }
export function checkOptOuts(text: string, everyone: RosterPlayer[]): OptOutCheck {
  const byName = new Map(everyone.map(p => [normName(p.name), p]))
  const out: OptOutCheck = { rows: [], already: 0, unmatched: [] }
  const seen = new Set<string>()
  const list = lines(text)
  for (const line of list[0] && isHeader(list[0]) ? list.slice(1) : list) {
    const name = nameOf(line), key = normName(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const p = byName.get(key)
    if (!p) { const close = snapName(name, everyone); out.unmatched.push(close ? `${name} (did you mean ${where(close)}?)` : name) }
    else if (!p.signed_in) out.already++
    else out.rows.push(p)
  }
  return out
}
