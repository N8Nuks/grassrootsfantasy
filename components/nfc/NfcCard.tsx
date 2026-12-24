import type { CSSProperties } from 'react'
import { kitOf } from '@/lib/nfc/config'
import { splitName } from '@/lib/names'

export const kitVars = (association: string) => {
  const k = kitOf(association)
  return { '--base': k.base, '--deep': k.deep, '--light': k.light, '--trim': k.trim } as CSSProperties
}

/* Foil card. Colour is the association's, never the star value. The seam
   pattern is our own drawing and holds the place of the Softball NZ tapestry
   until they approve its use. */
export default function NfcCard({ name, association, positions, stars, width }: {
  name: string; association: string; positions: string[]; stars: number; width?: number
}) {
  const k = kitOf(association)
  const n = splitName(name)
  const id = `seam-${association}`
  const last = n.last || n.first
  return (
    <div className="nfc-card" style={{ ...kitVars(association), ...(width ? { '--w': `${width}px` } : {}) } as CSSProperties}
      role="img" aria-label={`${name}, ${k.name}, ${positions.join(' and ')}, ${stars} stars`}>
      <div className="nfc-card-in">
        <svg className="pat" aria-hidden="true">
          <defs>
            <pattern id={id} width="44" height="30" patternUnits="userSpaceOnUse">
              <path d="M2 28 L22 12 L42 28" fill="none" stroke={k.pattern} strokeWidth="3" />
              <path d="M7 24 l-2 -9 M12 20 l-2 -9 M17 16 l-2 -9 M37 24 l2 -9 M32 20 l2 -9 M27 16 l2 -9" stroke={k.pattern} strokeWidth="2.4" strokeLinecap="round" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
        <span className="pos nfc-narrow">{positions.join(' / ')}</span>
        <span className="num nfc-wide">{stars}</span>
        <span className="stars" aria-hidden="true">{'★'.repeat(stars)}</span>
        <span className="plate nfc-narrow">{n.last ? n.first : ' '}<b className={last.length > 11 ? 'long' : ''}>{last}</b></span>
        <span className="assoc nfc-narrow">{k.name}</span>
      </div>
    </div>
  )
}
