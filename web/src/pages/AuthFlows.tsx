import { Briefcase, CircleAlert, CircleCheck, MailCheck, Store, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ConsentChecks, FieldError, PasswordMeter } from '../components/AuthBits'
import { EntryLayout } from '../components/EntryLayout'
import { InviteBanner, InviteOnlyNotice } from '../components/InviteBits'
import { Dropdown } from '../components/form/Dropdown'
import { PasswordInput } from '../components/PasswordInput'
import { useTitle } from '../components/hooks'
import { api, ApiError, USERNAME_PATTERN } from '../lib/api'
import { clearPendingInvite, pendingInvite, signupRoleFor } from '../lib/invite'
import { supabase } from '../lib/supabase'
import { LoadingScreen } from '../components/LoadingScreen'

/** Google (and later Apple) send people back here; we then route them to the right place. */
export function AuthCallback() {
  useTitle('Signing you in')
  const { session, me, pendingSignup, loading, error } = useAuth()
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 8000)
    return () => clearTimeout(t)
  }, [])
  if (pendingSignup) return <Navigate to="/complete-signup" replace />
  if (session && me) return <Navigate to="/app" replace />
  if (!loading && (waited || error)) {
    return (
      <EntryLayout>
        <h1>Sign-in didn't finish</h1>
        <p className="intro">{error ?? 'The sign-in link may have expired. Please try again.'}</p>
        <Link className="btn btn-primary" to="/sign-in">Back to sign in</Link>
      </EntryLayout>
    )
  }
  return <LoadingScreen label="Signing you in" sub="Checking your sign-in link." />
}

/** After Google sign-in: pick a username (optional), say who you are, accept the terms. */
export function CompleteSignup() {
  useTitle('Finish your account')
  const navigate = useNavigate()
  const { session, me, pendingSignup, loading, refresh, signOut } = useAuth()
  const [v, setV] = useState({ fullName: '', username: '', signupRole: 'owner' as 'owner' | 'employee' | 'consultant' })
  const [consent, setConsent] = useState({ acceptTerms: false, acceptPrivacy: false, marketingOptIn: false })
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Came through an invite link and then "Continue with Google": the token waited in this tab.
  const [invite] = useState(pendingInvite)
  const blocked = !invite && v.signupRole !== 'owner'

  useEffect(() => {
    if (pendingSignup?.name && !v.fullName) setV((s) => ({ ...s, fullName: pendingSignup.name ?? '' }))
  }, [pendingSignup, v.fullName])

  if (loading) return <LoadingScreen label="Just a moment" sub="" />
  if (!session) return <Navigate to="/sign-in" replace />
  if (me) return <Navigate to="/app" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (v.fullName.trim().length < 2) er.fullName = 'Enter your full name'
    const uname = v.username.trim().toLowerCase()
    if (uname && !USERNAME_PATTERN.test(uname)) er.username = 'Use 3-20 lowercase letters, numbers, dots or underscores'
    if (!consent.acceptTerms) er.acceptTerms = 'You need to accept the Terms of Use'
    if (!consent.acceptPrivacy) er.acceptPrivacy = 'You need to accept the Privacy Notice'
    setErrors(er)
    if (Object.keys(er).length || blocked) return
    setBusy(true)
    setError(null)
    try {
      await api('/auth/complete-signup', {
        method: 'POST',
        body: JSON.stringify({
          fullName: v.fullName.trim(), ...(uname ? { username: uname } : {}), ...consent,
          ...(invite ? { signupRole: signupRoleFor(invite.preview.role), inviteToken: invite.token } : { signupRole: v.signupRole }),
        }),
      })
      clearPendingInvite()
      await refresh()
      navigate(invite ? '/app' : '/app/onboarding', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
      else setError(err instanceof Error ? err.message : 'Could not finish your account.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <p className="step-label">{invite ? 'Team invite' : 'Step 1 of 5'} · Your account</p>
        <h1>{invite ? `Join ${invite.preview.orgName}` : 'Finish your account'}</h1>
        <p className="intro">Signed in as {pendingSignup?.email ?? 'your Google account'}. A few details and you're in.</p>
        {invite && <InviteBanner invite={invite} />}
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
        <div className="field">
          <label htmlFor="fullName">Full name</label>
          <input id="fullName" maxLength={120} autoComplete="name" value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} aria-invalid={Boolean(errors.fullName)} />
          <FieldError id="fullName-error" msg={errors.fullName} />
        </div>
        <div className="field">
          <label htmlFor="username">Username <span className="muted">(optional, we'll make one if you skip)</span></label>
          <input id="username" maxLength={20} autoCapitalize="none" spellCheck={false} value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} aria-invalid={Boolean(errors.username)} />
          <FieldError id="username-error" msg={errors.username} />
        </div>
        {!invite && <Dropdown id="signupRole" label="I am a" error={errors.signupRole} value={v.signupRole} onChange={(r) => setV({ ...v, signupRole: r as typeof v.signupRole })}
          options={[
            { value: 'owner', label: 'Business owner', hint: 'I run the business', icon: <Store size={18} /> },
            { value: 'employee', label: 'Employee', hint: 'I work for the business', icon: <UserRound size={18} /> },
            { value: 'consultant', label: 'CA / consultant', hint: 'I advise businesses', icon: <Briefcase size={18} /> },
          ]} />}
        {blocked && <InviteOnlyNotice consultant={v.signupRole === 'consultant'} />}
        <ConsentChecks terms={consent.acceptTerms} privacy={consent.acceptPrivacy} marketing={consent.marketingOptIn}
          onChange={(k, val) => setConsent({ ...consent, [k]: val })} errors={errors} />
        <button className="btn btn-primary" type="submit" disabled={busy || blocked}>{busy ? 'Saving…' : blocked ? 'Invite needed to continue' : 'Continue'}</button>
        <p className="switch"><button type="button" className="link-btn" onClick={() => void signOut()}>Use a different account</button></p>
      </form>
    </EntryLayout>
  )
}

export function ForgotPassword() {
  useTitle('Reset password')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Enter the email you signed up with.')
      return
    }
    setBusy(true)
    setError(null)
    // Same message whether or not the email has an account (no account discovery).
    await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` }).catch(() => null)
    setSent(true)
    setBusy(false)
  }

  return (
    <EntryLayout>
      {sent ? (
        <div>
          <h1>Check your email</h1>
          <p className="notice" role="status"><MailCheck size={16} /> If an account uses that email, we've sent a link to reset the password. It expires soon, so use it shortly.</p>
          <Link className="btn btn-secondary" to="/sign-in">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <h1>Reset your password</h1>
          <p className="intro">Enter your account email and we'll send you a reset link.</p>
          {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          <p className="switch"><Link to="/sign-in">Back to sign in</Link></p>
        </form>
      )}
    </EntryLayout>
  )
}

/** Reached from the emailed link; Supabase signs the person in for this one purpose. */
export function ResetPassword() {
  useTitle('Choose a new password')
  const navigate = useNavigate()
  const { session, loading } = useAuth()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Use at least 10 characters, with a letter and a number.')
    if (pw !== pw2) return setError('The two passwords do not match.')
    setBusy(true)
    setError(null)
    const { error: e2 } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (e2) return setError('We could not change the password. The link may have expired; request a new one.')
    await supabase.auth.signOut()
    navigate('/sign-in?reset', { replace: true })
  }

  if (!loading && !session) {
    return (
      <EntryLayout>
        <h1>Link expired</h1>
        <p className="intro">This reset link is no longer valid. Request a new one.</p>
        <Link className="btn btn-primary" to="/forgot-password">Request a new link</Link>
      </EntryLayout>
    )
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1>Choose a new password</h1>
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
        <div className="field">
          <label htmlFor="pw">New password</label>
          <PasswordInput id="pw" autoComplete="new-password" maxLength={72} value={pw} onChange={(e) => setPw(e.target.value)} />
          <PasswordMeter value={pw} />
        </div>
        <div className="field">
          <label htmlFor="pw2">Repeat new password</label>
          <PasswordInput id="pw2" autoComplete="new-password" maxLength={72} value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
        <p className="notice" style={{ marginTop: '1rem' }}><CircleCheck size={16} /> You'll be signed out everywhere and asked to sign in again.</p>
      </form>
    </EntryLayout>
  )
}
