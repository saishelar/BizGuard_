import { MousePointerClick, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabaseConfigured } from '../lib/supabase'
import { AuthArt, type ObjectId, type SceneMode } from './AuthArt'
import { LightLogo } from './LightBits'

/** One line about each object, shown under the scene when it is hovered. */
const CAPTIONS: Record<ObjectId | SceneMode, string> = {
  shop: 'Your business profile: a few answers decide what may apply.',
  docs: 'Your proof: upload a document once and link it to the requirements it covers.',
  lock: 'Locked down: each business can see only its own data.',
  chart: 'Your readiness score, from a published formula you can explain. Not a certificate.',
  mail: 'Reminders before registrations and documents expire.',
  shield: 'BizGuard checks DPDP, CERT-In, ISO 27001 and the MSME basics.',
  idle: 'Hover the cards to see what BizGuard keeps track of.',
  identifier: 'Your email stays private: username sign-in never reveals it.',
  password: 'Passwords are stored only as secure hashes, never as text.',
  busy: 'Checking your details…',
  error: "That didn't match. Check your details and try again.",
}

/** Sign-in, sign-up and password pages, in the landing page's light theme with interactive paper-card art. */
export function EntryLayout({ children }: { children: ReactNode }) {
  const formRef = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<SceneMode>('idle')
  const [hovered, setHovered] = useState<ObjectId | null>(null)
  const errorTimer = useRef<number | undefined>(undefined)

  // Field focus decides the mode: envelope opens for email/username, padlock locks for password.
  const onFocus = useCallback((e: FocusEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement
    if (!(el instanceof HTMLInputElement)) return
    if (el.type === 'password' || el.id.toLowerCase().includes('password') || el.id === 'pw' || el.id === 'pw2') setMode('password')
    else if (['identifier', 'email', 'username'].includes(el.id)) setMode('identifier')
    else setMode('idle')
  }, [])
  const onBlur = useCallback(() => setMode((m) => (m === 'busy' || m === 'error' ? m : 'idle')), [])
  const onSubmit = useCallback(() => setMode('busy'), [])

  // An error message appearing in the form shakes the shield; busy ends when the button re-enables.
  useEffect(() => {
    const root = formRef.current
    if (!root) return
    let lastCount = 0
    const obs = new MutationObserver(() => {
      const count = root.querySelectorAll('[role="alert"], .field-error').length
      const grew = count > lastCount
      lastCount = count
      if (grew) {
        setMode('error')
        window.clearTimeout(errorTimer.current)
        errorTimer.current = window.setTimeout(() => setMode('idle'), 1600)
        return
      }
      const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]')
      if (submit && !submit.disabled) setMode((m) => (m === 'busy' ? 'idle' : m))
    })
    obs.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] })
    return () => {
      obs.disconnect()
      window.clearTimeout(errorTimer.current)
    }
  }, [])

  const caption = CAPTIONS[hovered ?? mode]

  return (
    <div className="entry lt">
      <section className="entry-art">
        <div className="entry-art-text">
          <LightLogo />
          <h2>Compliance without the guesswork!</h2>
        </div>
        <div className="entry-scene">
          <AuthArt mode={mode} onHover={setHovered} />
        </div>
        <p className="entry-caption" aria-live="polite">
          <MousePointerClick size={15} aria-hidden="true" /> {caption}
        </p>
      </section>
      <section className="entry-form" onFocusCapture={onFocus} onBlurCapture={onBlur} onSubmitCapture={onSubmit}>
        <div className="inner" ref={formRef}>
          {!supabaseConfigured && (
            <p className="notice warn" role="status">
              <TriangleAlert size={16} />
              <span>Supabase is not configured yet. Copy <code>web/.env.example</code> to <code>web/.env.local</code> and add your project URL and anon key.</span>
            </p>
          )}
          {children}
          <p className="entry-legal"><Link to="/terms">Terms of Use</Link> · <Link to="/privacy">Privacy Notice</Link></p>
        </div>
      </section>
    </div>
  )
}
