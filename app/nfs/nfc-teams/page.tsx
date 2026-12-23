import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import GradeSwitch from '@/components/GradeSwitch'
import { AKL_NFC_TEAM, AKL_NFC_WOMEN, AKL_NFC_WOMEN_TBC } from '@/lib/aucklandNfc'
import { splitName } from '@/lib/names'
import { createClient } from '@/lib/supabase/server'
import type { FullCardPlayer } from '@/components/PlayerCardFull'
import NfcTeamsClient from './NfcTeamsClient'

const COBALT = '#2456E6'
const GOLD = '#E8C15A'
const SILVER = '#4DA6FF'

export const metadata = {
  title: 'NFC Teams 2027 — Grassroots Fantasy',
}

export default async function NfcTeams({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const params = await searchParams
  const isWomen = params.grade === 'womens'
  const grade: 'mens' | 'womens' = isWomen ? 'womens' : 'mens'
  // Most Auckland selections first
  const team = [...(isWomen ? AKL_NFC_WOMEN : AKL_NFC_TEAM)].sort((a, b) =>
    b.selections - a.selections || splitName(a.name).last.localeCompare(splitName(b.name).last))

  // Cards for the named players, so each row opens the full card
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let siteTheme: string | undefined
  if (user) {
    const { data: prof } = await supabase.from('profiles').select('site_theme').eq('id', user.id).single()
    siteTheme = (prof as unknown as { site_theme?: string })?.site_theme ?? undefined
  }
  const cards: Record<string, FullCardPlayer> = {}
  let cardStyle: 'standard' | 'premium' = 'premium'
  if (team.length) {
    const [{ data: rows }, { data: styleRow }] = await Promise.all([
      supabase.from('players')
        .select('id, full_name, tier, positions, badges, speed_star, stats, photo_url, playing_number, reveal_pos, clubs(name)')
        .eq('grade', grade).in('full_name', team.map(p => p.name))
        .or('is_under18.eq.false,has_consent.eq.true'),
      supabase.from('site_settings').select('value').eq('key', 'card_style').maybeSingle(),
    ])
    cardStyle = (styleRow?.value ?? 'premium') as 'standard' | 'premium'
    type Row = {
      id: string; full_name: string; tier: string; positions: string[] | null; badges: string[] | null
      speed_star: boolean | null; stats: Record<string, number> | null; photo_url: string | null
      playing_number: number | null; reveal_pos: string | null; clubs: { name: string } | null
    }
    for (const p of (rows ?? []) as unknown as Row[]) {
      cards[p.full_name.toLowerCase()] = {
        id: p.id, name: p.full_name, tier: p.tier, positions: p.positions ?? [],
        club: p.clubs?.name ?? '', playingNumber: p.playing_number, speedStar: !!p.speed_star,
        badges: p.badges ?? [], stats: p.stats ?? {}, photoUrl: p.photo_url, revealPos: p.reveal_pos ?? null,
      }
    }
  }

  return (
    <main className="min-h-screen flex flex-col" style={{ background: '#0D0D0F' }}>
      <Nav />

      <section className="relative overflow-hidden" style={{ padding: 'calc(env(safe-area-inset-top, 0px) + 100px) 20px 36px' }}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 75% 55% at 50% 0%, #10214D 0%, #0D0D0F 70%)' }} />
        <div className="relative z-10 text-center" style={{ maxWidth: '740px', marginLeft: 'auto', marginRight: 'auto' }}>
          <a href="/nfs" className="inline-block text-xs font-black uppercase tracking-[0.2em]"
            style={{ color: SILVER, opacity: 0.75, marginBottom: '18px' }}>
            ← Back to the NFSPL
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/badges/10-auckland-senior.png" alt="Auckland Senior badge"
            style={{ display: 'block', height: '110px', width: 'auto', margin: '0 auto 16px', filter: 'drop-shadow(0 4px 14px #000000B0)' }} />
          <p className="text-xs font-black uppercase tracking-[0.3em]" style={{ color: GOLD, marginBottom: '14px' }}>National Fastpitch Championship</p>
          <div className="h-px w-24" style={{ background: COBALT, margin: '0 auto 22px' }} />
          <h1 className="text-4xl sm:text-5xl font-black text-white" style={{ fontFamily: 'var(--font-heading)', marginBottom: '16px' }}>
            NFC Teams
          </h1>
          <p className="text-sm text-white/70 leading-relaxed" style={{ maxWidth: '540px', marginLeft: 'auto', marginRight: 'auto', marginBottom: '22px' }}>
            The NFSPL players representing Auckland at the National Fastpitch Championship,
            18–21 February 2027 at Rosedale Park, North Harbour. Tap a player to see their card.
          </p>
          <GradeSwitch grade={grade} mensHref="/nfs/nfc-teams" womensHref="/nfs/nfc-teams?grade=womens" />
        </div>
      </section>

      <section style={{ borderTop: '1px solid #ffffff0a', padding: '30px 20px 60px' }}>
        <p className="text-center text-[11px] font-black uppercase tracking-[0.3em]" style={{ color: SILVER, marginBottom: '18px' }}>
          Auckland {isWomen ? 'Women' : 'Men'}{team.length ? ` · ${team.length} players` : ''}
        </p>
        {team.length === 0 && (
          <p className="text-center text-sm text-white/60">The Auckland Women&apos;s team hasn&apos;t been named yet.</p>
        )}
        <NfcTeamsClient team={team} cards={cards} grade={grade}
          siteTheme={siteTheme} cardStyle={cardStyle} />
        {isWomen && team.length > 0 && AKL_NFC_WOMEN_TBC > 0 && (
          <p className="text-center text-xs font-black uppercase tracking-[0.2em]" style={{ color: GOLD, marginTop: '22px' }}>
            {AKL_NFC_WOMEN_TBC} players to be confirmed
          </p>
        )}
      </section>

      <Footer />
    </main>
  )
}
