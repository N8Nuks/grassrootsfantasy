import type { NfcGrade } from '@/lib/nfc/config'

export default function GradeTabs({ grade, path }: { grade: NfcGrade; path: string }) {
  return (
    <div className="nfc-nav" role="navigation" aria-label="Grade">
      <a href={path} aria-current={grade === 'mens' ? 'page' : undefined}>Men&apos;s</a>
      <a href={`${path}?grade=womens`} aria-current={grade === 'womens' ? 'page' : undefined}>Women&apos;s</a>
    </div>
  )
}
