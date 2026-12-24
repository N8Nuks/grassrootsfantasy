import type { CSSProperties } from 'react'
import { kitOf, LOGOS } from '@/lib/nfc/config'
import { splitName } from '@/lib/names'

export const kitVars = (association: string) => {
  const k = kitOf(association)
  return { '--base': k.base, '--deep': k.deep, '--light': k.light, '--trim': k.trim, '--pat': k.pattern } as CSSProperties
}

/* Foil card. Colour is the association's, never the star value. The background is
   the Softball NZ tapestry in the association's second colour (approved for use,
   24 Dec 2026). */
export default function NfcCard({ name, association, positions, stars, width }: {
  name: string; association: string; positions: string[]; stars: number; width?: number
}) {
  const k = kitOf(association)
  const n = splitName(name)
  const last = n.last || n.first
  return (
    <div className="nfc-card" style={{ ...kitVars(association), ...(width ? { '--w': `${width}px` } : {}) } as CSSProperties}
      role="img" aria-label={`${name}, ${k.name}, ${positions.join(' and ')}, ${stars} stars`}>
      <div className="nfc-card-in">
        <span className="pat" aria-hidden="true" />
        <span className="pos nfc-narrow">{positions.join(' / ')}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {LOGOS[k.name] && <img className="logo" src={LOGOS[k.name].src} alt="" />}
        <span className="num nfc-wide">{stars}</span>
        <span className="stars" aria-hidden="true">{'★'.repeat(stars)}</span>
        <span className="plate nfc-narrow">{n.last ? n.first : ' '}<b className={last.length > 11 ? 'long' : ''}>{last}</b></span>
        <span className="assoc nfc-narrow">{k.name}</span>
      </div>
    </div>
  )
}
