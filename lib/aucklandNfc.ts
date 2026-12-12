/* Auckland Men's team for the 2027 National Fastpitch Championship
   (18–21 Feb 2027, Rosedale Park, North Harbour). Named 12 Dec 2026.

   For three weeks the selected players show the Auckland badge on the front of
   their card, with an "AUCKLAND · NFC 2027" ribbon, and every user sees the
   announcement banner. Both switch off on their own at the date below. The
   badge itself (akl_senior) stays on the career face for good. */

export const AKL_NFC_UNTIL = Date.parse('2027-01-03T00:00:00+13:00')

export const aklNfcLive = (now: number = Date.now()) => now < AKL_NFC_UNTIL

/* selections = Auckland NFC teams the player has been named in, counting this
   one (2027). From the NFC stats files 2011/12–2025/26 plus Nate's additions:
   no NFC in 2021/22 (Covid); Ben Enoka also 2008/09, 2009/10; Ben, Thomas
   Enoka and Rhys Evans also 2014/15 and 2015/16; Ryan Earley's 2023/24
   Auckland Mt Albert (Auckland B) team counts. */
export type NfcPick = { name: string; club: string; selections: number }

export const AKL_NFC_TEAM: NfcPick[] = [
  { name: 'Max Earley', club: 'Ramblers', selections: 6 },
  { name: 'Brock Evans', club: 'Ramblers', selections: 5 },
  { name: 'Gabreyl Tahi Tahi', club: 'Ramblers', selections: 1 },
  { name: 'Thomas Enoka', club: 'United', selections: 15 },
  { name: 'Jack Besgrove', club: 'Ramblers', selections: 2 },
  { name: 'Rhys Evans', club: 'Ramblers', selections: 13 },
  { name: 'Max Russell', club: 'United', selections: 1 },
  { name: 'Kyle Roberts', club: 'Ramblers', selections: 2 },
  { name: 'Ethan Shannon', club: 'Marist', selections: 4 },
  { name: 'Ben Enoka', club: 'United', selections: 15 },
  { name: 'Traye Wildbore', club: 'Howick', selections: 2 },
  { name: 'Ryan Earley', club: 'Ramblers', selections: 3 },
  { name: 'Connor Peden', club: 'Ramblers', selections: 9 },
  { name: 'Harrison Wildbore', club: 'Howick', selections: 4 },
  { name: 'Floyd Nola', club: 'Ramblers', selections: 5 },
]

/* Auckland Women's NFC team — add players here once named. */
export const AKL_NFC_WOMEN: NfcPick[] = []

const NAMES = new Set(AKL_NFC_TEAM.map(p => p.name.toLowerCase()))

export const inAklNfcTeam = (name: string, grade: string) =>
  grade === 'mens' && NAMES.has(name.trim().toLowerCase())

export const ordinal = (n: number) => {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
