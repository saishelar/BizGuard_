import { ShieldCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Leaves } from './LightBits'

const STEPS = ['Checking your session', 'Opening your business profile', 'Preparing your results']

/**
 * Full-page loading state in the landing look: a frosted card on soft mint with the botanical
 * frame from the DPDP pages, a thin purple progress ring around the shield mark, and a status line
 * that steps through what is happening. Calm by design; motion stops under reduced motion.
 */
export function LoadingScreen({ label = 'Preparing your workspace', sub, steps = STEPS, children, inline = false }: {
  label?: string
  /** Inside the app frame: same card and ring, no page logo or full-height backdrop. */
  inline?: boolean
  /** Fixed second line. Without it the card cycles through `steps`. */
  sub?: string
  steps?: string[]
  children?: ReactNode
}) {
  const [i, setI] = useState(0)
  const busy = !children
  useEffect(() => {
    if (!busy || sub !== undefined || steps.length < 2) return
    const id = window.setInterval(() => setI((n) => (n + 1) % steps.length), 1600)
    return () => window.clearInterval(id)
  }, [busy, sub, steps.length])

  return (
    <div className={`lt load-screen${inline ? ' inline' : ''}`} role="status" aria-live="polite" aria-busy={busy}>
      {!inline && <Leaves className="ed-leaves load-leaves" />}
      {!inline && <span className="lt-logo load-logo" aria-hidden="true">bizguard</span>}
      <div className="load-card">
        <div className={`load-ring${busy ? '' : ' still'}`} aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" className="load-ring-track" />
            <circle cx="32" cy="32" r="28" className="load-ring-arc" pathLength="100" />
          </svg>
          <span className="load-mark"><ShieldCheck size={22} strokeWidth={1.8} /></span>
        </div>
        {inline ? <p className="load-title">{label}</p> : <h1 className="load-title">{label}</h1>}
        {sub !== undefined
          ? (sub && <p className="load-sub">{sub}</p>)
          : <p className="load-sub load-step" key={i}>{steps[i]}</p>}
        {busy
          ? <span className="load-line" aria-hidden="true"><i /></span>
          : <div className="load-actions">{children}</div>}
      </div>
      {!inline && <p className="load-foot">Readiness assessment, not certification.</p>}
    </div>
  )
}
