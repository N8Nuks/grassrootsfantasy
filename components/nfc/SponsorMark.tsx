import type { Sponsor } from '@/lib/nfc/sponsors'

/* A sponsor's logo, or their name until we have it. Links to their site once we have that. */
export default function SponsorMark({ sponsor, size }: { sponsor: Sponsor; size: number }) {
  const mark = sponsor.logo
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={sponsor.logo} alt={sponsor.name} style={{ height: `${size * 1.8}px`, width: 'auto', maxWidth: '100%', display: 'block' }} />
    : <span className="nfc-wide" style={{ fontSize: `${size}px` }}>{sponsor.name}</span>
  return sponsor.site
    ? <a href={sponsor.site} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', color: 'inherit' }}>{mark}</a>
    : mark
}
