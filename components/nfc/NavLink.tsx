'use client'
import Link, { useLinkStatus } from 'next/link'

/* A menu tab. It moves between pages without reloading the site, and lights up as
   soon as it is tapped. Not fetched ahead: every page is live, so that would be a
   database call for each tab on screen. */
export default function NavLink({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return <Link href={href} prefetch={false} aria-current={current ? 'page' : undefined}>{children}<Going /></Link>
}
function Going() {
  return useLinkStatus().pending ? <i data-going aria-hidden="true" /> : null
}
