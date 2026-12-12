/* Auckland Men's team for the 2027 National Fastpitch Championship
   (18–21 Feb 2027, Rosedale Park, North Harbour). Named 12 Dec 2026.

   For three weeks the selected players show the Auckland badge on the front of
   their card, with an "AUCKLAND · NFC 2027" ribbon, and every user sees the
   announcement banner. Both switch off on their own at the date below. The
   badge itself (akl_senior) stays on the career face for good. */

export const AKL_NFC_UNTIL = Date.parse('2027-01-03T00:00:00+13:00')

export const aklNfcLive = (now: number = Date.now()) => now < AKL_NFC_UNTIL

export const AKL_NFC_TEAM: { name: string; club: string }[] = [
  { name: 'Max Earley', club: 'Ramblers' },
  { name: 'Brock Evans', club: 'Ramblers' },
  { name: 'Gabreyl Tahi Tahi', club: 'Ramblers' },
  { name: 'Thomas Enoka', club: 'United' },
  { name: 'Jack Besgrove', club: 'Ramblers' },
  { name: 'Rhys Evans', club: 'Ramblers' },
  { name: 'Max Russell', club: 'United' },
  { name: 'Kyle Roberts', club: 'Ramblers' },
  { name: 'Ethan Shannon', club: 'Marist' },
  { name: 'Ben Enoka', club: 'United' },
  { name: 'Traye Wildbore', club: 'Howick' },
  { name: 'Ryan Earley', club: 'Ramblers' },
  { name: 'Connor Peden', club: 'Ramblers' },
  { name: 'Harrison Wildbore', club: 'Howick' },
  { name: 'Floyd Nola', club: 'Ramblers' },
]

/* Auckland Women's NFC team — add players here once named. */
export const AKL_NFC_WOMEN: { name: string; club: string }[] = []

const NAMES = new Set(AKL_NFC_TEAM.map(p => p.name.toLowerCase()))

export const inAklNfcTeam = (name: string, grade: string) =>
  grade === 'mens' && NAMES.has(name.trim().toLowerCase())
