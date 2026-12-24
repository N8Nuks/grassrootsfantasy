import NavLink from './NavLink'
import type { NfcGrade } from '@/lib/nfc/config'

export default function GradeTabs({ grade, path }: { grade: NfcGrade; path: string }) {
  return (
    <div className="nfc-nav" role="navigation" aria-label="Grade">
      <NavLink href={path} current={grade === 'mens'}>Men&apos;s</NavLink>
      <NavLink href={`${path}?grade=womens`} current={grade === 'womens'}>Women&apos;s</NavLink>
    </div>
  )
}
