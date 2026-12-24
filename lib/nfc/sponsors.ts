/* NFC sponsors. Until a logo or web address is supplied the name shows as text.
   To add them: put the logo in /public/nfc/sponsors/ and fill in logo and site. */
export type Sponsor = { name: string; logo?: string; site?: string }

export const PRIZES_BY: Sponsor = { name: 'The Dugout' }
