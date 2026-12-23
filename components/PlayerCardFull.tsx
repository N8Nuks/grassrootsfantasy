'use client'
import { useEffect, useState } from 'react'
import { theme, type Grade } from '@/lib/clubhouse'
import { splitName } from '@/lib/names'
import { silhouetteFor, MILESTONE_ACCENT, type CardMilestone } from '@/components/PlayerCard'
import { aklNfcLive, aklNfcTitles, inAklNfcTeam } from '@/lib/aucklandNfc'
import { clubJourney, clubMeta, CURRENT_SEASON_END } from '@/lib/clubJourney'

const TIER_META: Record<string, { label: string; accent: string; ink: string; ghost: string }> = {
  rare_2wp_a: { label: '2WP A', accent: '#FFD700', ink: '#FFD700', ghost: 'grayscale(1) sepia(1) saturate(4) brightness(1.15)' },
  rare_2wp_b: { label: '2WP B', accent: '#E8C15A', ink: '#E8C15A', ghost: 'grayscale(1) sepia(1) saturate(3) brightness(1.1)' },
  elite: { label: 'ELITE', accent: '#1D3FBE', ink: '#5B8CFF', ghost: 'grayscale(1) sepia(1) hue-rotate(190deg) saturate(4) brightness(1.1)' },
  common: { label: 'COMMON', accent: '#2D9E4E', ink: '#3FBF63', ghost: 'grayscale(1) sepia(1) hue-rotate(80deg) saturate(3) brightness(1.1)' },
}
const SLOT_LABELS: Record<string, string> = { B1: '1B', B2: '2B', B3: '3B', PB: 'P(B)' }
const posLabel = (p: string) => SLOT_LABELS[p] ?? p
const CLUB_TINTS: Record<string, string> = {
  'Bandits': '#5B2D8E', 'Howick': '#8A1E41', 'Marist': '#2456E6',
  'Otahuhu': '#2B5C9E', 'Patriots': '#B49759', 'Pukekohe': '#2D9E4E',
  'Ramblers': '#C41E3A', 'Roosters': '#C8102E', 'United': '#E03A3E',
  'Marist United': '#C8102E', 'Waitakere': '#FFB81C',
}
const clubSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

/* ── Badge taxonomy ──
   Grouped by where the badge comes from, because the sources behave differently:
   · longevity  — computed from career games, highest tier only
   · entry      — computed at the other end, so every card carries at least one
   · rep        — representative honours, entered against the player record
   · honour     — competition awards
   · special    — selected or derived marks
   Unknown keys still render, title-cased, in the tier colour. */
const BADGE_META: Record<string, { label: string; accent: string; img: string }> = {
  // longevity — career games, highest only, and the one badge the front carries
  newcomer:    { label: 'Newcomer',     accent: '#C9CDD4', img: '/badges/01-newcomer.png' },
  rookie:      { label: 'Rookie',       accent: '#C97F3D', img: '/badges/02-rookie.png' },
  prospect:    { label: 'Prospect',     accent: '#3FBF63', img: '/badges/03-prospect.png' },
  established: { label: 'Established',  accent: '#4DA6FF', img: '/badges/04-established.png' },
  veteran:     { label: 'Veteran',      accent: '#9B59D0', img: '/badges/05-veteran.png' },
  club_legend: { label: 'Club Legend',  accent: '#E8C15A', img: '/badges/06-club-legend.png' },
  icon:        { label: 'Icon',         accent: '#FFD700', img: '/badges/07-icon.png' },
  // representative — highest only, from ASA's ratified lists
  akl_junior:  { label: 'Auckland Junior', accent: '#4DA6FF', img: '/badges/08-auckland-junior.png' },
  nz_junior:   { label: 'NZ Junior',       accent: '#C9CDD4', img: '/badges/09-nz-junior.png' },
  akl_senior:  { label: 'Auckland Senior', accent: '#2456E6', img: '/badges/10-auckland-senior.png' },
  nz_senior:   { label: 'Black Sox / White Sox', accent: '#E8E4DC', img: '/badges/11-black-sox.png' },
  // honour
  mvp:         { label: 'MVP',          accent: '#E8C15A', img: '/badges/12-mvp.png' },
  // special — both are possible on one card, rarely
  superstar:   { label: 'Superstar',    accent: '#FFD700', img: '/badges/13-superstar.png' },
  speed:       { label: 'Speed',        accent: '#C9CDD4', img: '/badges/14-speed.png' },
}

/* The front of the card carries one badge only — the longevity tier. Everything
   else lives on the career face, where there's room to see it. */
const LONGEVITY = ['icon', 'club_legend', 'veteran', 'established', 'prospect', 'rookie', 'newcomer']
const longevityOf = (badges: string[]) =>
  LONGEVITY.find(t => badges.some(b => b.toLowerCase() === t)) ?? null

const badgeMeta = (b: string) => BADGE_META[b.toLowerCase()] ?? null

/* Milestone ribbon wording — the same as the small card. A new longevity badge
   arrives as stat 'longevity' at the games mark that earns it. */
const MILESTONE_WORD: Record<string, string> = {
  games: 'GAMES', hits: 'HITS', hr: 'HR', rbi: 'RBI', k_pit: 'K', sb: 'SB',
}
const milestoneLabel = (m: CardMilestone) =>
  m.stat === 'longevity'
    ? `NEW ${m.milestone === 1 ? 'ROOKIE' : m.milestone === 25 ? 'PROSPECT' : 'BADGE'}`
    : `${m.milestone} ${MILESTONE_WORD[m.stat] ?? m.stat.toUpperCase()}`

export type FullCardPlayer = {
  id: string
  name: string
  tier: string
  positions: string[]
  club: string
  playingNumber?: number | null
  speedStar?: boolean
  badges?: string[]
  stats: Record<string, number>
  photoUrl?: string | null
  revealPos?: string | null
}

type RoundLine = { round: number; catchup?: boolean; status: string; raw: Record<string, number>; points: number | null }
type Face = 'front' | 'career' | 'rounds'
const ORDER: Face[] = ['front', 'career', 'rounds']

/* The round line lists every stat that scores, so the points beside it can be
   read off the line: hits-at-bats first, then each scoring stat in turn.
   Batting strikeouts are deliberately left off the line (they still score). */
function lineFor(raw: Record<string, number>): string {
  const hits = (raw.singles ?? 0) + (raw.doubles ?? 0) + (raw.triples ?? 0) + (raw.hr ?? 0)
  const parts: string[] = []
  if (raw.ab != null) parts.push(`${hits}-${raw.ab}`)
  if (raw.singles) parts.push(`1B ${raw.singles}`)
  if (raw.doubles) parts.push(`2B ${raw.doubles}`)
  if (raw.triples) parts.push(`3B ${raw.triples}`)
  if (raw.hr) parts.push(`HR ${raw.hr}`)
  if (raw.rbi) parts.push(`RBI ${raw.rbi}`)
  if (raw.runs) parts.push(`R ${raw.runs}`)
  if (raw.bb) parts.push(`BB ${raw.bb}`)
  if (raw.hbp) parts.push(`HBP ${raw.hbp}`)
  if (raw.sac) parts.push(`SAC ${raw.sac}`)
  if (raw.sb) parts.push(`SB ${raw.sb}`)
  if (raw.cs) parts.push(`CS ${raw.cs}`)
  if (raw.ip) parts.push(`IP ${raw.ip}`)
  if (raw.k_pit) parts.push(`K ${raw.k_pit}`)
  if (raw.win) parts.push('W')
  if (raw.er) parts.push(`ER ${raw.er}`)
  if (parts.length === 0) parts.push('—')
  return parts.join(' · ')
}

export default function PlayerCardFull({ player, grade, owned, siteTheme, cardStyle = 'premium', flippable = false, doubled = false, milestones, startFace = 'front' }: {
  player: FullCardPlayer
  grade: Grade
  owned: boolean
  siteTheme?: string
  cardStyle?: 'standard' | 'premium'
  flippable?: boolean
  startFace?: 'front' | 'career' | 'rounds'   // the face showing when the card opens
  doubled?: boolean       // cycle or perfect game last round — scores 2x this round
  milestones?: CardMilestone[] | null   // reached in the latest scored round
}) {
  const T = theme(grade, siteTheme)
  const meta = TIER_META[player.tier] ?? TIER_META.common
  const tint = CLUB_TINTS[player.club] ?? '#E8D5A3'
  const st = player.stats ?? {}
  const textured = siteTheme === 'neon' || !!siteTheme?.endsWith('_tx')
  const bandBg = textured ? `linear-gradient(#14121059, #14121059), ${T.headerBg}` : T.headerBg
  const isPitcher = (st.season_ip ?? 0) > 0 || (st.career_ip ?? 0) > 0
  // An achievement is celebrated on every card, owned or not
  const ms = milestones ?? []
  const hasMs = ms.length > 0
  // Auckland NFC 2027 selection — on the front until 17 Feb 2027
  const aklNfc = aklNfcLive() && inAklNfcTeam(player.name, grade)
  // NFC titles won with Auckland — on the career face for good
  const nfcTitles = aklNfcTitles(player.name, grade)

  /* Three faces on two physical sides. Rotation only ever increases, so the
     side turning away is edge-on (invisible) at the halfway point — that's when
     its content is swapped, which is why nothing ever flashes mid-turn. */
  const [rot, setRot] = useState(0)
  const [slotA, setSlotA] = useState<Face>(startFace)   // shows at 0°, 360°, …
  const [slotB, setSlotB] = useState<Face>(startFace === 'front' ? 'career' : startFace === 'career' ? 'rounds' : 'front')  // shows at 180°, 540°, …
  const showing: Face = rot % 360 === 0 ? slotA : slotB

  const [log, setLog] = useState<RoundLine[] | null>(null)
  const [logError, setLogError] = useState(false)

  async function loadRounds() {
    if (log !== null || logError) return
    try {
      const res = await fetch(`/api/player-rounds?playerId=${player.id}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setLog(data.rounds ?? [])
    } catch {
      setLogError(true)
    }
  }

  // Opened straight onto the round-by-round face — fetch its lines now
  useEffect(() => {
    if (startFace === 'rounds') loadRounds()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function advance() {
    if (!flippable) return
    const idx = ORDER.indexOf(showing)
    const next = ORDER[(idx + 1) % 3]
    const after = ORDER[(idx + 2) % 3]
    const nextRot = rot + 180
    if (next === 'rounds') loadRounds()
    // the side about to face the viewer is currently hidden — safe to set now
    if (nextRot % 360 === 180) setSlotB(next)
    else setSlotA(next)
    setRot(nextRot)
    // the side turning away is edge-on at ~300ms — swap it there
    setTimeout(() => {
      if (nextRot % 360 === 180) setSlotA(after)
      else setSlotB(after)
    }, 300)
  }

  // Column set: five hitting columns, plus W and K when they've pitched
  const cols: { label: string; season: string | number; hist: string | number; pitching?: boolean }[] = [
    { label: 'BA', season: st.season_ba != null ? Number(st.season_ba).toFixed(3) : '—', hist: st.career_ba != null ? Number(st.career_ba).toFixed(3) : '—' },
    { label: 'HR', season: st.season_hr ?? 0, hist: st.career_hr ?? '—' },
    { label: 'RBI', season: st.season_rbi ?? 0, hist: st.career_rbi ?? '—' },
    { label: 'SB', season: st.season_sb ?? 0, hist: st.career_sb ?? '—' },
    ...(isPitcher ? [
      { label: 'W', season: st.season_wins ?? 0, hist: st.career_w ?? st.career_wins ?? '—', pitching: true },
      { label: 'K', season: st.season_k_pit ?? 0, hist: st.career_k ?? '—', pitching: true },
    ] : []),
  ]

  const badges = player.badges ?? []
  const silhouette = silhouetteFor(player.revealPos, grade)
  const num = (v: unknown) => (v == null ? '—' : String(v))
  const careerBat: [string, string][] = [
    ['Games', num(st.career_games)],
    ['Bat Ave.', st.career_ba != null ? Number(st.career_ba).toFixed(3) : '—'],
    ['Home Runs', num(st.career_hr)],
    ['RBI', num(st.career_rbi)],
    ['Stolen Bases', num(st.career_sb)],
  ]
  /* Club journey: one square per season from the player's first on record to
     this one, coloured by the club they played most for that season. */
  const journey = clubJourney(player.name, grade, player.club, Number(st.season_games ?? 0))
  const journeyBy = new Map(journey.map(j => [j.end, j]))
  const journeyYears = journey.length
    ? Array.from({ length: CURRENT_SEASON_END - journey[0].end + 1 }, (_, i) => journey[0].end + i)
    : []
  const clubTotals = new Map<string, number>()
  for (const j of journey) for (const c of j.clubs) clubTotals.set(c.code, (clubTotals.get(c.code) ?? 0) + c.games)
  const placedGames = [...clubTotals.values()].reduce((sum, g) => sum + g, 0)
  let noRecord = Math.max(Number(st.career_games ?? 0) - placedGames, 0)
  /* Seasons filled in from the clubs either side carry 0 games. When they all
     point at one club, the unplaced career games belong to those seasons, so
     they go to that club. */
  const filledCodes = new Set(journey.flatMap(j => j.clubs.filter(c => c.games === 0).map(c => c.code)))
  // A one-club player's unplaced games can only be that club's
  const onlyClub = clubTotals.size === 1 ? [...clubTotals.keys()][0] : null
  if (noRecord > 0 && (filledCodes.size === 1 || onlyClub)) {
    const code = onlyClub ?? [...filledCodes][0]
    clubTotals.set(code, (clubTotals.get(code) ?? 0) + noRecord)
    noRecord = 0
  }
  /* The strip must add up to the player's career games, so anything still
     unplaced goes to the club they played most for. No "No record" line. */
  if (noRecord > 0 && clubTotals.size > 0) {
    const [most] = [...clubTotals.entries()].sort((a, b) => b[1] - a[1])[0]
    clubTotals.set(most, (clubTotals.get(most) ?? 0) + noRecord)
    noRecord = 0
  }
  const clubRows = [...clubTotals.entries()].sort((a, b) => b[1] - a[1])

  const careerPitch: [string, string][] = isPitcher ? [
    ['Innings', num(st.career_ip)],
    ['Wins', num(st.career_w ?? st.career_wins)],
    ['Strikeouts', num(st.career_k)],
  ] : []

  function Dots({ active }: { active: Face }) {
    if (!flippable) return null
    return (
      <span className="flex items-center gap-1.5">
        {ORDER.map(f => (
          <span key={f} style={{
            width: f === active ? '14px' : '5px', height: '5px', borderRadius: '3px',
            background: f === active ? meta.accent : '#F5F1E840',
            transition: 'width 0.3s ease, background 0.3s ease',
          }} />
        ))}
      </span>
    )
  }

  // A doubled card takes the achievement colour so it can't be mistaken for its
  // tier. A milestone card takes a gold frame with a softer, steady glow; the
  // double keeps its orange frame if both land in the same round.
  const DOUBLE = '#FF8C42'
  const frame = doubled ? DOUBLE : hasMs ? MILESTONE_ACCENT : null
  const shellStyle = {
    backfaceVisibility: 'hidden' as const, WebkitBackfaceVisibility: 'hidden' as const,
    padding: '7px',
    background: frame
      ? `linear-gradient(165deg, ${frame} 0%, ${frame}70 45%, ${frame}30 100%)`
      : `linear-gradient(165deg, ${meta.accent} 0%, ${meta.accent}55 40%, ${meta.accent}25 100%)`,
    boxShadow: doubled
      ? `0 0 30px ${DOUBLE}70, 0 0 70px ${DOUBLE}28`
      : hasMs
        ? `0 0 18px ${MILESTONE_ACCENT}45, 0 0 40px ${MILESTONE_ACCENT}18`
        : `0 0 36px ${meta.accent}30`,
  }

  /* ── FACE: the player card itself ── */
  function FrontFace() {
    return (
      <div className="flex-1 rounded-xl overflow-hidden flex flex-col min-h-0"
        style={{ background: T.surface, border: '1px solid #F5F1E825' }}>
        {/* Banner — crest / club + name / gem */}
        <div className="flex items-center gap-3 pinstripe-fine" style={{ flex: '0 0 19%', background: bandBg, borderBottom: `1px solid ${meta.accent}40`, padding: '0 14px' }}>
          <div className="rounded-full overflow-hidden flex items-center justify-center shrink-0"
            style={{ width: '44px', height: '44px', background: '#141210', border: `1.5px solid ${tint}70` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/clubs/${clubSlug(player.club)}.jpg`} alt={player.club}
              className="w-full h-full object-cover"
              onError={(e) => {
                const el = e.currentTarget
                el.style.display = 'none'
                if (el.parentElement) {
                  el.parentElement.style.background = `${tint}25`
                  el.parentElement.innerHTML = `<span style="color:${tint};font-weight:900;font-size:16px">${player.club[0]}</span>`
                }
              }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] truncate" style={{ color: T.textDim }}>{player.club}</p>
            <p className="text-lg sm:text-xl font-black leading-tight" style={{ fontFamily: 'var(--font-heading)', color: T.text }}>
              {splitName(player.name).first} <span className="uppercase">{splitName(player.name).last}</span>
            </p>
          </div>
          {/* Gem corner — outlined diamond, uniform number in tier colour */}
          <div className="shrink-0 flex items-center justify-center"
            style={{
              width: '54px', height: '54px',
              background: `linear-gradient(150deg, ${meta.accent} 0%, ${meta.accent}60 100%)`,
              clipPath: 'polygon(50% 0%, 100% 28%, 100% 72%, 50% 100%, 0% 72%, 0% 28%)',
              boxShadow: `0 0 14px ${meta.accent}60`,
              padding: '2.5px',
            }}>
            <span className="w-full h-full flex items-center justify-center"
              style={{ background: bandBg, clipPath: 'polygon(50% 0%, 100% 28%, 100% 72%, 50% 100%, 0% 72%, 0% 28%)' }}>
              <span className="text-2xl font-black" style={{ fontFamily: 'var(--font-number, var(--font-heading))', color: meta.ink, textShadow: `0 0 8px ${meta.accent}60` }}>{player.playingNumber ?? 26}</span>
            </span>
          </div>
        </div>
        {/* Photo / artwork area */}
        <div className="relative flex items-end justify-center overflow-hidden" style={{ flex: '1 1 auto', minHeight: 0, background: T.surface }}>
          {cardStyle === 'premium' && owned ? (
            <div className="absolute inset-0" style={{
              backgroundImage: `url(/card-bg-${player.tier === 'rare_2wp_a' ? 'rare2wpa' : player.tier === 'rare_2wp_b' ? 'rare2wpb' : player.tier === 'elite' ? 'elite' : 'common'}.webp)`,
              backgroundSize: 'cover',
              backgroundPosition: 'center top',
            }} />
          ) : (
            <div className="absolute inset-0" style={{
              background: owned
                ? `linear-gradient(115deg, transparent 0%, transparent 42%, ${meta.accent}30 42%, ${meta.accent}30 52%, transparent 52%, transparent 60%, ${tint}28 60%, ${tint}28 66%, transparent 66%),
                   linear-gradient(180deg, ${meta.accent}20 0%, ${T.surface} 85%)`
                : `linear-gradient(180deg, #ffffff08 0%, ${T.surface} 85%)`,
            }} />
          )}
          {player.photoUrl && owned && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={player.photoUrl} alt="" aria-hidden className="absolute pointer-events-none gf-nosave"
                style={{ bottom: 0, left: '50%', height: '92%', width: 'auto', maxWidth: '94%', objectFit: 'contain', objectPosition: 'bottom', transform: 'translateX(-50%) translateX(-28px)', opacity: 0.16, filter: `${meta.ghost} blur(1.2px)` }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={player.photoUrl} alt="" aria-hidden className="absolute pointer-events-none gf-nosave"
                style={{ bottom: 0, left: '50%', height: '92%', width: 'auto', maxWidth: '94%', objectFit: 'contain', objectPosition: 'bottom', transform: 'translateX(-50%) translateX(-14px)', opacity: 0.32, filter: `${meta.ghost} blur(0.6px)` }} />
            </>
          )}
          {player.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={player.photoUrl} alt={player.name} className="relative gf-nosave"
              style={{
                height: '92%', width: 'auto', maxWidth: '94%',
                objectFit: 'contain', objectPosition: 'bottom',
                filter: owned
                  ? `drop-shadow(0 0 6px ${meta.ink}) drop-shadow(0 0 22px ${meta.ink}66) drop-shadow(1px -1px 0 #FFFFFFB0) drop-shadow(-1px 1px 0 #00000080)`
                  : 'grayscale(1) brightness(0.5)',
              }} />
          ) : (
            <div className="relative" aria-hidden
              style={{
                height: '88%', width: '84%',
                WebkitMaskImage: `url(${silhouette})`, maskImage: `url(${silhouette})`,
                WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
                WebkitMaskPosition: 'bottom center', maskPosition: 'bottom center',
                WebkitMaskSize: 'contain', maskSize: 'contain',
                background: owned
                  ? `linear-gradient(180deg, ${meta.ink}CC 0%, ${meta.accent}66 100%)`
                  : '#F5F1E822',
              }} />
          )}
          <span className="absolute top-3 left-3.5 text-[10px] font-black tracking-widest"
            style={{ color: meta.ink, textShadow: `0 0 8px ${meta.accent}90, 0 0 16px ${meta.accent}50` }}>{meta.label}</span>
          {doubled && (
            <span className="absolute top-3 right-3.5 text-[10px] font-black uppercase tracking-widest rounded-full gf-pulse"
              style={{ color: '#141210', background: DOUBLE, padding: '3px 10px', boxShadow: `0 0 14px ${DOUBLE}` }}>
              Double Points
            </span>
          )}
          {!owned && (
            <span className="absolute top-3 right-3.5 text-[9px] font-black uppercase tracking-widest"
              style={{ color: T.textDim, textShadow: '0 0 8px #00000090' }}>Unowned</span>
          )}
          {/* One badge on the front — the longevity tier. The rest are on the
              career face, where they can be seen properly. */}
          {(() => {
            const tier = longevityOf(badges)
            const bm = tier ? badgeMeta(tier) : null
            if (!bm) return null
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bm.img} alt={bm.label} title={bm.label}
                className="absolute left-3"
                style={{
                  bottom: '10px', height: '76px', width: 'auto',
                  filter: owned
                    ? 'drop-shadow(0 2px 8px #000000A0)'
                    : 'grayscale(1) brightness(0.55)',
                }} />
            )
          })()}
          {/* Auckland NFC 2027 — badge top-right (below the Double Points /
              Unowned label when one shows), plus a ribbon where the milestone
              ribbon sits. A milestone takes the ribbon spot when it lands. */}
          {aklNfc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/badges/10-auckland-senior.png" alt="Auckland — NFC 2027" title="Auckland — NFC 2027"
              className="absolute right-3 pointer-events-none"
              style={{
                top: doubled || !owned ? '32px' : '10px',
                height: '76px', width: 'auto',
                filter: owned ? 'drop-shadow(0 2px 8px #000000A0)' : 'grayscale(1) brightness(0.55)',
              }} />
          )}
          {aklNfc && !hasMs && (
            <span className="absolute pointer-events-none"
              aria-label="Selected for Auckland, NFC 2027"
              style={{
                right: 0,
                bottom: '34px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px 5px 18px',
                background: 'linear-gradient(100deg, #1A3FB8 0%, #2456E6 35%, #7FA2FF 50%, #2456E6 65%, #1A3FB8 100%)',
                clipPath: 'polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 50%)',
                color: '#FFFFFF',
                fontFamily: 'var(--font-heading)',
                fontSize: '12px',
                fontWeight: 900,
                letterSpacing: '0.1em',
                whiteSpace: 'nowrap',
              }}>
              <span aria-hidden>★</span>
              AUCKLAND · NFC 2027
            </span>
          )}
          {/* Milestone ribbon — bottom-right, opposite the longevity badge and
              clear of the "tap for career" line beneath it */}
          {hasMs && (
            <span className="absolute pointer-events-none"
              aria-label={`Milestone: ${ms.map(milestoneLabel).join(', ')}`}
              style={{
                right: 0,
                bottom: '34px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px 5px 18px',
                background: `linear-gradient(100deg, #B8892A 0%, ${MILESTONE_ACCENT} 35%, #FFF4C8 50%, ${MILESTONE_ACCENT} 65%, #B8892A 100%)`,
                clipPath: 'polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 50%)',
                color: '#2A1C04',
                fontFamily: 'var(--font-heading)',
                fontSize: '12px',
                fontWeight: 900,
                letterSpacing: '0.1em',
                whiteSpace: 'nowrap',
              }}>
              <span aria-hidden>★</span>
              {milestoneLabel(ms[0])}{ms.length > 1 ? ` +${ms.length - 1}` : ''}
            </span>
          )}
          {flippable && (
            <span className="absolute bottom-2 right-3 text-[8px] font-bold uppercase tracking-widest"
              style={{ color: T.textDim, textShadow: '0 0 6px #000000' }}>Tap for career ⟳</span>
          )}
        </div>
        {/* Positions row */}
        <div className="text-center" style={{ flex: '0 0 auto', background: bandBg, borderTop: `1px solid ${meta.accent}40`, padding: '8px 14px 6px' }}>
          <p className="text-[11px] font-black tracking-[0.2em]" style={{ color: meta.ink, textShadow: `0 0 8px ${meta.accent}70` }}>
            {player.positions.map(posLabel).join(' · ')}{player.speedStar ? ' · ★' : ''}
          </p>
        </div>
        {/* Stat table — points column + divided grid */}
        <div className="flex items-stretch" style={{ flex: '0 0 auto', background: bandBg, padding: '6px 14px 14px', gap: '12px' }}>
          <div className="shrink-0 flex flex-col justify-center text-center" style={{ borderRight: `1px solid ${meta.accent}30`, paddingRight: '12px' }}>
            <p className="text-[8px] font-black uppercase tracking-[0.2em]" style={{ color: meta.ink }}>Season Points</p>
            <p className="text-3xl font-black leading-none" style={{ fontFamily: 'var(--font-heading)', color: meta.ink, textShadow: `0 0 14px ${meta.accent}60`, margin: '4px 0' }}>
              {st.season_points ?? 0}
            </p>
            <p className="text-[8px] font-bold uppercase tracking-widest" style={{ color: T.textDim }}>2026/27</p>
          </div>
          <div className="flex-1 min-w-0 flex flex-col justify-center">
            <div className="flex" style={{ marginBottom: '3px' }}>
              <div className="text-center" style={{ flex: cols.filter(c => !c.pitching).length }}>
                <p className="text-[7px] font-black uppercase tracking-[0.25em]" style={{ color: T.textDim }}>2026/27</p>
              </div>
              {cols.some(c => c.pitching) && (
                <div className="text-center" style={{ flex: cols.filter(c => c.pitching).length, borderLeft: `1px solid ${meta.accent}50` }}>
                  <p className="text-[7px] font-black uppercase tracking-[0.25em]" style={{ color: meta.ink }}>Pitching</p>
                </div>
              )}
            </div>
            <div className="flex">
              {cols.map((c, i) => {
                const startPitch = c.pitching && !cols[i - 1]?.pitching
                return (
                  <div key={c.label} className="flex-1 text-center relative"
                    style={{ borderLeft: startPitch ? `1px solid ${meta.accent}50` : i > 0 ? '1px solid #ffffff12' : 'none' }}>
                    <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: c.pitching ? meta.ink : T.textDim }}>{c.label}</p>
                    <p className="text-sm font-black" style={{ fontFamily: 'var(--font-heading)', color: T.text }}>{c.season}</p>
                  </div>
                )
              })}
            </div>
            <div className="flex" style={{ borderTop: '1px solid #ffffff10', marginTop: '4px', paddingTop: '4px' }}>
              {cols.map((c, i) => (
                <div key={c.label} className="flex-1 text-center" style={{ borderLeft: c.pitching && !cols[i - 1]?.pitching ? `1px solid ${meta.accent}35` : i > 0 ? '1px solid #ffffff0a' : 'none' }}>
                  <p className="text-xs font-bold" style={{ color: T.textDim }}>{c.hist}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2" style={{ marginTop: '3px' }}>
              <Dots active="front" />
              <div className="flex items-center gap-2">
                <p className="text-[7px] font-bold uppercase tracking-widest" style={{ color: T.textDim, opacity: 0.7 }}>Career · 2004–26</p>
                {cardStyle === 'premium' && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/gf-mark.png" alt="GF" style={{ height: '14px', width: 'auto', opacity: 0.45 }} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ── FACE: career and honours ── */
  function CareerFace() {
    return (
      <div className="flex-1 rounded-xl overflow-hidden flex flex-col min-h-0"
        style={{ background: T.surface, border: '1px solid #F5F1E825' }}>
        <div className="text-center pinstripe-fine" style={{ background: bandBg, borderBottom: `1px solid ${meta.accent}40`, padding: '14px 16px 12px' }}>
          <p className="text-base font-black leading-tight" style={{ fontFamily: 'var(--font-heading)', color: T.text }}>
            {splitName(player.name).first} <span className="uppercase">{splitName(player.name).last}</span>
          </p>
          <p className="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: meta.ink, marginTop: '3px' }}>Career &amp; Honours</p>
        </div>

        <div className="flex-1 overflow-y-auto gf-noscroll" style={{ padding: '14px 16px' }}>
          {/* Badges */}
          <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: T.textDim, marginBottom: '8px' }}>Badges</p>
          {badges.length > 0 ? (
            /* Two wide, scrolled through — the artwork earns the room. */
            <div className="grid grid-cols-2" style={{ gap: '10px', marginBottom: '18px' }}>
              {badges.map(b => {
                const bm = badgeMeta(b)
                if (!bm) return null
                return (
                  <div key={b} className="flex flex-col items-center rounded-lg"
                    style={{ background: '#ffffff08', border: `1px solid ${bm.accent}35`, padding: '12px 8px 10px' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={bm.img} alt="" style={{ height: '78px', width: 'auto', filter: 'drop-shadow(0 2px 8px #00000090)' }} />
                    <span className="text-[9px] font-black uppercase tracking-widest text-center"
                      style={{ color: bm.accent, marginTop: '8px', lineHeight: 1.3 }}>
                      {bm.label}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed rounded-lg"
              style={{ color: T.textDim, background: '#ffffff08', border: '1px solid #ffffff12', padding: '10px 12px', marginBottom: '18px' }}>
              Longevity badges, rep honours and career games arrive with the real competition in September.
            </p>
          )}

          {/* NFC titles won with Auckland */}
          {nfcTitles.length > 0 && (
            <div className="flex items-center rounded-lg"
              style={{ gap: '12px', background: 'linear-gradient(100deg, #1A3FB8 0%, #2456E6 100%)', border: '1px solid #E8C15A80', padding: '10px 12px', marginBottom: '18px' }}>
              <span className="text-3xl font-black leading-none" style={{ fontFamily: 'var(--font-heading)', color: '#FFD700' }}>{nfcTitles.length}</span>
              <span className="min-w-0">
                <span className="block text-[10px] font-black uppercase tracking-widest" style={{ color: '#FFFFFF' }}>
                  NFC {nfcTitles.length === 1 ? 'title' : 'titles'} with Auckland
                </span>
                <span className="block text-[10px] font-bold" style={{ color: '#FFFFFFCC', marginTop: '3px', lineHeight: 1.4 }}>{nfcTitles.join(' · ')}</span>
              </span>
            </div>
          )}

          {/* Career batting */}
          <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: T.textDim, marginBottom: '6px' }}>Career</p>
          <div style={{ marginBottom: !journey.length && careerPitch.length ? '16px' : '0' }}>
            {careerBat.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between"
                style={{ borderBottom: '1px solid #ffffff0a', padding: '7px 2px' }}>
                <span className="text-[11px] font-bold" style={{ color: T.textDim }}>{label}</span>
                <span className="text-sm font-black" style={{ fontFamily: 'var(--font-heading)', color: value === '—' ? T.textDim : T.text }}>{value}</span>
              </div>
            ))}
          </div>

          {/* Club journey */}
          {journey.length > 0 && (
            <div style={{ marginTop: '16px', marginBottom: careerPitch.length ? '16px' : '0' }}>
              <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: T.textDim, marginBottom: '8px' }}>
                Club journey · {journey.length} {journey.length === 1 ? 'season' : 'seasons'}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(11, 1fr)', gap: '3px' }}>
                {journeyYears.map(y => {
                  const j = journeyBy.get(y)
                  const cm = j ? clubMeta(j.clubs[0].code) : null
                  return (
                    <div key={y}
                      title={j ? j.clubs.map(c => (c.games ? `${clubMeta(c.code).name} ${c.games}` : clubMeta(c.code).name)).join(', ') : 'No record'}
                      style={{
                        height: '26px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontFamily: 'var(--font-heading)', fontSize: '9px', fontWeight: 800,
                        background: cm ? cm.bg : '#3A3F4A', color: cm ? cm.fg : '#777777',
                        boxShadow: cm?.ring ? `inset 0 0 0 1.5px ${cm.ring}` : undefined,
                      }}>
                      {String(y).padStart(2, '0')}
                    </div>
                  )
                })}
              </div>
              <div className="flex flex-wrap" style={{ marginTop: '10px', columnGap: '12px', rowGap: '4px' }}>
                {clubRows.map(([code, games]) => {
                  const cm = clubMeta(code)
                  return (
                    <span key={code} className="flex items-center text-[10px] font-bold" style={{ color: T.textDim, gap: '6px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: cm.bg, flexShrink: 0, boxShadow: cm.ring ? `inset 0 0 0 1.5px ${cm.ring}` : undefined }} />
                      {cm.name}
                      <b style={{ fontFamily: 'var(--font-heading)', fontSize: '12px', color: T.text }}>{games}</b>
                    </span>
                  )
                })}
              </div>
            </div>
          )}

          {/* Career pitching */}
          {careerPitch.length > 0 && (
            <>
              <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: meta.ink, marginBottom: '6px' }}>Career Pitching</p>
              <div>
                {careerPitch.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between"
                    style={{ borderBottom: '1px solid #ffffff0a', padding: '7px 2px' }}>
                    <span className="text-[11px] font-bold" style={{ color: T.textDim }}>{label}</span>
                    <span className="text-sm font-black" style={{ fontFamily: 'var(--font-heading)', color: value === '—' ? T.textDim : meta.ink }}>{value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between" style={{ background: bandBg, borderTop: `1px solid ${meta.accent}40`, padding: '10px 16px' }}>
          <Dots active="career" />
          <p className="text-[9px] font-bold uppercase tracking-[0.25em]" style={{ color: T.textDim }}>Tap for rounds</p>
        </div>
      </div>
    )
  }

  /* ── FACE: round-by-round log ── */
  function RoundsFace() {
    return (
      <div className="flex-1 rounded-xl overflow-hidden flex flex-col min-h-0"
        style={{ background: T.surface, border: '1px solid #F5F1E825' }}>
        <div className="text-center pinstripe-fine" style={{ background: bandBg, borderBottom: `1px solid ${meta.accent}40`, padding: '14px 16px 12px' }}>
          <p className="text-base font-black leading-tight" style={{ fontFamily: 'var(--font-heading)', color: T.text }}>
            {splitName(player.name).first} <span className="uppercase">{splitName(player.name).last}</span>
          </p>
          <p className="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: meta.ink, marginTop: '3px' }}>Round by Round</p>
        </div>
        <div className="flex-1 overflow-y-auto gf-noscroll" style={{ padding: '6px 0' }}>
          {log === null && !logError && (
            <p className="text-xs text-center" style={{ color: T.textDim, padding: '32px 16px' }}>Loading…</p>
          )}
          {logError && (
            <p className="text-xs text-center" style={{ color: T.textDim, padding: '32px 16px' }}>Couldn&apos;t load round stats.</p>
          )}
          {log !== null && log.length === 0 && (
            <p className="text-xs text-center" style={{ color: T.textDim, padding: '32px 16px' }}>No rounds scored yet — check back after the first round.</p>
          )}
          {(log ?? []).map(r => (
            <div key={`${r.round}${r.catchup ? 'c' : ''}`} className="flex items-center gap-3" style={{ borderBottom: '1px solid #ffffff08', padding: '9px 16px' }}>
              <span className="w-9 shrink-0 text-[10px] font-black uppercase" style={{ color: T.textDim }}>Rd {r.round}</span>
              <span className="flex-1 min-w-0 text-[11px] font-bold" style={{ color: T.text }}>
                {lineFor(r.raw)}
                {r.catchup && <span className="block text-[9px] font-black uppercase tracking-widest" style={{ color: T.textDim }}>Non-scoring round</span>}
              </span>
              <span className="w-11 shrink-0 text-right text-sm font-black" style={{ fontFamily: 'var(--font-heading)', color: meta.ink }}>
                {r.points != null ? r.points : '—'}
              </span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between" style={{ background: bandBg, borderTop: `1px solid ${meta.accent}40`, padding: '10px 16px' }}>
          <Dots active="rounds" />
          <p className="text-[9px] font-bold uppercase tracking-[0.25em]" style={{ color: T.textDim }}>Tap for the card</p>
        </div>
      </div>
    )
  }

  const renderFace = (f: Face) =>
    f === 'front' ? <FrontFace /> : f === 'career' ? <CareerFace /> : <RoundsFace />

  return (
    <div className="w-full" style={{ aspectRatio: '5 / 7.2', maxHeight: '78vh', margin: '0 auto', perspective: '1100px', cursor: flippable ? 'pointer' : 'default' }}
      onClick={advance}>
      <div className="relative w-full h-full"
        style={{ transformStyle: 'preserve-3d', transition: 'transform 0.6s cubic-bezier(0.3, 0.1, 0.3, 1)', transform: `rotateY(${rot}deg)` }}>

        {/* Side A — faces the viewer at 0°, 360°, … */}
        <div className="absolute inset-0 rounded-2xl flex flex-col" style={shellStyle}>
          {renderFace(slotA)}
        </div>

        {/* Side B — faces the viewer at 180°, 540°, … */}
        <div className="absolute inset-0 rounded-2xl flex flex-col"
          style={{ ...shellStyle, transform: 'rotateY(180deg)' }}>
          {renderFace(slotB)}
        </div>
      </div>
    </div>
  )
}