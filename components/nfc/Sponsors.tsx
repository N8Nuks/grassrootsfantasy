import SponsorMark from './SponsorMark'
import { BACKED_BY, PRIZES_BY } from '@/lib/nfc/sponsors'

const label = { fontSize: '17px', color: 'var(--nfc-gold)', marginBottom: '4px' } as const

/* Both sponsors, side by side where there is room */
export default function Sponsors({ size }: { size: number }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px 24px' }}>
      <div><p className="nfc-narrow" style={label}>Prizes by</p><SponsorMark sponsor={PRIZES_BY} size={size} /></div>
      <div><p className="nfc-narrow" style={label}>Proudly backed by</p><SponsorMark sponsor={BACKED_BY} size={size} /></div>
    </div>
  )
}
