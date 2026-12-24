'use client'
import { usePathname } from 'next/navigation'

const LINKS = [
  { label: 'Home', href: '/nfc' },
  { label: 'My squad', href: '/nfc/team' },
  { label: 'Players', href: '/nfc/players' },
  { label: 'Ladders', href: '/nfc/ladder' },
  { label: 'Rules', href: '/nfc/rules' },
]

export default function NfcNav() {
  const path = usePathname()
  return (
    <nav className="nfc-nav" aria-label="NFC section">
      {LINKS.map(l => <a key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>{l.label}</a>)}
    </nav>
  )
}
