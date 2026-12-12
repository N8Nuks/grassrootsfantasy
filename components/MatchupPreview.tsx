import type { MatchupPreviewData, PreviewSide } from '@/lib/matchupPreview'

/* Pre-game matchup preview: projected score and win chance, recent form, a
   side-by-side comparison, and where the manager projects ahead. The viewer is
   always on the left in gold; the opponent is on the right in cyan. */

const GOLD = '#F5B921'
const CYAN = '#35DDFB'
const DIM = '#8A94A8'
const LINE = '#1C2434'

const ord = (n: number) => {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
const show = (x: number | null) => (x == null ? '—' : String(x))

const box = { background: '#111828', border: '1px solid #232B3D', borderRadius: '18px', padding: '18px 20px', marginTop: '14px' } as const
const head = { fontFamily: 'var(--font-heading)', fontWeight: 800, letterSpacing: '0.2em', fontSize: '11px', color: DIM } as const

function Pill({ result, score }: { result: 'W' | 'L' | 'D' | null; score: number }) {
  const color = result === 'W' ? '#3FD475' : result === 'L' ? '#FF6B6B' : '#C9CDD4'
  return (
    <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '13px', background: '#1A2233', borderRadius: '9px', padding: '5px 10px', marginLeft: '6px', color, whiteSpace: 'nowrap' }}>
      {result ? `${result} ` : ''}{score}
    </span>
  )
}

function Row({ label, a, b, first = false }: { label: string; a: string; b: string; first?: boolean }) {
  const num = { fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '21px' } as const
  return (
    <div className="flex items-center justify-between" style={{ padding: '11px 0', borderTop: first ? 'none' : `1px solid ${LINE}` }}>
      <span style={{ ...num, color: GOLD, textShadow: `0 0 12px ${GOLD}70` }}>{a}</span>
      <span style={{ ...head, fontSize: '10px', letterSpacing: '0.22em', textAlign: 'center', padding: '0 8px' }}>{label}</span>
      <span style={{ ...num, color: CYAN, textShadow: `0 0 12px ${CYAN}70` }}>{b}</span>
    </div>
  )
}

const subline = (s: PreviewSide, lead: string) =>
  [lead, s.rank ? ord(s.rank) : null, s.record].filter(Boolean).join(' · ')

export default function MatchupPreview({ data, gradeLabel, roundNumber, myName, theirName, actual }: {
  data: MatchupPreviewData
  gradeLabel: string
  roundNumber: number
  myName: string
  theirName: string
  actual?: { me: number; them: number; provisional: boolean } | null   // once the round is scored
}) {
  const { me, them, chance } = data
  const anyForm = me.form.length > 0 || them.form.length > 0
  const big = { fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: 'clamp(44px, 13vw, 64px)', lineHeight: 1 } as const
  const name = { fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '17px', letterSpacing: '0.05em', textTransform: 'uppercase' } as const

  return (
    <div style={{ maxWidth: '520px', marginLeft: 'auto', marginRight: 'auto', marginBottom: '32px', background: '#0D1220', border: '1px solid #232B3D', borderRadius: '26px', padding: '22px', color: '#E8ECF4' }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p style={head}>{gradeLabel} · Round {roundNumber} insights</p>
          <p className="text-sm" style={{ color: DIM, marginTop: '4px' }}>
            {actual ? (actual.provisional ? 'Scored · provisional' : 'Final scores in') : 'Lineups locked'}
          </p>
        </div>
        <span style={{ ...head, color: CYAN, border: '1.5px solid #1E8FA6', borderRadius: '20px', padding: '7px 14px', letterSpacing: '0.15em', whiteSpace: 'nowrap' }}>
          Your matchup
        </span>
      </div>

      {/* Projected score */}
      <div style={box}>
        <p style={{ ...head, textAlign: 'center' }}>PROJECTED SCORE</p>
        <div className="flex items-center justify-between" style={{ marginTop: '14px' }}>
          <span style={{ ...big, color: GOLD, textShadow: `0 0 14px ${GOLD}70` }}>{me.projected}</span>
          <span style={{ ...head, fontSize: '16px' }}>V</span>
          <span style={{ ...big, color: CYAN, textShadow: `0 0 14px ${CYAN}70` }}>{them.projected}</span>
        </div>
        <div className="flex justify-between gap-3" style={{ marginTop: '10px' }}>
          <div className="min-w-0">
            <p className="truncate" style={{ ...name, color: GOLD }}>{myName}</p>
            <p className="text-sm" style={{ color: DIM }}>{subline(me, 'You')}</p>
          </div>
          <div className="min-w-0 text-right">
            <p className="truncate" style={{ ...name, color: CYAN }}>{theirName}</p>
            <p className="text-sm" style={{ color: DIM }}>{subline(them, '') || ' '}</p>
          </div>
        </div>
        {actual && (
          <div className="flex items-center justify-between" style={{ marginTop: '14px', paddingTop: '12px', borderTop: `1px solid ${LINE}` }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '26px', color: '#E8ECF4' }}>{actual.me}</span>
            <span style={{ ...head, fontSize: '10px', textAlign: 'center' }}>
              {actual.provisional ? 'ACTUAL · PROVISIONAL' : 'ACTUAL SCORE'}
            </span>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '26px', color: '#E8ECF4' }}>{actual.them}</span>
          </div>
        )}
        <div className="flex overflow-hidden" style={{ height: '9px', borderRadius: '9px', marginTop: '18px' }}>
          <div style={{ width: `${chance}%`, background: GOLD }} />
          <div style={{ width: `${100 - chance}%`, background: CYAN }} />
        </div>
        <div className="flex justify-between text-sm" style={{ marginTop: '8px', color: DIM }}>
          <span><b style={{ color: '#E8ECF4' }}>{chance}%</b> {actual ? 'pre-game chance' : 'chance'}</span>
          <b style={{ color: '#E8ECF4' }}>{100 - chance}%</b>
        </div>
      </div>

      {/* Form */}
      {anyForm && (
        <div style={box}>
          <p style={head}>FORM · LAST 3 ROUNDS</p>
          {[{ n: myName, s: me }, { n: theirName, s: them }].map(({ n, s }) => (
            <div key={s.id} className="flex items-center justify-between gap-2" style={{ marginTop: '12px' }}>
              <span className="truncate" style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '14px', color: '#AEB7C8' }}>{n}</span>
              <span className="shrink-0">
                {s.form.length
                  ? s.form.map(f => <Pill key={f.round} result={f.result} score={f.score} />)
                  : <span className="text-sm" style={{ color: DIM }}>No rounds yet</span>}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Side by side */}
      <div style={{ ...box, paddingTop: '8px', paddingBottom: '8px' }}>
        <Row first label="SEASON RANK" a={me.rank ? ord(me.rank) : '—'} b={them.rank ? ord(them.rank) : '—'} />
        <Row label="LAST 3 AVG" a={show(me.last3)} b={show(them.last3)} />
        <Row label="SEASON AVG" a={show(me.seasonAvg)} b={show(them.seasonAvg)} />
        <Row label="BEST ROUND" a={show(me.best)} b={show(them.best)} />
        {data.lineupsNamed && (
          <Row label="STARTERS PLAYING" a={`${me.startersPlaying} / ${me.startersTotal}`} b={`${them.startersPlaying} / ${them.startersTotal}`} />
        )}
      </div>

      {/* Where you can beat them */}
      <div style={{ ...box, paddingBottom: '6px' }}>
        <p style={{ ...head, color: '#3FD475', marginBottom: '12px' }}>WHERE YOU CAN BEAT THEM</p>
        {data.edges.length ? data.edges.map(e => (
          <div key={e.label} className="flex justify-between gap-3" style={{ padding: '12px 0', borderTop: `1px solid ${LINE}`, fontSize: '17px' }}>
            <span>{e.label}</span>
            <span className="text-right" style={{ color: DIM, fontSize: '14px' }}>{e.detail}</span>
          </div>
        )) : (
          <p className="text-sm" style={{ color: DIM, padding: '12px 0', borderTop: `1px solid ${LINE}` }}>
            They project ahead in every area. You&apos;ll need a big round.
          </p>
        )}
      </div>

      <p style={{ color: DIM, fontSize: '12px', marginTop: '14px', lineHeight: 1.5 }}>
        Projection uses each player&apos;s season average in the slot you&apos;ve picked them for, from the lineups locked for this round.
        {data.lineupsNamed ? ' A player left out of their club’s named team is counted as not playing.' : ''}
      </p>
    </div>
  )
}
