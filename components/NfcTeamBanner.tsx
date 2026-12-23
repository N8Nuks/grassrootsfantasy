import { AKL_NFC_TEAM, AKL_NFC_WOMEN } from '@/lib/aucklandNfc'

/* NFC teams banner — a permanent, in-page link to the NFC team list (sits on
   /nfs under the nav). Not dismissible; take it off the page to retire it. */
export default function NfcTeamBanner() {
  return (
    <a href="/nfs/nfc-teams" className="gf-nfc-ban block rounded-xl"
      style={{
        maxWidth: '820px', marginLeft: 'auto', marginRight: 'auto',
        background: 'linear-gradient(100deg, #1A3FB8 0%, #2456E6 100%)',
        boxShadow: '0 6px 26px #00000060',
        padding: '10px 14px',
        textDecoration: 'none',
      }}>
      <style>{`
        .gf-nfc-ban { transition: transform 200ms ease, box-shadow 200ms ease; }
        .gf-nfc-ban:hover { transform: translateY(-2px); box-shadow: 0 8px 30px #2456E670; }
        .gf-nfc-ban:focus-visible { outline: 2px solid #E8C15A; outline-offset: 4px; }
        @media (prefers-reduced-motion: reduce) { .gf-nfc-ban { transition: none; } }
      `}</style>
      <span className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/badges/10-auckland-senior.png" alt="" aria-hidden style={{ height: '44px', width: 'auto', flexShrink: 0 }} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-black text-white uppercase tracking-wide" style={{ fontFamily: 'var(--font-heading)' }}>
            Auckland NFC teams named
          </span>
          <span className="block text-xs" style={{ color: '#DDE4F5', marginTop: '2px' }}>
            {AKL_NFC_TEAM.length} men and {AKL_NFC_WOMEN.length} women picked for the National Fastpitch Championship · 18–21 Feb 2027, Rosedale Park
          </span>
        </span>
        <span className="shrink-0 rounded-full text-xs font-bold"
          style={{ background: '#FFFFFF', color: '#1A3FB8', padding: '6px 12px' }}>
          See the teams
        </span>
      </span>
    </a>
  )
}
