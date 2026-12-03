import { BellRing, FileCheck2, Lock, LockOpen, ShieldCheck, Store } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Leaves } from './LightBits'

export type SceneMode = 'idle' | 'identifier' | 'password' | 'busy' | 'error'
export type ObjectId = 'shop' | 'docs' | 'lock' | 'chart' | 'mail' | 'shield'

const ROWS: { name: string; status: string; tone: 'ok' | 'mid' | 'review'; w: number }[] = [
  { name: 'Udyam & GST basics', status: 'Ready', tone: 'ok', w: 92 },
  { name: 'CERT-In logging', status: 'In progress', tone: 'mid', w: 58 },
  { name: 'DPDP consent', status: 'Needs review', tone: 'review', w: 34 },
]

/**
 * Sign-in panel art: paper cards on the botanical frame (no 3D). Cards drift with the pointer at
 * different depths, react to the form (envelope for email, padlock for password, spinning gauge
 * while busy, a shake on error) and report hover so the caption can explain each one.
 */
export function AuthArt({ mode, onHover }: { mode: SceneMode; onHover: (id: ObjectId | null) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const [score, setScore] = useState(0)

  // Count the gauge up once on arrival.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setScore(72); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0 - 500) / 1600)
      setScore(Math.round(72 * (k <= 0 ? 0 : 1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Pointer parallax: --px/--py in -1..1, eased by CSS transitions.
  useEffect(() => {
    const el = root.current
    const panel = el?.closest('.entry-art') as HTMLElement | null
    if (!el || !panel) return
    const move = (e: PointerEvent) => {
      const r = panel.getBoundingClientRect()
      el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
      el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
    }
    const leave = () => { el.style.setProperty('--px', '0'); el.style.setProperty('--py', '0') }
    panel.addEventListener('pointermove', move)
    panel.addEventListener('pointerleave', leave)
    return () => { panel.removeEventListener('pointermove', move); panel.removeEventListener('pointerleave', leave) }
  }, [])

  const item = (id: ObjectId, depth: number, cls: string, children: ReactNode, focus?: boolean) => (
    <div
      className={`aa-item ${cls}${focus ? ' focus' : ''}`}
      style={{ '--d': depth } as CSSProperties}
      onPointerEnter={() => onHover(id)}
      onPointerLeave={() => onHover(null)}
    >
      <div className="aa-float">{children}</div>
    </div>
  )

  const C = 2 * Math.PI * 42
  return (
    <div className={`aa aa-${mode}`} ref={root} aria-hidden="true">
      <Leaves className="aa-leaves" />
      <span className="aa-blob b1" />
      <span className="aa-blob b2" />

      {item('docs', 10, 'aa-doc', (
        <div className="aa-paper">
          <p className="aa-kicker">Evidence · 03</p>
          <strong>GST registration</strong>
          {[86, 70, 92, 54].map((w, i) => <i key={i} className="aa-line" style={{ width: `${w}%` }} />)}
          <span className="aa-stamp"><FileCheck2 size={14} /> Linked</span>
        </div>
      ))}

      {item('chart', 18, 'aa-report', (
        <div className="aa-paper">
          <div className="aa-report-head">
            <p className="aa-kicker">BG / Readiness</p>
            <span className="aa-pill">Draft</span>
          </div>
          <div className="aa-gauge">
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" className="track" />
              <circle cx="50" cy="50" r="42" className="fill" strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} />
            </svg>
            <div><strong>{score}%</strong><span>ready</span></div>
          </div>
          <ul className="aa-rows">
            {ROWS.map((r, i) => (
              <li key={r.name}>
                <span>{r.name}</span>
                <em className={`t-${r.tone}`}>{r.status}</em>
                <i><b style={{ width: `${r.w}%`, transitionDelay: `${0.8 + i * 0.2}s` }} /></i>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {item('mail', 30, 'aa-chip aa-mail', (<><BellRing size={16} /><span><strong>Udyam renewal</strong>in 14 days</span></>), mode === 'identifier')}
      {item('lock', 26, 'aa-chip aa-lock', (<>{mode === 'password' || mode === 'busy' ? <Lock size={16} /> : <LockOpen size={16} />}<span><strong>Sealed</strong>to your business only</span></>), mode === 'password')}
      {item('shop', 22, 'aa-chip aa-shop', (<><Store size={16} /><span><strong>Textiles · Pune</strong>Small enterprise</span></>))}
      {item('shield', 34, 'aa-chip aa-shield', (<><ShieldCheck size={16} /><span>DPDP · CERT-In · ISO 27001</span></>))}
    </div>
  )
}
