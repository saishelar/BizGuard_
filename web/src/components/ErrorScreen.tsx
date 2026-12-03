import { ArrowLeft, ArrowRight, BookOpen, LayoutDashboard, LifeBuoy, LogIn, RotateCw, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useTitle } from './hooks'
import { ParticleCode } from './ParticleCode'

type Tone = 'mint' | 'review' | 'risk' | 'info'
type Action = { label: string; to: string } | { label: string; do: 'retry' | 'back' }

export interface ErrorConfig {
  code: '404' | '403' | '500' | '503'
  name: string
  tone: Tone
  /** Glyph the dots swirl into between showings of the code. */
  alt: string
  title: string
  accent: string
  message: string
  primary: Action
  secondary?: Action
  /** 503 only: seconds before the page tries again on its own. */
  autoRetry?: number
}

/**
 * The four full-page errors, in the landing look (mint + purple). Everything else
 * (validation, sign-in, permission on an action, network, save, session) is a toast; see lib/feedback.ts.
 */
export const ERRORS = {
  '404': {
    code: '404', name: 'Page not found', tone: 'mint', alt: '?',
    title: 'This page is', accent: 'off the map.',
    message: 'The link may be wrong, or the page has moved. Nothing about your business data has changed.',
    primary: { label: 'Go to overview', to: '/app' }, secondary: { label: 'Go back', do: 'back' },
  },
  '403': {
    code: '403', name: 'Access denied', tone: 'review', alt: '!',
    title: 'This area is locked', accent: 'for your role.',
    message: 'Your account does not have access to this page. Your business owner decides who can open it.',
    primary: { label: 'Go to overview', to: '/app' }, secondary: { label: 'Go back', do: 'back' },
  },
  '500': {
    code: '500', name: 'Server error', tone: 'risk', alt: '!',
    title: 'Something broke', accent: 'on our side.',
    message: 'An unexpected error stopped this page. Your saved data is safe. Try again, and if it keeps happening, send us the reference below.',
    primary: { label: 'Try again', do: 'retry' }, secondary: { label: 'Go to overview', to: '/app' },
  },
  '503': {
    code: '503', name: 'Service unavailable', tone: 'info', alt: '…',
    title: 'BizGuard is taking', accent: 'a short break.',
    message: 'Our server or database cannot be reached right now. This usually clears in a few minutes, and this page will try again by itself.',
    primary: { label: 'Try again', do: 'retry' }, secondary: { label: 'Home', to: '/' },
    autoRetry: 30,
  },
} satisfies Record<string, ErrorConfig>

/** Which full page, if any, a failed page load should show. Other failures use <ErrorCard> or a toast. */
export function fullPageError(err: unknown): ErrorConfig | null {
  if (!(err instanceof ApiError)) return null
  if (err.status === 403) return ERRORS['403']
  if (err.status === 503 || err.status === 502 || err.status === 504) return ERRORS['503']
  if (err.status >= 500) return ERRORS['500']
  return null
}

interface QuickLink { label: string; sub: string; to: string; icon: LucideIcon }

export function ErrorScreen({ config, onRetry, signedIn = true }: {
  config: ErrorConfig
  /** Called by "Try again". Defaults to reloading the page. */
  onRetry?: () => void
  /** Outside the app, overview links point to the public home page instead. */
  signedIn?: boolean
}) {
  useTitle(`${config.code} · ${config.name}`)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [left, setLeft] = useState(config.autoRetry ?? 0)
  // A short reference for support on 500s, so a report can be matched to the server log by time.
  const ref = useMemo(() => Date.now().toString(36).toUpperCase().slice(-6), [])

  const retry = onRetry ?? (() => window.location.reload())
  const fixTo = (to: string) => (!signedIn && to === '/app' ? '/' : to)

  useEffect(() => titleRef.current?.focus(), [])

  useEffect(() => {
    if (!config.autoRetry) return
    if (left <= 0) { retry(); setLeft(config.autoRetry); return }
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [left, config.autoRetry]) // eslint-disable-line react-hooks/exhaustive-deps

  const links: QuickLink[] = [
    signedIn
      ? { label: 'Overview', sub: 'Your readiness at a glance', to: '/app', icon: LayoutDashboard }
      : { label: 'Sign in', sub: 'Pick up where you left off', to: '/sign-in', icon: LogIn },
    { label: 'DPDP law', sub: 'India’s data protection law, explained', to: '/dpdp', icon: BookOpen },
    { label: 'Home', sub: 'What BizGuard does', to: '/', icon: LifeBuoy },
  ]

  const Btn = ({ a, primary }: { a: Action; primary?: boolean }) => {
    const cls = `btn ${primary ? 'btn-primary' : 'btn-secondary'}`
    if ('to' in a) return <Link className={cls} to={fixTo(a.to)}>{a.label} <ArrowRight size={16} aria-hidden="true" /></Link>
    const icon = a.do === 'retry' ? <RotateCw size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />
    return <button type="button" className={cls} onClick={() => (a.do === 'back' ? navigate(-1) : retry())}>{a.do === 'back' && icon}{a.label}{a.do === 'retry' && icon}</button>
  }

  return (
    <section className={`lt err err-${config.tone}`} aria-labelledby="err-title">
      <div className="err-card">
        <div className="err-stage">
          <span className="err-chip"><i aria-hidden="true" /> Error {config.code}</span>
          <ParticleCode text={config.code} alt={config.alt} color="--dots" className="err-canvas" />
          <span className="err-tip" aria-hidden="true">Move your pointer through the dots · click to shuffle</span>
        </div>

        <div className="err-copy">
          <p className="err-eyebrow"><span aria-hidden="true" />{config.name}</p>
          <h1 id="err-title" ref={titleRef} tabIndex={-1}>{config.title} <em>{config.accent}</em></h1>
          <p className="err-msg" role="alert">{config.message}</p>

          {config.autoRetry && <p className="err-pill" aria-live="polite"><RotateCw size={14} aria-hidden="true" /> Trying again in {left}s</p>}
          {config.code === '500' && <p className="err-ref">Reference <code>{ref}</code> · {pathname}</p>}

          <div className="err-actions">
            <Btn a={config.primary} primary />
            {config.secondary && <Btn a={config.secondary} />}
          </div>

          <nav className="err-links" aria-label="Helpful places">
            <p>Or head to</p>
            {links.map(({ label, sub, to, icon: Icon }) => (
              <Link key={label} to={to} className="err-link">
                <span className="err-link-icon" aria-hidden="true"><Icon size={18} /></span>
                <span><strong>{label}</strong><small>{sub}</small></span>
                <ArrowRight size={16} aria-hidden="true" className="err-link-arrow" />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  )
}
