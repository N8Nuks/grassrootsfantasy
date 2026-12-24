/* GF NFC edition — everything the section runs on that isn't in the database.

   HIDDEN: while NFC_PUBLIC is false, every /nfc page and /api/nfc route returns
   "not found" to everyone except admins (proxy.ts, app/nfc/layout.tsx and each
   route all check). To release the section, set it to true and deploy. */
export const NFC_PUBLIC = false

/* Set in the browser when a reset link is asked for from the NFC */
export const RESET_FROM = 'gf-reset-from'

export const isNfcPath = (path: string) =>
  path === '/nfc' || path.startsWith('/nfc/') || path.startsWith('/api/nfc/')

export type NfcGrade = 'mens' | 'womens'
export type Pos = 'P' | 'C' | 'IF' | 'OF'

export const STAR_CAP = 100
export const MIN_STARS = 5
export const MAX_STARS = 10

export type SlotDef = { slot: string; label: string; need: Pos | null; live: boolean }

/* 16 spots: 11 on the field, 5 on the bench. All 16 score. need = null means any position. */
export const SLOTS: SlotDef[] = [
  { slot: 'P1', label: 'P', need: 'P', live: true },
  { slot: 'P2', label: 'P', need: 'P', live: true },
  { slot: 'C', label: 'C', need: 'C', live: true },
  { slot: 'IF1', label: 'IF', need: 'IF', live: true },
  { slot: 'IF2', label: 'IF', need: 'IF', live: true },
  { slot: 'IF3', label: 'IF', need: 'IF', live: true },
  { slot: 'IF4', label: 'IF', need: 'IF', live: true },
  { slot: 'OF1', label: 'OF', need: 'OF', live: true },
  { slot: 'OF2', label: 'OF', need: 'OF', live: true },
  { slot: 'OF3', label: 'OF', need: 'OF', live: true },
  { slot: 'DP', label: 'DP', need: null, live: true },
  { slot: 'BN1', label: 'Bench', need: null, live: false },
  { slot: 'BN2', label: 'Bench', need: null, live: false },
  { slot: 'BN3', label: 'Bench', need: null, live: false },
  { slot: 'BN4', label: 'Bench', need: null, live: false },
  { slot: 'BN5', label: 'Bench', need: null, live: false },
]

/* Card colours come from the association, never from the star value. */
export type Kit = { name: string; base: string; deep: string; light: string; trim: string; pattern: string }
export const KITS: Record<string, Kit> = {
  AKL: { name: 'Auckland', base: '#0a4fb4', deep: '#03204f', light: '#2f86ee', trim: '#ffffff', pattern: '#ffffff' },
  NHB: { name: 'North Harbour', base: '#6d1030', deep: '#22040e', light: '#a02048', trim: '#ffffff', pattern: '#000000' },
  HBY: { name: "Hawke's Bay", base: '#101114', deep: '#020203', light: '#2c2f35', trim: '#ffffff', pattern: '#ffffff' },
  HUT: { name: 'Hutt Valley', base: '#067034', deep: '#032a12', light: '#149a4c', trim: '#ffd91c', pattern: '#ffdf2a' },
  WGN: { name: 'Wellington', base: '#14130a', deep: '#040403', light: '#2e2b14', trim: '#ffcf10', pattern: '#ffcf10' },
  CAN: { name: 'Canterbury', base: '#b80f16', deep: '#4c0407', light: '#e6252c', trim: '#17171a', pattern: '#000000' },
  SPR: { name: 'Southern Pride', base: '#0c3890', deep: '#03163e', light: '#1f5fd0', trim: '#ff8416', pattern: '#ff8416' },
  CMK: { name: 'Counties Manukau', base: '#161214', deep: '#040404', light: '#2e2226', trim: '#e41c26', pattern: '#ec222c' },
}
const PLAIN: Kit = { name: '', base: '#1b2233', deep: '#080b12', light: '#33405c', trim: '#c9d2de', pattern: '#ffffff' }
export const kitOf = (code: string): Kit => KITS[code] ?? PLAIN

/* Every association a manager can play for — not just the ones at the
   tournament. To be checked against Softball NZ's own list before release. */
export const ASSOCIATIONS = [
  'Auckland', 'Bay of Islands', 'Canterbury', 'Central Otago', 'Counties Manukau', 'Eastern Southland',
  'Franklin', "Hawke's Bay", 'Hutt Valley', 'Manawatū', 'Marlborough', 'Mid Canterbury', 'Nelson',
  'North Harbour', 'Otago', 'South Canterbury', 'Southland', 'Tairāwhiti', 'Waikato', 'Wellington',
  'Western Bay of Plenty', 'Whanganui',
  'Softball NZ',   // for anyone without an association, like Generic in the NFSPL
]
/* Association logos (supplied by Nate, 24 Dec 2026), cut out so they sit on any
   colour. disc is what goes behind one on a round icon. */
export const LOGOS: Record<string, { src: string; disc: string; fill?: number }> = {
  Auckland: { src: '/nfc/logos/auckland.webp', disc: '#fff', fill: 90 },
  'North Harbour': { src: '/nfc/logos/north-harbour.webp', disc: '#fff', fill: 76 },
  "Hawke's Bay": { src: '/nfc/logos/hawkes-bay.webp', disc: '#050505', fill: 78 },
  'Hutt Valley': { src: '/nfc/logos/hutt-valley.webp', disc: '#067034', fill: 78 },
  Wellington: { src: '/nfc/logos/wellington.webp', disc: '#f8c94e', fill: 100 },
  Canterbury: { src: '/nfc/logos/canterbury.webp', disc: '#080808', fill: 84 },
  'Southern Pride': { src: '/nfc/logos/southern-pride.webp', disc: '#fff', fill: 76 },
  'Counties Manukau': { src: '/nfc/logos/counties-manukau.webp', disc: '#fff', fill: 80 },
  Waikato: { src: '/nfc/logos/waikato.webp', disc: '#fff', fill: 80 },
  'Softball NZ': { src: '/nfc/snz-mark.webp', disc: '#000', fill: 78 },
}

/* The letters on a manager's icon where there is no logo, until they choose a figure */
const LETTERS: Record<string, string> = {
  Auckland: 'AKL', 'Bay of Islands': 'BOI', Canterbury: 'CAN', 'Central Otago': 'COT', 'Counties Manukau': 'CMK', 'Eastern Southland': 'EST',
  Franklin: 'FRK', "Hawke's Bay": 'HBY', 'Hutt Valley': 'HUT', 'Manawatū': 'MAN', Marlborough: 'MRL', 'Mid Canterbury': 'MCB', Nelson: 'NEL',
  'North Harbour': 'NHB', Otago: 'OTA', 'South Canterbury': 'SCB', Southland: 'SLD', 'Tairāwhiti': 'TAI', Waikato: 'WAI', Wellington: 'WGN',
  'Western Bay of Plenty': 'WBP', Whanganui: 'WNG', 'Softball NZ': 'SNZ',
}
export const lettersOf = (association: string) => LETTERS[association] ?? 'NFC'
export const MIN_MANAGERS_TO_RANK = 3

export const BATTING: [string, string][] = [
  ['Single', '1'], ['Double', '2'], ['Triple', '3'], ['Home run', '4'], ['RBI', '1'], ['Run scored', '1'],
  ['Walk, hit by pitch or interference', '1'], ['Sacrifice bunt or fly', '1'], ['Stolen base', '2'],
  ['Caught stealing', '−1'], ['Strikeout', '−1'],
]
export const PITCHING: [string, string][] = [
  ['Win', '2'], ['Inning pitched', '0.5'], ['Strikeout by the pitcher', '0.25'], ['Walk given up', '−0.5'], ['Earned run', '−1'],
]

export const TOURNAMENT_START = Date.parse('2027-02-18T00:00:00+13:00')
