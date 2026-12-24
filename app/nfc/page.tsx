import type { CSSProperties } from 'react'
import Link from 'next/link'
import NfcCard from '@/components/nfc/NfcCard'
import Sponsors from '@/components/nfc/Sponsors'
import { KITS, LOGOS, TOURNAMENT_START } from '@/lib/nfc/config'
import { early, nfcDraft, nfcEveryone, nfcGate, nfcPlayers } from '@/lib/nfc/server'
import { PRIZES } from '@/lib/nfc/sponsors'

const STEPS = [
  ['Pick 16', '11 on the field and 5 on the bench. All 16 score, in every game they play.'],
  ['Spend 100 stars', 'Every player costs 5 to 10 stars. Take the big names, but leave enough to fill all 16 spots.'],
  ['Name your captain', 'Your Captain for the Day scores 2× and your Vice Captain 1.5×. Each player can do each job once.'],
  ['Make your moves', 'Bring in up to two new players on Thursday night and one more on Friday night. Then your team is locked.'],
]

export default async function NfcHome() {
  early(nfcEveryone('mens'))   // nfcPlayers picks this up
  const { user, isAdmin } = await nfcGate()
  const [mens, squad] = await Promise.all([nfcPlayers('mens', isAdmin), user ? nfcDraft(user.id, 'mens') : null])
  // One card each from five associations, highest stars first
  const seen = new Set<string>()
  const top = mens.filter(p => !seen.has(p.association) && seen.add(p.association)).slice(0, 5)
  const fan = [top[3], top[1], top[0], top[2], top[4]].filter(Boolean)
  // eslint-disable-next-line react-hooks/purity -- rendered on the server for each request
  const days = Math.ceil((TOURNAMENT_START - Date.now()) / 86_400_000)

  return (
    <>
      <header style={{ textAlign: 'center', padding: '34px 0 26px' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/nfc/snz-logo.webp" alt="Softball New Zealand, Poiuka Aotearoa" width={840} height={313} style={{ width: '190px', height: 'auto', display: 'block', margin: '0 auto 26px' }} />
        <p className="nfc-narrow" style={{ fontSize: '21px', color: 'var(--nfc-gold)', marginBottom: '12px' }}>National Fastpitch Championship</p>
        <h1>Four days.<br />One squad.</h1>
        <p style={{ fontSize: '17px', lineHeight: 1.6, maxWidth: '46ch', margin: '20px auto 24px', color: '#dfe7f8' }}>
          Pick your team from the best players in the country. 18 to 21 February 2027, Rosedale Park, North Harbour.
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link prefetch={false} className="nfc-btn" href={user ? '/nfc/team' : '/nfc/join'}>{squad ? 'Go to my squad' : 'Pick your squad'}</Link>
          <Link prefetch={false} className="nfc-btn nfc-btn-quiet" href="/nfc/players">See the players</Link>
        </div>
        {days > 0 && <p className="nfc-narrow" style={{ fontSize: '20px', marginTop: '22px' }}>{days} {days === 1 ? 'day' : 'days'} to go</p>}
      </header>

      {fan.length > 0 && (
        <div className="nfc-fan" style={{ padding: '14px 0 58px' }}>
          {fan.map((p, i) => {
            const o = i - (fan.length - 1) / 2
            return (
              <div key={p.id} style={{ transform: `translateY(${Math.abs(o) * 16}px) rotate(${o * 6}deg)`, zIndex: 5 - Math.abs(o) }}>
                <NfcCard name={p.name} association={p.association} positions={p.positions} stars={p.stars} />
              </div>
            )
          })}
        </div>
      )}

      <section className="nfc-panel" style={{ padding: '26px 22px', marginBottom: '16px' }}>
        <h2 style={{ marginBottom: '20px' }}>How it works</h2>
        <ol style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '22px' }}>
          {STEPS.map(([t, d]) => (
            <li key={t}>
              <p className="nfc-wide" style={{ fontSize: '19px', color: 'var(--nfc-gold)', marginBottom: '8px' }}>{t}</p>
              <p style={{ fontSize: '16px', lineHeight: 1.55, color: '#dfe7f8' }}>{d}</p>
            </li>
          ))}
        </ol>
        <p style={{ marginTop: '20px' }}><Link prefetch={false} href="/nfc/rules" style={{ color: 'var(--nfc-gold)', fontWeight: 800, textDecoration: 'underline' }}>Read the full rules</Link></p>
      </section>

      <section className="nfc-panel" style={{ padding: '26px 22px', marginBottom: '16px' }}>
        <h2 style={{ marginBottom: '8px' }}>Prizes</h2>
        <p style={{ fontSize: '16px', lineHeight: 1.6, color: '#dfe7f8', marginBottom: '20px' }}>Two to win in each grade, men&apos;s and women&apos;s.</p>
        <ul style={{ listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '22px', marginBottom: '20px' }}>
          {PRIZES.map(([t, d]) => (
            <li key={t}>
              <p className="nfc-wide" style={{ fontSize: '19px', color: 'var(--nfc-gold)', marginBottom: '8px' }}>{t}</p>
              <p style={{ fontSize: '16px', lineHeight: 1.55, color: '#dfe7f8' }}>{d}</p>
            </li>
          ))}
        </ul>
        <p style={{ fontSize: '16px', lineHeight: 1.6, color: '#dfe7f8', marginBottom: '24px' }}>Daily winners get a shout-out on our social media.</p>
        <Sponsors size={26} />
      </section>

      <section className="nfc-panel" style={{ padding: '26px 22px', marginBottom: '16px' }}>
        <h2 style={{ marginBottom: '10px' }}>NFC records</h2>
        <p style={{ fontSize: '16px', lineHeight: 1.6, color: '#dfe7f8', maxWidth: '62ch', marginBottom: '18px' }}>
          Every champion since 2001/02 and the players with the most titles. Plus the top 10 in hits, home runs, strikeouts and more.
        </p>
        <Link prefetch={false} className="nfc-btn nfc-btn-quiet" href="/nfc/records">See the records</Link>
      </section>

      <section className="nfc-panel" style={{ padding: '26px 22px' }}>
        <h2 style={{ marginBottom: '10px' }}>Play for your association</h2>
        <p style={{ fontSize: '16px', lineHeight: 1.6, color: '#dfe7f8', maxWidth: '62ch', marginBottom: '18px' }}>
          Choose any association in New Zealand when you enter. The top three managers from each one add up on the association ladder.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(148px, 1fr))', gap: '8px' }}>
          {Object.entries(KITS).map(([code, k]) => (
            <span key={code} className="nfc-narrow" style={{ position: 'relative', overflow: 'hidden', fontSize: '20px', padding: '15px 12px', borderRadius: '10px', background: `linear-gradient(135deg, ${k.light}, ${k.base} 50%, ${k.deep})`, borderBottom: `4px solid ${k.trim}` }}>
              <span className="nfc-tap" style={{ '--pat': k.pattern, '--tap': '520px', opacity: 0.22 } as CSSProperties} aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGOS[k.name]?.src} alt="" style={{ position: 'relative', height: '58px', width: '78px', objectFit: 'contain', objectPosition: 'left center', display: 'block', marginBottom: '10px' }} />
              <span style={{ position: 'relative' }}>{k.name}</span>
            </span>
          ))}
        </div>
      </section>
    </>
  )
}
