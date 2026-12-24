import type { Metadata } from 'next'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import NfcNav from '@/components/nfc/NfcNav'
import { NFC_PUBLIC } from '@/lib/nfc/config'
import { nfcGate, nfcIsOwner } from '@/lib/nfc/server'
import './nfc.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'NFC 2027 — Grassroots Fantasy',
  robots: NFC_PUBLIC ? undefined : { index: false, follow: false },
}

export default async function NfcLayout({ children }: { children: React.ReactNode }) {
  await nfcGate()
  const owner = await nfcIsOwner()
  return (
    <>
      <Nav />
      <main className="nfc">
        <div className="nfc-sky" aria-hidden="true" />
        <div className="nfc-wrap" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 78px)', paddingBottom: '72px' }}>
          {!NFC_PUBLIC && (
            <p style={{ fontSize: '13px', fontWeight: 800, color: '#171204', background: '#ffd84a', borderRadius: '8px', padding: '7px 12px', marginBottom: '8px' }}>
              Hidden preview. Only admins can see this section.
            </p>
          )}
          <NfcNav admin={owner} />
          {children}
        </div>
      </main>
      <Footer />
    </>
  )
}
