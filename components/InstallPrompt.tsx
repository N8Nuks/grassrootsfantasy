'use client'
import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/* Pages where the prompt would sit on top of someone mid-signup */
const QUIET_PATHS = ['/register', '/login', '/nfc/join', '/nfc/login', '/nfc/forgot-password', '/nfc/reset-password']

export default function InstallPrompt() {
  const pathname = usePathname()
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [show, setShow] = useState(false)

  useEffect(() => {
    // Already installed? Never prompt.
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true
    if (standalone) return
    try { if (localStorage.getItem('gf-install-dismissed')) return } catch { /* ignore */ }

    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    setIsIOS(ios)

    let cancelled = false
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)

    /* The profile is the durable record; a signed-out visitor gets false back
       and sees the prompt, which is what we want. */
    fetch('/api/install-dismissed')
      .then(r => r.json())
      .then(({ dismissed }: { dismissed?: boolean }) => {
        if (cancelled) return
        if (dismissed) {
          try { localStorage.setItem('gf-install-dismissed', '1') } catch { /* ignore */ }
          return
        }
        setShow(true)
      })
      .catch(() => { if (!cancelled) setShow(true) })

    return () => {
      cancelled = true
      window.removeEventListener('beforeinstallprompt', onPrompt)
    }
  }, [])

  function dismiss() {
    setShow(false)
    try { localStorage.setItem('gf-install-dismissed', '1') } catch { /* ignore */ }
    fetch('/api/install-dismissed', { method: 'POST' })
      .catch(() => { /* local flag still holds for this device */ })
  }

  async function install() {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    dismiss()
  }

  if (!show) return null
  if (QUIET_PATHS.some(p => pathname?.startsWith(p))) return null

  /* No backdrop blur: on iOS Safari a fixed, blurred layer fails to repaint
     while the toolbar collapses on scroll, leaving a blank block. The card is
     near-opaque anyway, and translateZ keeps it on its own layer. */
  return (
    <div className="fixed left-3 right-3 z-[60] rounded-2xl"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
        background: '#181510F7',
        border: '1px solid #E8C15A60',
        boxShadow: '0 0 30px #00000090',
        padding: '16px 18px',
        maxWidth: '460px', marginLeft: 'auto', marginRight: 'auto',
        transform: 'translateZ(0)',
        WebkitTransform: 'translateZ(0)',
      }}>
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" style={{ width: '40px', height: '40px', borderRadius: '9px' }} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black" style={{ fontFamily: 'var(--font-heading)', color: '#F5F1E8' }}>Add to your home screen</p>
          {isIOS ? (
            <p className="text-[11px] leading-relaxed mt-1" style={{ color: '#F5F1E8AA' }}>
              Tap the Share button, then <span style={{ color: '#E8C15A', fontWeight: 700 }}>Add to Home Screen</span> — opens like an app, full screen.
            </p>
          ) : (
            <p className="text-[11px] leading-relaxed mt-1" style={{ color: '#F5F1E8AA' }}>
              Install Grassroots Fantasy for instant access and a full-screen experience.
            </p>
          )}
          <div className="flex items-center gap-3 mt-3">
            {!isIOS && deferred && (
              <button onClick={install}
                className="text-[11px] font-black uppercase tracking-widest rounded-full"
                style={{ color: '#141210', background: '#E8C15A', padding: '9px 20px' }}>
                Install
              </button>
            )}
            <button onClick={dismiss}
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: '#F5F1E870', background: 'none', border: 'none' }}>
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}