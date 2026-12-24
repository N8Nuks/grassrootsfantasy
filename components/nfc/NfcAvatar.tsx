import ClubAvatar from '@/components/ClubAvatar'
import { KITS, kitOf, lettersOf, LOGOS } from '@/lib/nfc/config'
import { smallAvatar } from '@/lib/nfc/avatars'

/* A manager's icon: the figure they chose, or their association's logo. An
   association we have no logo for gets its letters instead. */
export default function NfcAvatar({ association, image, frame, size }: { association: string; image: string | null; frame: string; size: number }) {
  const logo = LOGOS[association]
  const k = kitOf(Object.keys(KITS).find(c => KITS[c].name === association) ?? '')
  return (
    <ClubAvatar club={association} image={image && smallAvatar(image)} frame={frame} size={size}>
      {logo ? (
        <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', background: logo.disc }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo.src} alt="" style={{ width: `${logo.fill ?? 80}%`, height: `${logo.fill ?? 80}%`, objectFit: 'contain' }} />
        </span>
      ) : (
        <span className="nfc-narrow" aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: '#fff', fontSize: size * 0.36, lineHeight: 1, letterSpacing: 0, textShadow: '0 1px 3px #000', background: `linear-gradient(145deg, ${k.light}, ${k.base} 50%, ${k.deep})` }}>{lettersOf(association)}</span>
      )}
    </ClubAvatar>
  )
}
