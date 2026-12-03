import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/**
 * Small SVG-free chart pieces (plain HTML/CSS, so they reflow and stay crisp) in the landing theme.
 * Colours were validated for colour-blind separation on white: purple, green, amber, plus a neutral.
 * Every chart has a hover/focus tooltip, a legend for 2+ parts, and the same numbers in text nearby.
 */
export const CHART = {
  purple: '#7b3fa3',
  green: '#2a996f',
  amber: '#c98a12',
  neutral: '#c4bacd',
  track: '#f1eaf6',
} as const

/** Fill colours that need dark text when a label sits inside them. */
const DARK_INK = new Set<string>([CHART.amber, CHART.neutral])

interface Tip { x: number; y: number; title: string; body: string }

function useTip() {
  const box = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const show = (el: HTMLElement, title: string, body: string) => {
    const b = box.current?.getBoundingClientRect(); const r = el.getBoundingClientRect()
    if (b) setTip({ x: r.left - b.left + r.width / 2, y: r.top - b.top, title, body })
  }
  const node = tip && (
    <div className="ch-tip" style={{ left: tip.x, top: tip.y }} role="presentation">
      <strong>{tip.title}</strong><span>{tip.body}</span>
    </div>
  )
  return { box, show, hide: () => setTip(null), node }
}

const pct = (v: number, t: number) => (t ? Math.round((v / t) * 100) : 0)

export interface Part { label: string; value: number; color: string }

/**
 * One whole split into parts: a 28px bar of blocks with 2px gaps, each block's share printed
 * inside when it fits, and a legend naming the parts. Zero parts draw nothing.
 */
export function SegmentedBar({ parts, unit = 'item', label }: { parts: Part[]; unit?: string; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0)
  const { box, show, hide, node } = useTip()
  const plural = (n: number) => `${n} ${unit}${n === 1 ? '' : 's'}`
  return (
    <div className="ch-seg" ref={box}>
      <div className="ch-seg-bar" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
        {total === 0 && <span className="ch-seg-empty" />}
        {parts.filter((p) => p.value > 0).map((p) => {
          const share = pct(p.value, total)
          return (
            <span
              key={p.label} className="ch-seg-part" tabIndex={0}
              style={{ flexGrow: p.value, background: p.color, color: DARK_INK.has(p.color) ? '#2a1b36' : '#fff' }}
              aria-label={`${p.label}: ${plural(p.value)}, ${share}%`}
              onPointerEnter={(e) => show(e.currentTarget, p.label, `${plural(p.value)} · ${share}%`)}
              onFocus={(e) => show(e.currentTarget, p.label, `${plural(p.value)} · ${share}%`)}
              onPointerLeave={hide} onBlur={hide}
            >
              {share >= 14 && <b aria-hidden="true">{share}%</b>}
            </span>
          )
        })}
      </div>
      <ul className="ch-legend">
        {parts.map((p) => (
          <li key={p.label}><i style={{ background: p.color }} aria-hidden="true" />{p.label}<span>{p.value}</span></li>
        ))}
      </ul>
      {node}
    </div>
  )
}

export interface Row { label: string; value: number; sub?: string; to?: string; muted?: boolean }

/** Ranked horizontal bars on one baseline: name, bar, value at the tip. One hue; muted rows in grey. */
export function RankedBars({ rows, unit = 'requirement', color = CHART.purple, empty }: {
  rows: Row[]; unit?: string; color?: string; empty?: ReactNode
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const { box, show, hide, node } = useTip()
  if (!rows.length) return <p className="ch-empty">{empty ?? 'Nothing to show yet.'}</p>
  return (
    <div className="ch-bars" ref={box}>
      {rows.map((r) => {
        const body = `${r.value} ${unit}${r.value === 1 ? '' : 's'}${r.sub ? ` · ${r.sub}` : ''}`
        const name = r.to ? <Link to={r.to}>{r.label}</Link> : r.label
        return (
          <div
            key={r.label} className="ch-row" tabIndex={r.to ? -1 : 0}
            onPointerEnter={(e) => show(e.currentTarget.querySelector('.ch-fill') as HTMLElement ?? e.currentTarget, r.label, body)}
            onFocus={(e) => show(e.currentTarget.querySelector('.ch-fill') as HTMLElement ?? e.currentTarget, r.label, body)}
            onPointerLeave={hide} onBlur={hide}
          >
            <span className="ch-name">{name}{r.sub && <small>{r.sub}</small>}</span>
            <span className="ch-track" aria-hidden="true">
              <span className="ch-fill" style={{ width: `${(r.value / max) * 100}%`, background: r.muted ? CHART.neutral : color }} />
            </span>
            <span className="ch-val">{r.value}</span>
          </div>
        )
      })}
      {node}
    </div>
  )
}

/** One ratio against its whole: same-hue lighter track, filled part in purple. */
export function Meter({ value, max, label, note }: { value: number; max: number; label: string; note?: ReactNode }) {
  const share = pct(value, max)
  return (
    <div className="ch-meter">
      <div className="ch-meter-head"><span>{label}</span><b>{share}%</b></div>
      <div className="ch-meter-track" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={`${label}: ${value} of ${max}`}>
        <span style={{ width: `${share}%` }} />
      </div>
      {note && <p className="ch-meter-note">{note}</p>}
    </div>
  )
}
