import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useId, useRef } from 'react'

gsap.registerPlugin(ScrollTrigger)

// Blobs that paint the mint in from the top: x position (viewBox units) and start point (0-1).
const BLOBS: [number, number][] = [
  [470, 0.0], [820, 0.03], [130, 0.05], [600, 0.08], [340, 0.1], [950, 0.12], [20, 0.14], [720, 0.06], [230, 0.11],
]
const MAX_R = 340
const GROW = 0.7 // share of the scroll each blob takes to grow: slow, steady top-to-bottom fill
const LIFT = 9

const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

const FONT = "'DM Sans Variable', 'DM Sans', system-ui, sans-serif"

/** The wordmark: rounded box + "bizguard". `outline` draws only thin edges (the empty state). */
function Word({ outline = false }: { outline?: boolean }) {
  const text = (
    <text x="500" y="214" textAnchor="middle" textLength="800" lengthAdjust="spacingAndGlyphs"
      fontFamily={FONT} fontWeight="700" fontSize="206" letterSpacing="-6"
      fill={outline ? 'none' : undefined} stroke={outline ? undefined : 'none'} strokeWidth={outline ? 2.5 : undefined}>
      bizguard
    </text>
  )
  if (outline) {
    // Outer and inner edges of the 24-unit-wide box stroke.
    return (
      <>
        <rect x="10" y="10" width="980" height="280" rx="74" fill="none" strokeWidth="2.5" />
        <rect x="34" y="34" width="932" height="232" rx="50" fill="none" strokeWidth="2.5" />
        {text}
      </>
    )
  }
  return (
    <>
      <rect x="22" y="22" width="956" height="256" rx="62" fill="none" strokeWidth="24" />
      {text}
    </>
  )
}

/**
 * Footer logo: starts as an empty outline and rises into view, filling slowly with mint from
 * the top while the footer scrolls normally; at the bottom of the page the mint lifts up-left
 * over a dark copy so it reads as 3D. Scrolling up empties it.
 */
export function FooterLogo() {
  const id = useId().replace(/:/g, '')
  const root = useRef<SVGSVGElement>(null)
  const circles = useRef<(SVGCircleElement | null)[]>([])
  const mint = useRef<SVGGElement>(null)
  const shadow = useRef<SVGGElement>(null)
  const empty = useRef<SVGGElement>(null)

  useEffect(() => {
    const svg = root.current
    if (!svg) return
    // Rise: the empty outline glides up into place as it enters the screen.
    const rise = (r: number) => {
      svg.style.transform = `translate3d(0, ${(1 - r) * 30}%, 0)`
    }
    // Fill: blobs grow down from the top; at the end the mint lifts over its dark shadow.
    const paint = (p: number) => {
      circles.current.forEach((c, i) => {
        const t = clamp01((p - BLOBS[i]![1]) / GROW)
        c?.setAttribute('r', String(t * MAX_R))
      })
      const lift = easeInOut(clamp01((p - 0.86) / 0.14))
      mint.current?.setAttribute('transform', `translate(${-lift * LIFT} ${-lift * LIFT})`)
      shadow.current?.setAttribute('opacity', String(lift))
      empty.current?.setAttribute('opacity', String(1 - clamp01((p - 0.8) / 0.15)))
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      rise(1)
      paint(1)
      return
    }
    rise(0)
    paint(0)
    const wrap = svg.parentElement ?? svg
    const riseSt = ScrollTrigger.create({
      trigger: wrap, start: 'top bottom', end: 'center 55%', scrub: true,
      onUpdate: (s) => rise(s.progress), onRefresh: (s) => rise(s.progress),
    })
    // Fill: starts the moment the logo comes into view and finishes as it nears the top.
    // The footer scrolls normally; scrub smoothing makes the colour ease in slowly.
    const fillSt = ScrollTrigger.create({
      trigger: wrap, start: 'top bottom', end: 'top 8%', scrub: 1.6,
      onUpdate: (s) => paint(s.progress), onRefresh: (s) => paint(s.progress),
    })
    return () => {
      riseSt.kill()
      fillSt.kill()
    }
  }, [])

  return (
    <svg ref={root} className="lp-foot-svg" viewBox="-12 -12 1024 324" role="img" aria-label="bizguard">
      <defs>
        <mask id={`fm-${id}`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="1040" height="340">
          <rect x="-20" y="-20" width="1040" height="340" fill="black" />
          {BLOBS.map(([x], i) => (
            <circle key={x} ref={(el) => { circles.current[i] = el }} cx={x} cy={-25} r={0} fill="white" />
          ))}
        </mask>
      </defs>
      {/* Dark copy: appears only at the end, as the shadow under the lifted mint logo. */}
      <g ref={shadow} fill="#2B0A40" stroke="#2B0A40" opacity="0"><Word /></g>
      {/* Empty state: thin mint outline, no colour inside. */}
      <g ref={empty} stroke="#65FBA8" strokeOpacity="0.55"><Word outline /></g>
      {/* Mint colour, filled in by the growing blobs. */}
      <g mask={`url(#fm-${id})`}>
        <g ref={mint} fill="#65FBA8" stroke="#65FBA8"><Word /></g>
      </g>
    </svg>
  )
}
