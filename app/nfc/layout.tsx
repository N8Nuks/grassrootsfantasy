import type { Metadata } from 'next'
import NfcFooter from '@/components/nfc/NfcFooter'
import NfcHeader from '@/components/nfc/NfcHeader'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { nfcGate, nfcIsOwner } from '@/lib/nfc/server'
import './nfc.css'

export const dynamic = 'force-dynamic'
const title = 'Grassroots Fantasy SNZ NFC 2027'
const description = 'Pick 16 players and spend 100 stars. Fantasy softball for the National Fastpitch Championship, 18 to 21 February 2027.'
export const metadata: Metadata = {
  title, description,
  applicationName: 'GF SNZ NFC',
  manifest: '/nfc/manifest.json',   // its own home-screen app, opening at the NFC
  appleWebApp: { capable: true, title: 'GF SNZ NFC', statusBarStyle: 'black-translucent' },
  openGraph: { title, description, url: 'https://www.grassrootsfantasy.co.nz/nfc', siteName: 'Grassroots Fantasy', locale: 'en_NZ', type: 'website' },
  robots: NFC_PUBLIC ? undefined : { index: false, follow: false },
}

export default async function NfcLayout({ children }: { children: React.ReactNode }) {
  const { user } = await nfcGate()
  const owner = await nfcIsOwner()
  return (
    <>
      <main className="nfc">
        <div className="nfc-sky" aria-hidden="true" />
        <NfcHeader loggedIn={!!user} admin={owner} />
        <div className="nfc-wrap" style={{ paddingTop: '8px', paddingBottom: '72px' }}>
          {!NFC_PUBLIC && (
            <p style={{ fontSize: '14px', fontWeight: 800, color: '#171204', background: '#ffd84a', borderRadius: '8px', padding: '7px 12px' }}>
              Hidden preview. Only admins can see this league.
            </p>
          )}
          {children}
        </div>
      </main>
      <NfcFooter loggedIn={!!user} />
    </>
  )
}
