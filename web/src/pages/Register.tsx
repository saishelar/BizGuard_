import { CircleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ConsentChecks, Divider, FieldError, PasswordMeter, SecurityNote, SocialButtons } from '../components/AuthBits'
import { EmailCodeStep } from '../components/EmailCodeStep'
import { EntryLayout } from '../components/EntryLayout'
import { InviteBanner, InviteOnlyNotice } from '../components/InviteBits'
import { PasswordInput } from '../components/PasswordInput'
import { useTitle } from '../components/hooks'
import { api, ApiError, USERNAME_PATTERN } from '../lib/api'
import { clearPendingInvite, pendingInvite, signupRoleFor } from '../lib/invite'
import { supabase } from '../lib/supabase'

type Role = 'owner' | 'employee' | 'consultant'
const ROLES: { v: Role; label: string; hint: string }[] = [
  { v: 'owner', label: 'Business owner', hint: 'I run the business' },
  { v: 'employee', label: 'Employee', hint: 'I work for the business' },
  { v: 'consultant', label: 'CA / consultant', hint: 'I advise businesses' },
]

/** Step 1 of 5: the account. Business details come next, in the onboarding wizard. */
export function Register() {
  useTitle('Create account')
  const navigate = useNavigate()
  const { signInWithGoogle, refresh } = useAuth()
  const [v, setV] = useState({ fullName: '', username: '', email: '', password: '', signupRole: 'owner' as Role })
  const [consent, setConsent] = useState({ acceptTerms: false, acceptPrivacy: false, marketingOptIn: false })
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null)
  // Arrived from an invite link (/join): the business and role come from the invite.
  const [invite] = useState(pendingInvite)
  const blocked = !invite && v.signupRole !== 'owner'
  const home = invite ? '/app' : '/app/onboarding'

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })

  function validate(): boolean {
    const er: Record<string, string> = {}
    if (v.fullName.trim().length < 2) er.fullName = 'Enter your full name'
    if (!USERNAME_PATTERN.test(v.username.trim().toLowerCase())) er.username = 'Use 3-20 lowercase letters, numbers, dots or underscores'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) er.email = 'Enter a valid email'
    if (v.password.length < 10 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) er.password = 'Use at least 10 characters, with a letter and a number'
    if (!consent.acceptTerms) er.acceptTerms = 'You need to accept the Terms of Use'
    if (!consent.acceptPrivacy) er.acceptPrivacy = 'You need to accept the Privacy Notice'
    setErrors(er)
    return Object.keys(er).length === 0
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (blocked || !validate()) return
    setBusy(true)
    const body = {
      ...v, fullName: v.fullName.trim(), username: v.username.trim().toLowerCase(), email: v.email.trim().toLowerCase(), ...consent,
      ...(invite ? { signupRole: signupRoleFor(invite.preview.role), inviteToken: invite.token } : {}),
    }
    try {
      const result = await api<{ needsVerification: boolean }>('/auth/register', { method: 'POST', body: JSON.stringify(body) })
      clearPendingInvite()
      if (result.needsVerification) {
        // Email confirmation is on: the 6-digit code step comes before the wizard.
        setVerifyEmail(body.email)
        return
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: body.email, password: v.password })
      if (signInError) {
        navigate('/sign-in', { replace: true })
        return
      }
      await refresh()
      navigate(home, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) {
        setErrors(Object.fromEntries(err.fields.map((f) => [f.field || 'form', f.message])))
      } else {
        setError(err instanceof Error ? err.message : 'We could not create your account. Try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function onGoogle() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-up failed.')
    }
  }

  const input = (k: 'fullName' | 'username' | 'email', label: string, type: string, auto: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="field">
      <label htmlFor={k}>{label}</label>
      <input id={k} type={type} autoComplete={auto} required value={v[k]} onChange={set(k)}
        aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `${k}-error` : undefined} {...extra} />
      <FieldError id={`${k}-error`} msg={errors[k]} />
    </div>
  )

  if (verifyEmail) {
    return (
      <EntryLayout>
        <EmailCodeStep
          email={verifyEmail}
          onVerified={async () => { await refresh(); navigate(home, { replace: true }) }}
        />
      </EntryLayout>
    )
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        {invite ? (
          <>
            <p className="step-label">Team invite · Your account</p>
            <h1>Join {invite.preview.orgName}</h1>
            <p className="intro">Use the email address the invite was sent to.</p>
            <InviteBanner invite={invite} />
          </>
        ) : (
          <>
            <p className="step-label">Step 1 of 5 · Your account</p>
            <h1>Create your account</h1>
            <p className="intro">Takes about a minute. Business details come next.</p>
          </>
        )}
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}

        {!invite && <><SocialButtons onGoogle={onGoogle} busy={busy} />
        <Divider>or sign up with email</Divider></>}

        {input('fullName', 'Full name', 'text', 'name', { maxLength: 120 })}
        {input('username', 'Username', 'text', 'username', { maxLength: 20, autoCapitalize: 'none', spellCheck: false })}
        {input('email', 'Email', 'email', 'email', { maxLength: 254, autoCapitalize: 'none' })}
        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" autoComplete="new-password" maxLength={72} required value={v.password}
            onChange={set('password')} aria-invalid={Boolean(errors.password)} aria-describedby="password-meter" />
          <div id="password-meter"><PasswordMeter value={v.password} /></div>
          <FieldError id="password-error" msg={errors.password} />
        </div>

        {!invite && <fieldset className="field role-pick">
          <legend>I am a</legend>
          <div className="role-options">
            {ROLES.map((r) => (
              <label key={r.v} className={`role-option${v.signupRole === r.v ? ' on' : ''}`}>
                <input type="radio" name="signupRole" value={r.v} checked={v.signupRole === r.v} onChange={() => setV({ ...v, signupRole: r.v })} />
                <strong>{r.label}</strong>
                <span>{r.hint}</span>
              </label>
            ))}
          </div>
          <FieldError id="signupRole-error" msg={errors.signupRole} />
        </fieldset>}
        {blocked && <InviteOnlyNotice consultant={v.signupRole === 'consultant'} />}

        <ConsentChecks terms={consent.acceptTerms} privacy={consent.acceptPrivacy} marketing={consent.marketingOptIn}
          onChange={(k, val) => setConsent({ ...consent, [k]: val })} errors={errors} />

        <button className="btn btn-primary" type="submit" disabled={busy || blocked}>
          {busy ? 'Creating account…' : blocked ? 'Invite needed to continue' : invite ? `Join ${invite.preview.orgName}` : 'Create account'}
        </button>
        <p className="switch">Already have an account? <Link to="/sign-in">Sign in</Link></p>
        <SecurityNote />
      </form>
    </EntryLayout>
  )
}
