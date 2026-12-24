import { MAX_STARS, MIN_STARS, SLOTS, STAR_CAP, type NfcGrade } from './config'

/* Squad rules in one place. The builder uses them to guide the manager and the
   save route runs the same checks again, so the two can't drift apart. */

export type NfcPlayer = {
  id: string; name: string; grade: NfcGrade; association: string; team: string | null
  positions: string[]; stars: number
}
export type Squad = Record<string, string>   // slot -> player id; empty slots are left out

const SLOT = new Map(SLOTS.map(s => [s.slot, s]))
export const slotDef = (slot: string) => SLOT.get(slot)

export const eligible = (slot: string, positions: string[]) => {
  const d = SLOT.get(slot)
  return !!d && (d.need === null || positions.includes(d.need))
}

export const emptySlots = (squad: Squad) => SLOTS.filter(s => !squad[s.slot])

export const starsUsed = (squad: Squad, byId: Map<string, NfcPlayer>) =>
  Object.values(squad).reduce((n, id) => n + (byId.get(id)?.stars ?? 0), 0)

/* The most that can go on one spot while still leaving enough to fill every
   other empty spot with a 5-star player. For a filled spot, its own player's
   stars come back first. */
export function maxForSlot(slot: string, squad: Squad, byId: Map<string, NfcPlayer>) {
  const rest: Squad = { ...squad }
  delete rest[slot]
  const others = emptySlots(rest).length - 1
  return Math.min(MAX_STARS, STAR_CAP - starsUsed(rest, byId) - others * MIN_STARS)
}

/* Returns the first problem, or null if the squad can be saved.
   confirm = true also needs all 16 spots filled. */
export function squadProblem(squad: Squad, byId: Map<string, NfcPlayer>, confirm: boolean): string | null {
  const seen = new Set<string>()
  for (const [slot, id] of Object.entries(squad)) {
    const d = SLOT.get(slot)
    if (!d) return 'That spot does not exist.'
    const p = byId.get(id)
    if (!p) return 'One of your players is no longer available. Choose someone else for that spot.'
    if (seen.has(id)) return `${p.name} is in your squad twice.`
    seen.add(id)
    if (!eligible(slot, p.positions)) return `${p.name} can't play ${d.label}.`
  }
  const used = starsUsed(squad, byId)
  if (used > STAR_CAP) return `Your squad is ${used} stars. The limit is ${STAR_CAP}.`
  if (confirm) {
    const empty = emptySlots(squad)
    if (empty.length) return `Fill all 16 spots first. Still empty: ${empty.map(s => s.label).join(', ')}.`
  }
  return null
}
