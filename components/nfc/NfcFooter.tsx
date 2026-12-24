import SponsorMark from '@/components/nfc/SponsorMark'
import { PRIZES_BY } from '@/lib/nfc/sponsors'

export default function NfcFooter({ loggedIn }: { loggedIn: boolean }) {
  const cols: [string, [string, string][]][] = [
    ['Play', [['Home', '/nfc'], ['My squad', '/nfc/team'], ['Players', '/nfc/players'], ['Ladders', '/nfc/ladder'], ['Records', '/nfc/records'], ['Rules', '/nfc/rules']]],
    ['Account', [...(loggedIn ? [['Change password', '/nfc/reset-password']] : [['Join', '/nfc/join'], ['Log in', '/nfc/login']]) as [string, string][],
      ['Contact', 'mailto:info@grassrootsfantasy.co.nz'], ['All leagues', '/leagues']]],
  ]
  return (
    <footer className="nfc nfc-foot">
      <span className="nfc-tap" aria-hidden="true" />
      <div className="nfc-wrap">
        <div className="nfc-foot-cols">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nfc/snz-logo.webp" alt="Softball New Zealand, Poiuka Aotearoa" width={840} height={313} style={{ width: '170px', height: 'auto', display: 'block', marginBottom: '20px' }} />
            <p className="nfc-wide" style={{ fontSize: '19px' }}>SNZ NFC 2027</p>
            <p style={{ marginTop: '10px', fontSize: '14px', lineHeight: 1.6, color: 'var(--nfc-dim)' }}>18 to 21 February 2027<br />Rosedale Park, North Harbour</p>
            <p className="nfc-narrow" style={{ fontSize: '17px', color: 'var(--nfc-gold)', margin: '20px 0 6px' }}>Prizes by</p>
            <SponsorMark sponsor={PRIZES_BY} size={19} />
          </div>
          {cols.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="nfc-narrow" style={{ fontSize: '17px', color: 'var(--nfc-gold)', marginBottom: '4px' }}>{title}</p>
              {links.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
            </nav>
          ))}
        </div>
        <div className="nfc-foot-base">
          <a href="https://blackdiamondlabs.co.nz" target="_blank" rel="noopener noreferrer">Platform delivered by Black Diamond Labs Ltd</a>
          <a href="https://instagram.com/grassrootsfantasy" target="_blank" rel="noopener noreferrer">@grassrootsfantasy</a>
        </div>
      </div>
    </footer>
  )
}
