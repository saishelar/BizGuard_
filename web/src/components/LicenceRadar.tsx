import { Radar, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CountUp } from './motion'
import { LEVEL_LABEL, type LicenceResult } from '../lib/licences'

export interface Preview {
  counts: Record<string, number>
  total: number
  checked: number
  items: { code: string; name: string; level: string; result: Exclude<LicenceResult, 'NOT_INDICATED'> }[]
  stateCovered: boolean
}

// Inner ring: likely required. Middle: potentially applicable. Outer: needs verification.
const RINGS: { result: Preview['items'][number]['result']; r: number; label: string; tone: string }[] = [
  { result: 'LIKELY_REQUIRED', r: 46, label: 'Likely required', tone: 'likely' },
  { result: 'POTENTIALLY_APPLICABLE', r: 78, label: 'Potentially applicable', tone: 'potential' },
  { result: 'NEEDS_VERIFICATION', r: 108, label: 'Needs verification', tone: 'verify' },
]
const C = 130

function hash(s: string) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }

/**
 * Live "licence radar" beside the setup questions: each requirement the current answers point to
 * appears as a dot on its ring. It is a preview of the rules, nothing is saved until the last step.
 */
export function LicenceRadar({ preview, loading }: { preview: Preview | null; loading: boolean }) {
  const prev = useRef<Set<string>>(new Set())
  const [fresh, setFresh] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!preview) return
    const now = new Set(preview.items.map((i) => i.code))
    const added = [...now].filter((c) => !prev.current.has(c))
    const first = prev.current.size === 0
    prev.current = now
    if (first || !added.length) return
    setFresh(new Set(added))
    const t = setTimeout(() => setFresh(new Set()), 2600)
    return () => clearTimeout(t)
  }, [preview])

  const dots = RINGS.flatMap((ring) => {
    const list = (preview?.items ?? []).filter((i) => i.result === ring.result).sort((a, b) => a.code.localeCompare(b.code))
    const offset = ring.r * 3.1
    return list.map((it, idx) => {
      const angle = ((offset + idx * 137.508 + (hash(it.code) % 17)) * Math.PI) / 180
      const r = ring.r + ((hash(it.code) % 9) - 4)
      return { ...it, tone: ring.tone, x: C + r * Math.cos(angle), y: C + r * Math.sin(angle) }
    })
  })
  const latest = [...(preview?.items ?? [])].sort((a, b) => Number(fresh.has(b.code)) - Number(fresh.has(a.code))).slice(0, 5)

  return (
    <aside className={`card lic-radar${loading ? ' busy' : ''}`} aria-labelledby="radar-h">
      <div className="lic-radar-head">
        <h2 id="radar-h"><Radar size={17} aria-hidden="true" /> Live licence radar</h2>
        <span className="lic-radar-live" aria-hidden="true"><i /> {loading ? 'Checking' : 'Live'}</span>
      </div>
      <div className="lic-radar-stage">
        <svg viewBox="0 0 260 260" aria-hidden="true">
          <defs>
            <radialGradient id="rd-bg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e9fff1" />
            </radialGradient>
            <linearGradient id="rd-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(72,18,100,0)" />
              <stop offset="100%" stopColor="rgba(72,18,100,0.22)" />
            </linearGradient>
          </defs>
          <circle cx={C} cy={C} r={122} fill="url(#rd-bg)" />
          {RINGS.map((r) => <circle key={r.r} cx={C} cy={C} r={r.r} className={`rd-ring ${r.tone}`} />)}
          <line x1={C} y1={8} x2={C} y2={252} className="rd-axis" />
          <line x1={8} y1={C} x2={252} y2={C} className="rd-axis" />
          <g className="rd-sweep"><path d={`M${C} ${C} L${C + 122} ${C} A122 122 0 0 0 ${C + 122 * Math.cos(-0.7)} ${C + 122 * Math.sin(-0.7)} Z`} fill="url(#rd-sweep)" /></g>
          {dots.map((d) => (
            <g key={d.code} className={`rd-dot ${d.tone}${fresh.has(d.code) ? ' fresh' : ''}`} style={{ transformOrigin: `${d.x}px ${d.y}px` }}>
              <circle cx={d.x} cy={d.y} r={9} className="rd-halo" />
              <circle cx={d.x} cy={d.y} r={5} className="rd-core" />
            </g>
          ))}
        </svg>
        <div className="lic-radar-center">
          <CountUp value={preview?.total ?? 0} className="lic-radar-n" duration={600} />
          <span>found so far</span>
        </div>
      </div>

      <ul className="lic-radar-legend">
        {RINGS.map((r) => (
          <li key={r.tone}><i className={r.tone} aria-hidden="true" />{r.label}<b>{preview?.counts[r.result] ?? 0}</b></li>
        ))}
      </ul>

      <div className="lic-radar-list" aria-live="polite">
        {latest.length === 0
          ? <p className="muted">Start answering. Requirements your answers point to appear here as you go.</p>
          : (
            <ul>
              {latest.map((i) => (
                <li key={i.code} className={fresh.has(i.code) ? 'fresh' : undefined}>
                  <i className={RINGS.find((r) => r.result === i.result)!.tone} aria-hidden="true" />
                  <span>{i.name}</span>
                  {fresh.has(i.code) ? <em><Sparkles size={12} aria-hidden="true" /> New</em> : <small>{LEVEL_LABEL[i.level as keyof typeof LEVEL_LABEL] ?? i.level}</small>}
                </li>
              ))}
            </ul>
          )}
        {preview && preview.total > latest.length && <p className="lic-radar-more">+{preview.total - latest.length} more on the results page</p>}
      </div>
      <p className="lic-radar-foot">A preview of BizGuard's rules on {preview?.checked ?? 0} known requirements. Nothing is saved until the last step, and nothing here means you are compliant.</p>
    </aside>
  )
}
