import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { HexPattern } from './Honeycomb'
import { useTitle } from './hooks'

type Tone = 'info' | 'review' | 'risk'

export interface ErrorConfig {
  code: string
  tone: Tone
  title: string
  message: string
  primary: { label: string; to: string }
  secondary?: { label: string; to: string }
}

/** Design guide section 11. Extend with the remaining codes (400, 409, 413, 415, 429, 5xx, offline) as needed. */
export const ERRORS = {
  '403': {
    code: '403', tone: 'review',
    title: 'This area is locked for your role',
    message: 'Your account does not have access to this page. Ask your business owner if you need it.',
    primary: { label: 'Back to overview', to: '/app' },
  },
  '404': {
    code: '404', tone: 'info',
    title: "We couldn't find that page",
    message: 'The link may be wrong, or the page may have moved.',
    primary: { label: 'Go to overview', to: '/app' },
    secondary: { label: 'Home', to: '/' },
  },
} satisfies Record<string, ErrorConfig>

export function ErrorScreen({ config }: { config: ErrorConfig }) {
  useTitle(config.title)
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [])

  return (
    <section className="error-screen" style={{ ['--tone' as string]: `var(--${config.tone})` }}>
      <HexPattern color="rgba(166,243,214,0.08)" />
      <div className="container">
        <div className="error-code" aria-hidden="true">{config.code}</div>
        <div role="alert">
          <h1 ref={titleRef} tabIndex={-1}>{config.title}</h1>
          <p>{config.message}</p>
          <div className="error-actions">
            <Link className="btn btn-primary" to={config.primary.to}>{config.primary.label}</Link>
            {config.secondary && <Link className="btn btn-secondary" to={config.secondary.to}>{config.secondary.label}</Link>}
          </div>
        </div>
      </div>
    </section>
  )
}
