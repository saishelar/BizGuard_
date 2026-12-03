import { CircleAlert, CircleCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { EmailNotConfirmedError, useAuth } from '../auth/context'
import { EmailCodeStep } from '../components/EmailCodeStep'
import { Divider, SecurityNote, SocialButtons } from '../components/AuthBits'
import { EntryLayout } from '../components/EntryLayout'
import { PasswordInput } from '../components/PasswordInput'
import { useTitle } from '../components/hooks'

/** Only same-site paths are accepted as the post-sign-in destination (no open redirects). */
function safeNext(path: string | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : '/app'
}

export function SignIn() {
  useTitle('Sign in')
  const { session, me, pendingSignup, needsMfa, signIn, signInWithGoogle, refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = safeNext((location.state as { from?: string } | null)?.from)
  const params = new URLSearchParams(location.search)

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null)

  if (session && needsMfa) return <Navigate to="/verify-2fa" replace state={{ from: next }} />
  if (session && pendingSignup) return <Navigate to="/complete-signup" replace />
  if (session && me) return <Navigate to={next} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!identifier.trim() || !password) {
      setError('Enter your email or username and your password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signIn(identifier, password)
      navigate(next, { replace: true })
    } catch (err) {
      if (err instanceof EmailNotConfirmedError) setConfirmEmail(err.email)
      else setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function onGoogle() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    }
  }

  if (confirmEmail) {
    return (
      <EntryLayout>
        <EmailCodeStep
          email={confirmEmail}
          onVerified={async () => { await refresh(); navigate(next, { replace: true }) }}
          onBack={() => setConfirmEmail(null)}
        />
      </EntryLayout>
    )
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1>Welcome back</h1>
        <p className="intro">Sign in to see your readiness and open tasks.</p>
        {params.has('reset') && <p className="notice" role="status"><CircleCheck size={16} /> Your password has been changed. Sign in with the new one.</p>}
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}

        <SocialButtons onGoogle={onGoogle} busy={busy} />
        <Divider>or sign in with email or username</Divider>

        <div className="field">
          <label htmlFor="identifier">Email or username</label>
          <input id="identifier" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
            maxLength={254} required value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        </div>
        <div className="field">
          <div className="field-row">
            <label htmlFor="password">Password</label>
            <Link to="/forgot-password" className="small-link">Forgot password?</Link>
          </div>
          <PasswordInput id="password" autoComplete="current-password" maxLength={72} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="switch">New to BizGuard? <Link to="/register">Create an account</Link></p>
        <SecurityNote />
      </form>
    </EntryLayout>
  )
}
