import type { NfcGrade } from '@/lib/nfc/config'

export default function AdminTabs({ on, grade }: { on: 'games' | 'players'; grade: NfcGrade }) {
  const q = grade === 'womens' ? '?grade=womens' : ''
  return (
    <div className="nfc-nav" role="navigation" aria-label="Admin">
      <a href={`/nfc/admin${q}`} aria-current={on === 'games' ? 'page' : undefined}>Days and games</a>
      <a href={`/nfc/admin/players${q}`} aria-current={on === 'players' ? 'page' : undefined}>Players</a>
    </div>
  )
}
