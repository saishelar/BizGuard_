import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ErrorScreen, type ErrorConfig } from './ErrorScreen'
import { LightBar } from './LightBits'

/** A full-page error outside the app frame (wrong public URL, preview pages), in the landing look. */
export function PublicError({ config, onRetry }: { config: ErrorConfig; onRetry?: () => void }) {
  const { me } = useAuth()
  return (
    <div className="lt err-page">
      <LightBar>
        {me ? <Link to="/app">Overview</Link> : <><Link to="/sign-in">Sign in</Link><Link to="/register">Check readiness</Link></>}
      </LightBar>
      <main className="err-wrap"><ErrorScreen config={config} onRetry={onRetry} signedIn={!!me} /></main>
    </div>
  )
}
