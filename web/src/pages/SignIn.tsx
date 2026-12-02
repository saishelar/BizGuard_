import { CircleAlert, CircleCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { EntryLayout } from '../components/EntryLayout'
import { PasswordInput } from '../components/PasswordInput'
import { useTitle } from '../components/hooks'

/** Only same-site paths are accepted as the post-sign-in destination (no open redirects). */
function safeNext(path: string | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : '/app'
}

export function SignIn() {
  useTitle('Sign in')
  const { session, me, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = safeNext((location.state as { from?: string } | null)?.from)
  const justRegistered = new URLSearchParams(location.search).has('registered')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (session && me) return <Navigate to={next} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1>Welcome back</h1>
        <p className="intro">Sign in to see your readiness and open tasks.</p>
        {justRegistered && (
          <p className="notice" role="status"><CircleCheck size={16} /> Your business is registered. Sign in to continue.</p>
        )}
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="switch">New to BizGuard? <Link to="/register">Register your business</Link></p>
      </form>
    </EntryLayout>
  )
}
