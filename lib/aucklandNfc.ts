/* Auckland Men's team for the 2027 National Fastpitch Championship
   (18–21 Feb 2027, Rosedale Park, North Harbour). Named 12 Dec 2026.

   Selected men and women show the Auckland badge on the front of their card,
   with an "AUCKLAND · NFC 2027" ribbon, up to and including 17 Feb 2027 (the
   day before the tournament). The badge itself (akl_senior) stays on the
   career face for good. */

export const AKL_NFC_UNTIL = Date.parse('2027-02-18T00:00:00+13:00')

export const aklNfcLive = (now: number = Date.now()) => now < AKL_NFC_UNTIL

/* The pop-up announcement (women's team) runs for three weeks, to the end of 13 Jan. */
export const AKL_NFC_BANNER_UNTIL = Date.parse('2027-01-14T00:00:00+13:00')

export const aklNfcBannerLive = (now: number = Date.now()) => now < AKL_NFC_BANNER_UNTIL

/* selections = Auckland NFC teams the player has been named in, counting this
   one (2027). From the NFC stats files 2011/12–2025/26 plus Nate's additions:
   no NFC in 2021/22 (Covid); Ben Enoka also 2008/09, 2009/10; Ben, Thomas
   Enoka and Rhys Evans also 2014/15 and 2015/16; Ryan Earley's 2023/24
   Auckland Mt Albert (Auckland B) team counts. */
export type NfcPick = { name: string; club: string; selections: number; titles?: number[] }

/* titles = the years the player won the NFC with Auckland: seasons they were in
   the team (same sources as selections) matched to Softball NZ's official
   winners list. The year is the one the final was played in, so 2023/24 = 2024.
   Auckland Men won 2009, 2012, 2015, 2016, 2017, 2019, 2021, 2024, 2026;
   Auckland Women won 2012, 2013, 2015, 2016, 2017, 2020, 2024.
   Ryan Earley's 2024 team was Auckland Mt Albert (5th), so it isn't a title. */

export const AKL_NFC_TEAM: NfcPick[] = [
  { name: 'Max Earley', club: 'Ramblers', selections: 6, titles: [2021, 2024, 2026] },
  { name: 'Brock Evans', club: 'Ramblers', selections: 5, titles: [2024, 2026] },
  { name: 'Gabreyl Tahi Tahi', club: 'Ramblers', selections: 1 },
  { name: 'Thomas Enoka', club: 'United', selections: 15, titles: [2012, 2015, 2016, 2017, 2019, 2021, 2024, 2026] },
  { name: 'Jack Besgrove', club: 'Ramblers', selections: 2, titles: [2026] },
  { name: 'Rhys Evans', club: 'Ramblers', selections: 13, titles: [2015, 2016, 2017, 2019, 2021, 2024, 2026] },
  { name: 'Max Russell', club: 'United', selections: 1 },
  { name: 'Kyle Roberts', club: 'Ramblers', selections: 2, titles: [2026] },
  { name: 'Ethan Shannon', club: 'Marist', selections: 4, titles: [2024] },
  { name: 'Ben Enoka', club: 'United', selections: 15, titles: [2009, 2012, 2015, 2016, 2017, 2019, 2021, 2024] },
  { name: 'Traye Wildbore', club: 'Howick', selections: 2, titles: [2026] },
  { name: 'Ryan Earley', club: 'Ramblers', selections: 3, titles: [2026] },
  { name: 'Connor Peden', club: 'Ramblers', selections: 9, titles: [2017, 2019, 2021, 2024] },
  { name: 'Harrison Wildbore', club: 'Howick', selections: 4, titles: [2024, 2026] },
  { name: 'Floyd Nola', club: 'Ramblers', selections: 5, titles: [2024, 2026] },
]

/* Auckland Women's NFC team — named 22 Dec 2026, 13 players with 2 still to be
   confirmed. selections counted the same way, from the women's NFC stats files
   (2011/12–2013/14, 2016/17–2025/26; no 2014/15 or 2015/16 files — Kyla Bromhead is counted for both — and no NFC in
   2021/22). Names use the GF spelling so each row opens its card. */
export const AKL_NFC_WOMEN: NfcPick[] = [
  { name: 'Karstein Fuimaono', club: 'Ramblers', selections: 1 },
  { name: 'Jessie Jackson', club: 'Ramblers', selections: 2 },
  { name: 'Meeki Cooper Nicola', club: 'Waitakere', selections: 4, titles: [2024] },
  { name: 'Carina Hale', club: 'Waitakere', selections: 3 },
  { name: 'Shyah Hale', club: 'Waitakere', selections: 5, titles: [2024] },
  { name: 'Loran Parker', club: 'Otahuhu', selections: 7, titles: [2020, 2024] },
  { name: 'Jaimee Hoani', club: 'Marist United', selections: 2 },
  { name: 'Ava Prescott', club: 'Marist United', selections: 3 },
  { name: 'Trinity Waiwiri-Toka', club: 'Marist United', selections: 1 },
  { name: 'Skye Weatherley', club: 'Marist United', selections: 1 },
  { name: 'Shae Sever', club: 'Otahuhu', selections: 1 },
  { name: 'Clover Alapaki', club: 'Otahuhu', selections: 4, titles: [2024] },
  { name: 'Kyla Bromhead', club: 'Waitakere', selections: 12, titles: [2012, 2015, 2016, 2017, 2020, 2024] },
]

/* Places still to be named in the women's team — set to 0 once they are added above. */
export const AKL_NFC_WOMEN_TBC = 2

const NAMES = {
  mens: new Set(AKL_NFC_TEAM.map(p => p.name.toLowerCase())),
  womens: new Set(AKL_NFC_WOMEN.map(p => p.name.toLowerCase())),
}

export const inAklNfcTeam = (name: string, grade: string) =>
  (grade === 'mens' || grade === 'womens') && NAMES[grade].has(name.trim().toLowerCase())

/* NFC titles won with Auckland, oldest first. Shown on the career face for good. */
export const aklNfcTitles = (name: string, grade: string): number[] => {
  const list = grade === 'mens' ? AKL_NFC_TEAM : grade === 'womens' ? AKL_NFC_WOMEN : []
  const key = name.trim().toLowerCase()
  return list.find(p => p.name.toLowerCase() === key)?.titles ?? []
}

export const titleCount = (n: number) => `${n} NFC title${n === 1 ? '' : 's'}`

export const ordinal = (n: number) => {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
