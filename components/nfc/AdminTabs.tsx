import NavLink from './NavLink'
import type { NfcGrade } from '@/lib/nfc/config'

export default function AdminTabs({ on, grade }: { on: 'games' | 'players'; grade: NfcGrade }) {
  const q = grade === 'womens' ? '?grade=womens' : ''
  return (
    <div className="nfc-nav" role="navigation" aria-label="Admin">
      <NavLink href={`/nfc/admin${q}`} current={on === 'games'}>Days and games</NavLink>
      <NavLink href={`/nfc/admin/players${q}`} current={on === 'players'}>Players</NavLink>
    </div>
  )
}
