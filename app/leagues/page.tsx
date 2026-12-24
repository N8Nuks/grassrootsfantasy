import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { nfcAccess } from '@/lib/nfc/server'

export default async function Leagues() {
  const { allowed: showNfc } = await nfcAccess()   // admins only until release
  return (
    <main className="min-h-screen w-full flex flex-col" style={{ background: '#141210' }}>
      <Nav />

      <section className="relative px-6 overflow-hidden" style={{ paddingTop: "80px", paddingBottom: "56px" }}>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 0%, #1A2E1F 0%, #141210 65%)' }} />

        {/* Scoresheet / tactics board motif */}
        <svg className="absolute inset-0 w-full h-full" style={{ opacity: 0.07 }} xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1200 600" fill="none">
          <g stroke="#F5F1E8" strokeWidth="1">
            <path d="M60 80 H520 M60 130 H520 M60 180 H520 M60 230 H520 M60 280 H520" />
            <path d="M60 80 V280 M175 80 V280 M290 80 V280 M405 80 V280 M520 80 V280" />
          </g>
          <g stroke="#3FBF63" strokeWidth="1.5">
            <path d="M117 105 L137 125 L117 145 L97 125 Z" />
            <path d="M232 155 L252 175 L232 195 L212 175 Z" />
            <path d="M347 205 L367 225 L347 245 L327 225 Z" />
          </g>
          <g stroke="#F5F1E8" strokeWidth="1.5">
            <path d="M440 100 v20 M448 100 v20 M456 100 v20 M464 100 v20 M436 122 l34 -22" />
          </g>
          <g stroke="#E8D5A3" strokeWidth="2">
            <circle cx="820" cy="140" r="12" />
            <circle cx="920" cy="220" r="12" />
            <path d="M760 300 l24 24 M784 300 l-24 24" />
            <path d="M880 320 l24 24 M904 320 l-24 24" />
            <path d="M832 148 C 870 170, 890 190, 908 210" strokeDasharray="6 6" />
            <path d="M772 296 C 810 260, 850 250, 908 232" strokeDasharray="6 6" />
            <path d="M902 216 l10 -2 -4 10" fill="none" />
          </g>
          <g stroke="#3FBF63" strokeWidth="2">
            <path d="M1000 460 L1080 380 L1160 460 L1080 540 Z" />
            <circle cx="1080" cy="460" r="6" />
          </g>
        </svg>

        <div className="relative z-10 w-full flex flex-col items-center text-center" style={{ maxWidth: '820px', marginLeft: 'auto', marginRight: 'auto' }}>
          <p className="text-xs font-black uppercase tracking-[0.3em] mb-4" style={{ color: '#2D9E4E' }}>Leagues</p>
          <h1 className="text-4xl sm:text-5xl font-black text-[#F5F1E8] mb-6" style={{ fontFamily: 'var(--font-heading)' }}>
            Every competition.<br/>Its own league.
          </h1>
          <p className="text-sm sm:text-base text-[#F5F1E8]/70 max-w-lg mx-auto leading-relaxed">
            Each Grassroots Fantasy league is built for a real competition — its players, its clubs, its season. Pick your league, or bring your competition on board.
          </p>
        </div>
      </section>

      <section className="w-full flex-1" style={{ padding: '0 20px 80px' }}>
        <div className="w-full grid gap-6 sm:gap-8 sm:grid-cols-2" style={{ maxWidth: '900px', marginLeft: 'auto', marginRight: 'auto' }}>

          {/* NFS League — live */}
          <div className={`group relative rounded-[2rem] p-7 sm:p-10 flex flex-col items-center gap-5 text-center transition-all hover:scale-[1.01] ${showNfc ? '' : 'sm:col-span-2'}`}
            style={{ background: 'linear-gradient(160deg, #10214D 0%, #141210 100%)', border: '2px solid #E8C15A70', boxShadow: '0 0 40px #E8C15A20', padding: '40px 24px 28px' }}>
            <div className="flex items-center justify-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full animate-pulse" style={{ background: '#2D9E4E' }} />
              <span className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: '#E8C15A', lineHeight: "1.6" }}>Now Live · Men&apos;s &amp; Women&apos;s</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-[#F5F1E8] leading-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              NFS Premier League
            </h2>
            <p className="text-sm sm:text-base text-[#F5F1E8]/70 leading-relaxed" style={{ maxWidth: '520px' }}>
              The Northern Fastpitch Series, endorsed by the Auckland Softball Association. Collect the players, build your lineup, and play along every weekend — free, in both grades.
            </p>
            <a href="/nfs" className="w-full text-center text-base font-black uppercase tracking-widest rounded-full transition-all hover:scale-[1.02]"
              style={{ color: '#0D0D0F', background: '#E8C15A', padding: "20px 24px", maxWidth: '420px', marginTop: 'auto', boxShadow: '0 0 26px #E8C15A45' }}>
              Enter the NFSPL
            </a>
          </div>

          {/* SNZ NFC — its own league, home page and sign-up */}
          {showNfc && (
            <div className="group relative overflow-hidden rounded-[2rem] p-7 sm:p-10 flex flex-col items-center gap-5 text-center transition-all hover:scale-[1.01]"
              style={{ background: "linear-gradient(180deg, #050a16b0 0%, #050a16f0 60%), url('/nfc/night.webp') center 22% / cover, #050a16", border: '2px solid #FFD84A70', boxShadow: '0 0 40px #FFD84A20', padding: '40px 24px 28px' }}>
              <span className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: '#FFD84A', lineHeight: '1.6' }}>
                {NFC_PUBLIC ? <>18–21 Feb 2027 · Men&apos;s &amp; Women&apos;s</> : 'Hidden · Only admins see this'}
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/nfc/snz-logo.webp" alt="Softball New Zealand, Poiuka Aotearoa" width={840} height={313} style={{ width: '170px', height: 'auto' }} />
              <h2 className="text-3xl sm:text-4xl font-black text-[#F5F1E8] leading-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                SNZ NFC
              </h2>
              <p className="text-sm sm:text-base text-[#F5F1E8]/80 leading-relaxed" style={{ maxWidth: '520px' }}>
                The National Fastpitch Championship. Pick 16 players, spend 100 stars, and play all four days at Rosedale Park.
              </p>
              <a href="/nfc" className="w-full text-center text-base font-black uppercase tracking-widest rounded-full transition-all hover:scale-[1.02]"
                style={{ color: '#171204', background: '#FFD84A', padding: '20px 24px', maxWidth: '420px', marginTop: 'auto', boxShadow: '0 0 26px #FFD84A45' }}>
                Enter the SNZ NFC
              </a>
            </div>
          )}

          {/* Your competition — invitation */}
          <div className="relative rounded-[2rem] p-7 sm:p-10 flex flex-col items-center gap-5 text-center sm:col-span-2"
            style={{ background: '#18151080', border: '1px dashed #F5F1E830', padding: '40px 24px 28px' }}>
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#F5F1E8]/50" style={{ lineHeight: "1.6" }}>Coming Soon</span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#F5F1E8]/80 leading-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              Your competition here
            </h2>
            <p className="text-sm text-[#F5F1E8]/60 leading-relaxed" style={{ maxWidth: '520px' }}>
              Run a league or association? Any sport, any format, any number of teams — Grassroots Fantasy can build a fantasy league around your competition.
            </p>
            <a href="/join" className="w-full rounded-full text-center font-black uppercase tracking-widest text-[#F5F1E8]/80 border border-[#F5F1E8]/30 hover:border-[#F5F1E8]/60 hover:text-[#F5F1E8] transition-all"
              style={{ padding: "18px 24px", fontSize: "14px", lineHeight: "1.4", maxWidth: '420px' }}>
              Join Grassroots Fantasy
            </a>
          </div>

        </div>
      </section>

      <Footer />
    </main>
  )
}