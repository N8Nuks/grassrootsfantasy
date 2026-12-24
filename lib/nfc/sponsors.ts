/* NFC sponsors and prizes. Until a logo is supplied the name shows as text.
   To add one: put it in /public/nfc/sponsors/ and fill in logo. */
export type Sponsor = { name: string; logo?: string; site: string }

export const PRIZES_BY: Sponsor = { name: 'The Dugout', site: 'https://www.dugout.co.nz' }
export const BACKED_BY: Sponsor = { name: 'PlaceMakers', logo: '/nfc/sponsors/placemakers.webp', site: 'https://www.placemakers.co.nz' }

/* Set by Nate, 24 Dec 2026. The high score is one day's score, Sunday included;
   if teams tie for it, they all win. */
export const PRIZES: [string, string][] = [
  ['Top Tournament Score', 'The most points across all four days.'],
  ['All Time High Score', 'The highest score in any single day, Sunday included. If teams tie, they all win.'],
]
