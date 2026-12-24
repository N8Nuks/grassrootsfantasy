import { AVATAR_IMAGES } from '@/lib/avatars'

/* The GF figures, less the ones in an NFSPL club's kit. Small copies are in
   public/avatars/sm, so a ladder full of them still loads quickly. */
export const NFC_AVATARS: string[] = AVATAR_IMAGES.filter(f => !f.includes('ramblers'))
export const NFC_FRAMES = ['gold', 'crystal', 'diamond']
export const smallAvatar = (file: string) => `sm/${file.replace(/\.png$/, '.webp')}`
