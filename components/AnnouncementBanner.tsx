'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AKL_NFC_WOMEN, aklNfcBannerLive } from '@/lib/aucklandNfc'

/* Site-wide announcement, shown to everyone just under the nav until its end
   date or until the user closes it (remembered on this device). To run a new
   one, change KEY, the wording and the end date. */
const KEY = 'gf-ann-akl-nfc-2027-women'
// /nfs carries its own permanent NFC banner, so the pop-up stays off there
const EXACT_QUIET = ['/nfs']
const QUIET_PATHS = ['/nfc', '/admin', '/login', '/register', '/nfs/nfc-teams']

export default function AnnouncementBanner() {
  const pathname = usePathname()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!aklNfcBannerLive()) return
    let closed = false
    try { closed = localStorage.getItem(KEY) === '1' } catch { /* storage blocked — just show it */ }
    // reading localStorage has to wait for the browser, so this runs after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!closed) setShow(true)
  }, [])

  function close() {
    setShow(false)
    try { localStorage.setItem(KEY, '1') } catch { /* ignore */ }
  }

  if (!show) return null
  if (QUIET_PATHS.some(p => pathname?.startsWith(p)) || EXACT_QUIET.includes(pathname ?? '')) return null

  return (
    <div className="fixed left-3 right-3 z-30 rounded-xl"
      role="status"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 76px)',
        maxWidth: '760px', marginLeft: 'auto', marginRight: 'auto',
        background: 'linear-gradient(100deg, #1A3FB8 0%, #2456E6 100%)',
        boxShadow: '0 6px 26px #00000080',
        padding: '10px 12px 10px 14px',
        transform: 'translateZ(0)',
        WebkitTransform: 'translateZ(0)',
      }}>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/badges/10-auckland-senior.png" alt="" aria-hidden style={{ height: '44px', width: 'auto', flexShrink: 0 }} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-white uppercase tracking-wide" style={{ fontFamily: 'var(--font-heading)' }}>
            Auckland Women&apos;s NFC team named
          </p>
          <p className="text-xs" style={{ color: '#DDE4F5', marginTop: '2px' }}>
            {AKL_NFC_WOMEN.length} GF players picked for the National Fastpitch Championship · 18–21 Feb 2027, Rosedale Park
          </p>
        </div>
        <a href="/nfs/nfc-teams?grade=womens" onClick={close}
          className="shrink-0 rounded-full text-xs font-bold"
          style={{ background: '#FFFFFF', color: '#1A3FB8', padding: '6px 12px' }}>
          See the team
        </a>
        <button onClick={close} aria-label="Close announcement"
          className="shrink-0 text-white/80 hover:text-white"
          style={{ fontSize: '16px', padding: '2px 4px' }}>
          ✕
        </button>
      </div>
    </div>
  )
}
