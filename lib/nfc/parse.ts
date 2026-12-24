import { snapName } from '@/lib/nameMatch'
import { STAT_COLS, type StatLine } from './scoring'
import type { NfcPlayer } from './squad'

/* Reads one game's stats: the same columns as the NFSPL round file, plus
   bb_pit for walks a pitcher gives up. Commas or tabs. Only players from the
   two teams are matched, so a name can't land on someone in another game. */
export type Parsed = { lines: Record<string, StatLine>; unmatched: string[]; warnings: string[]; error: string | null }

export function parseGame(csv: string, pool: NfcPlayer[]): Parsed {
  const out: Parsed = { lines: {}, unmatched: [], warnings: [], error: null }
  const fail = (error: string) => ({ ...out, error })
  const rows = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.replace(/[,\t]/g, '').trim())
  if (rows.length < 2) return fail('Paste the header row and at least one player.')
  const sep = rows[0].includes('\t') ? '\t' : ','
  const cells = (l: string) => l.split(sep).map(c => c.trim().replace(/^"(.*)"$/, '$1').trim())
  const header = cells(rows[0]).map(h => h.toLowerCase())
  const nameAt = header.indexOf('player')
  if (nameAt < 0) return fail('The first row needs a "player" column.')
  const missing = STAT_COLS.filter(c => !header.includes(c))
  if (missing.length) out.warnings.push(`Not in this file, so counted as zero: ${missing.join(', ')}.`)

  for (const row of rows.slice(1)) {
    const c = cells(row)
    const name = c[nameAt]
    if (!name) continue
    const at = header.indexOf('gp')
    if (at >= 0 && c[at] !== undefined && c[at] !== '' && Number(c[at]) === 0) continue   // listed, didn't play
    const line: StatLine = {}
    for (const k of STAT_COLS) {
      const text = c[header.indexOf(k)] ?? ''
      if (header.indexOf(k) < 0 || text === '') continue
      const v = Number(text)
      if (!Number.isFinite(v) || v < 0) return fail(`${name}: "${text}" under ${k} is not a number.`)
      if (k === 'ip' ? !/^\d+(\.[012])?0*$/.test(text) : !Number.isInteger(v)) {
        return fail(k === 'ip' ? `${name}: innings must end in .0, .1 or .2, not ${text}.` : `${name}: ${k} must be a whole number, not ${text}.`)
      }
      if (v) line[k] = v
    }
    const p = snapName(name, pool)
    if (!p) { out.unmatched.push(name); continue }
    if (out.lines[p.id]) return fail(`${p.name} is in the file twice.`)
    if (p.name.toLowerCase() !== name.toLowerCase()) out.warnings.push(`"${name}" was read as ${p.name}.`)
    const hits = (line.singles ?? 0) + (line.doubles ?? 0) + (line.triples ?? 0) + (line.hr ?? 0)
    if (hits > (line.ab ?? 0)) out.warnings.push(`${p.name} has ${hits} hits from ${line.ab ?? 0} at bats.`)
    out.lines[p.id] = line
  }
  if (!Object.keys(out.lines).length) return fail('None of these names match a player on either team.')
  const wins = Object.values(out.lines).reduce((n, l) => n + (l.win ?? 0), 0)
  if (header.includes('win') && wins !== 1) out.warnings.push(`This game has ${wins} winning pitchers. It should have one.`)
  return out
}
