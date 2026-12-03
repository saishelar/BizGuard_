import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'

export interface TrackItem {
  label: string
  /** Colour of the sliding block when this item is selected. */
  color: string
}

/**
 * Pill slider from the reference: a pale bar with round arrow buttons over its ends.
 * Only the selected slot is filled; the block slides to the new slot and changes colour.
 * The selected label sits in a hand-drawn oval; hovering another slot shows its label and
 * draws the oval around it, which erases again when the pointer leaves.
 */
export function TrackSlider({
  items, index, onChange, label, light = false,
}: {
  items: TrackItem[]
  index: number
  onChange: (i: number) => void
  label: string
  /** Light block (dark label) instead of a dark block (white label). */
  light?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const n = items.length
  const go = (d: number) => onChange((index + d + n) % n)

  return (
    <div className={`lp-slider${light ? ' lp-slider-light' : ''}`}>
      <button className="lp-round lp-slider-btn" aria-label="Previous" onClick={() => go(-1)}><ArrowLeft size={16} /></button>
      <div className="lp-slider-bar" role="tablist" aria-label={label} onMouseLeave={() => setHover(null)}>
        <span
          className="lp-slider-block"
          style={{ left: `${(index / n) * 100}%`, width: `${100 / n}%`, background: items[index]!.color }}
          aria-hidden="true"
        />
        {items.map((it, i) => {
          const on = i === index
          const shown = on || hover === i
          return (
            <button
              key={it.label}
              role="tab"
              aria-selected={on}
              className={`lp-slider-tab${on ? ' on' : ''}${shown ? ' shown' : ''}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onChange(i)}
            >
              <span className="lp-slider-label">{it.label}</span>
              <svg className="lp-oval" viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M60 4 C92 4 118 11 118 20 C118 30 91 37 59 37 C27 37 2 30 2 20 C2 10 29 3 64 4" />
                <path pathLength={1} d="M56 2 C90 1 117 9 116 19 C115 31 88 39 57 38 C24 37 1 28 3 18 C5 8 31 2 61 2" />
              </svg>
            </button>
          )
        })}
      </div>
      <button className="lp-round lp-slider-btn" aria-label="Next" onClick={() => go(1)}><ArrowRight size={16} /></button>
    </div>
  )
}
