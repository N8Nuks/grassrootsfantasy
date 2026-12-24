/* NFC sponsors and prizes. Until a logo is supplied the name shows as text.
   To add one: put it in /public/nfc/sponsors/ and fill in logo. */
export type Sponsor = { name: string; logo?: string; site: string }

export const PRIZES_BY: Sponsor = { name: 'The Dugout', site: 'https://www.dugout.co.nz' }
export const BACKED_BY: Sponsor = { name: 'PlaceMakers', logo: '/nfc/sponsors/placemakers.webp', site: 'https://www.placemakers.co.nz' }

/* The All Time High Score is one day's score, on the first three days (Sunday
   has fewer games). Prizes set by Nate, 24 Dec 2026. */
export const HIGH_SCORE_DAYS = 3
export const PRIZES: [string, string][] = [
  ['Top Tournament Score', 'The most points across all four days.'],
  ['All Time High Score', 'The highest score in a single day, Thursday to Saturday.'],
]
