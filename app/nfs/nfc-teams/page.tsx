import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import GradeSwitch from '@/components/GradeSwitch'
import { AKL_NFC_TEAM, AKL_NFC_WOMEN } from '@/lib/aucklandNfc'
import { splitName } from '@/lib/names'

const COBALT = '#2456E6'
const GOLD = '#E8C15A'
const SILVER = '#4DA6FF'

export const metadata = {
  title: 'NFC Teams 2027 — Grassroots Fantasy',
}

const clubSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

export default async function NfcTeams({ searchParams }: { searchParams: Promise<{ grade?: string }> }) {
  const params = await searchParams
  const isWomen = params.grade === 'womens'
  const grade: 'mens' | 'womens' = isWomen ? 'womens' : 'mens'
  const team = [...(isWomen ? AKL_NFC_WOMEN : AKL_NFC_TEAM)].sort((a, b) =>
    a.club.localeCompare(b.club) || splitName(a.name).last.localeCompare(splitName(b.name).last))

  return (
    <main className="min-h-screen flex flex-col" style={{ background: '#0D0D0F' }}>
      <Nav />

      <section className="relative px-6 sm:px-12 overflow-hidden" style={{ paddingTop: '90px', paddingBottom: '36px' }}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 75% 55% at 50% 0%, #10214D 0%, #0D0D0F 70%)' }} />
        <div className="relative z-10 text-center" style={{ maxWidth: '740px', marginLeft: 'auto', marginRight: 'auto' }}>
          <a href="/nfs" className="inline-block text-xs font-black uppercase tracking-[0.2em]"
            style={{ color: SILVER, opacity: 0.75, marginBottom: '18px' }}>
            ← Back to the NFSPL
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/badges/10-auckland-senior.png" alt="Auckland Senior badge"
            className="mx-auto" style={{ height: '110px', width: 'auto', marginBottom: '14px', filter: 'drop-shadow(0 4px 14px #000000B0)' }} />
          <p className="text-xs font-black uppercase tracking-[0.3em] mb-3" style={{ color: GOLD }}>National Fastpitch Championship</p>
          <div className="mx-auto mb-6 h-px w-24" style={{ background: COBALT }} />
          <h1 className="text-4xl sm:text-5xl font-black text-white mb-5" style={{ fontFamily: 'var(--font-heading)' }}>
            NFC Teams
          </h1>
          <p className="text-sm text-white/70 leading-relaxed" style={{ maxWidth: '540px', marginLeft: 'auto', marginRight: 'auto', marginBottom: '22px' }}>
            The NFSPL players representing Auckland at the National Fastpitch Championship,
            18–21 February 2027 at Rosedale Park, North Harbour. Look for the Auckland badge on their cards.
          </p>
          <GradeSwitch grade={grade} mensHref="/nfs/nfc-teams" womensHref="/nfs/nfc-teams?grade=womens" />
        </div>
      </section>

      <section className="px-6 sm:px-12" style={{ borderTop: '1px solid #ffffff0a', paddingTop: '30px', paddingBottom: '60px' }}>
        <p className="text-center text-[11px] font-black uppercase tracking-[0.3em]" style={{ color: SILVER, marginBottom: '18px' }}>
          Auckland {isWomen ? 'Women' : 'Men'}{team.length ? ` · ${team.length} players` : ''}
        </p>
        {team.length === 0 && (
          <p className="text-center text-sm text-white/60">The Auckland Women&apos;s team hasn&apos;t been named yet.</p>
        )}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2" style={{ maxWidth: '760px', marginLeft: 'auto', marginRight: 'auto' }}>
          {team.map(p => {
            const n = splitName(p.name)
            return (
              <div key={p.name} className="flex items-center gap-3 rounded-xl"
                style={{ background: '#121215', border: `1px solid ${COBALT}40`, padding: '12px 14px' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/clubs/${clubSlug(p.club)}.jpg`} alt={p.club}
                  className="rounded-full object-cover shrink-0" style={{ width: '36px', height: '36px', border: '1px solid #ffffff20' }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-white truncate" style={{ fontFamily: 'var(--font-heading)' }}>
                    {n.first} <span className="uppercase">{n.last}</span>
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: SILVER }}>{p.club}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/badges/10-auckland-senior.png" alt="" aria-hidden style={{ height: '34px', width: 'auto' }} />
              </div>
            )
          })}
        </div>
      </section>

      <Footer />
    </main>
  )
}
