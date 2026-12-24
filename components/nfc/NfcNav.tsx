'use client'
import { usePathname } from 'next/navigation'

const LINKS = [
  { label: 'Home', href: '/nfc' },
  { label: 'My squad', href: '/nfc/team' },
  { label: 'Players', href: '/nfc/players' },
  { label: 'Ladders', href: '/nfc/ladder' },
  { label: 'Records', href: '/nfc/records' },
  { label: 'Rules', href: '/nfc/rules' },
]

export default function NfcNav({ admin }: { admin: boolean }) {
  const path = usePathname()
  return (
    <nav className="nfc-nav" aria-label="NFC section">
      {(admin ? [...LINKS, { label: 'Admin', href: '/nfc/admin' }] : LINKS).map(l => <a key={l.href} href={l.href} aria-current={path === l.href || (l.href === '/nfc/admin' && path.startsWith('/nfc/admin/')) ? 'page' : undefined}>{l.label}</a>)}
    </nav>
  )
}
