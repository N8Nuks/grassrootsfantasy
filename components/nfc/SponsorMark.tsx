import type { Sponsor } from '@/lib/nfc/sponsors'

/* A sponsor's logo, or their name until we have it, linked to their site */
export default function SponsorMark({ sponsor, size }: { sponsor: Sponsor; size: number }) {
  return (
    <a href={sponsor.site} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', color: 'inherit' }}>
      {sponsor.logo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={sponsor.logo} alt={sponsor.name} style={{ height: `${Math.round(size * 2.4)}px`, width: 'auto', borderRadius: '8px', display: 'block' }} />
        : <span className="nfc-wide" style={{ fontSize: `${size}px` }}>{sponsor.name}</span>}
    </a>
  )
}
