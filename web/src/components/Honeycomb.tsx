import { useId } from 'react'

/** Points of a pointy-top hexagon centred on (cx, cy). */
function hex(cx: number, cy: number, r: number): string {
  return [-90, -30, 30, 90, 150, 210]
    .map((deg) => {
      const a = (deg * Math.PI) / 180
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`
    })
    .join(' ')
}

const R = 40
const W = Math.sqrt(3) * R // pattern tile width
const H = 3 * R // pattern tile height
const CENTRES: [number, number][] = [
  [W / 2, R],
  [0, R * 2.5],
  [W, R * 2.5],
  [0, -R / 2],
  [W, -R / 2],
]

/**
 * The hero's honeycomb field: a mint light drifts under a tilted lattice of dark cell walls,
 * so the cells read as lit plates. Pure CSS/SVG; the drift is off under reduced motion.
 */
export function Honeycomb({ chips = true }: { chips?: boolean }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="honeycomb" aria-hidden="true">
      <div className="plane">
        <div className="light" />
        <svg className="cells">
          <defs>
            <pattern id={`hc-${id}`} width={W} height={H} patternUnits="userSpaceOnUse">
              {CENTRES.map(([x, y]) => (
                <g key={`${x}-${y}`}>
                  <polygon points={hex(x, y, R)} fill="none" stroke="#d8ffe5" strokeWidth="7" />
                  <polygon points={hex(x, y, R - 4.5)} fill="rgba(255,255,255,0.35)" stroke="rgba(220,255,240,0.45)" strokeWidth="0.8" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#hc-${id})`} />
        </svg>
      </div>
      <div className="fade" />
      {chips && (
        <>
          <span className="float-chip" style={{ left: '12%', top: '58%', animationDelay: '0s', ['--c' as string]: '#F2C94C' }}><i />Profile</span>
          <span className="float-chip" style={{ right: '13%', top: '50%', animationDelay: '1.2s', ['--c' as string]: '#7CB8FF' }}><i />Rules</span>
          <span className="float-chip" style={{ left: '24%', top: '80%', animationDelay: '2.4s', ['--c' as string]: '#FF9CC2' }}><i />Evidence</span>
          <span className="float-chip" style={{ right: '22%', top: '76%', animationDelay: '3.6s' }}><i />Readiness</span>
        </>
      )}
    </div>
  )
}

/** Flat, faint hex outline pattern for light sections and empty states. */
export function HexPattern({ color = 'rgba(72,18,100,0.10)' }: { color?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="hexbg" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id={`hp-${id}`} width={W * 0.7} height={H * 0.7} patternUnits="userSpaceOnUse" patternTransform="scale(0.7)">
          {CENTRES.map(([x, y]) => (
            <polygon key={`${x}-${y}`} points={hex(x, y, R - 2)} fill="none" stroke={color} strokeWidth="1.2" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#hp-${id})`} />
    </svg>
  )
}
