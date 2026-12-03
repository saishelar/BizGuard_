import { CircleAlert, Copy, KeyRound, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { EntryLayout } from '../components/EntryLayout'
import { OtpInput } from '../components/OtpInput'
import { Stamp } from '../components/Stamp'
import { useTitle } from '../components/hooks'
import { api } from '../lib/api'
import { supabase } from '../lib/supabase'
import { confirmDialog } from '../lib/feedback'

function safeNext(path: string | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/verify-2fa') ? path : '/app'
}

/** Sign-in step 2 when 2FA is on: the 6-digit code from the authenticator app. */
export function VerifyTwoFactor() {
  useTitle('Two-step verification')
  const { session, needsMfa, me, loading, verifyMfa, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const next = safeNext((location.state as { from?: string } | null)?.from)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  if (!loading && !session) return <Navigate to="/sign-in" replace />
  if (!loading && session && !needsMfa && me && !done) return <Navigate to={next} replace />

  async function submit(c: string) {
    if (busy || c.length !== 6) return
    setBusy(true)
    setError(null)
    try {
      await verifyMfa(c)
      setDone(true)
      window.setTimeout(() => navigate(next, { replace: true }), 1100)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <EntryLayout>
      <div className="code-step">
        <p className="step-label">Two-step verification</p>
        <h1>Enter your code</h1>
        <p className="intro">Open your authenticator app (Google Authenticator or similar) and enter the 6-digit code for BizGuard.</p>
        {done ? (
          <div className="code-done"><Stamp text="Verified" /></div>
        ) : (
          <>
            {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
            <OtpInput value={code} onChange={setCode} onComplete={submit} disabled={busy} invalid={Boolean(error)} label="6-digit code from your authenticator app" />
            <button type="button" className="btn btn-primary" disabled={busy || code.length !== 6} onClick={() => void submit(code)}>
              {busy ? 'Checking…' : 'Verify and continue'}
            </button>
            <div className="code-actions">
              <button type="button" className="link-btn" onClick={() => void signOut()}>Sign in as someone else</button>
            </div>
            <p className="security-note">Lost your phone? Ask your BizGuard admin to reset two-step verification for your account.</p>
          </>
        )}
      </div>
    </EntryLayout>
  )
}

interface Enrollment { factorId: string; qr: string; secret: string }

/** App page: turn two-step verification on (QR code) or off. */
export function SecurityPage() {
  useTitle('Security')
  const { refresh } = useAuth()
  const [factorId, setFactorId] = useState<string | null>(null)
  const [aal, setAal] = useState<string | null>(null)
  const [enroll, setEnroll] = useState<Enrollment | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [justOn, setJustOn] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const [{ data: factors }, { data: level }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ])
    setFactorId(factors?.totp.find((f) => f.status === 'verified')?.id ?? null)
    setAal(level?.currentLevel ?? null)
  }, [])
  useEffect(() => { void load() }, [load])

  async function start() {
    setBusy(true)
    setError(null)
    try {
      // Remove any half-finished setup first, then create a new authenticator secret.
      const { data: existing } = await supabase.auth.mfa.listFactors()
      for (const f of existing?.all ?? []) if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id })
      const { data, error: e } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `BizGuard ${new Date().toISOString().slice(0, 10)}` })
      if (e || !data) throw new Error('Could not start setup. Please try again.')
      setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
      setCode('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start setup.')
    } finally {
      setBusy(false)
    }
  }

  async function confirm(c: string) {
    if (!enroll || busy || c.length !== 6) return
    setBusy(true)
    setError(null)
    try {
      const tokens = await api<{ access_token: string; refresh_token: string }>('/auth/mfa/verify', {
        method: 'POST', body: JSON.stringify({ factorId: enroll.factorId, code: c }),
      })
      await supabase.auth.setSession(tokens)
      setEnroll(null)
      setJustOn(true)
      await load()
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function turnOff() {
    if (!factorId) return
    const ok = await confirmDialog({
      title: 'Turn off two-step verification?',
      message: 'Your account will be protected by your password only. You can turn it back on at any time.',
      confirmLabel: 'Turn off', tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId })
    setBusy(false)
    if (e) {
      setError('To turn 2FA off, sign out and sign in again with your code first.')
      return
    }
    setJustOn(false)
    await load()
    await refresh()
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Security</h1>
          <p>Protect your business data with two-step verification (2FA).</p>
        </div>
      </div>

      {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}

      <section className="card sec-card">
        <div className="sec-card-head">
          <div className={`sec-icon${factorId ? ' on' : ''}`}>{factorId ? <ShieldCheck size={22} /> : <ShieldOff size={22} />}</div>
          <div>
            <h2>Two-step verification</h2>
            <p className="muted">
              {factorId
                ? 'On. Signing in needs your password and a code from your authenticator app.'
                : 'Off. Turn it on so a stolen password alone cannot open your account.'}
            </p>
          </div>
          <span className={`badge ${factorId ? 'badge-ok' : 'badge-neutral'}`}>{factorId ? 'On' : 'Off'}</span>
        </div>

        {justOn && <Stamp text="2FA on" />}

        {!factorId && !enroll && (
          <button className="btn btn-primary" onClick={() => void start()} disabled={busy}>
            <Smartphone size={16} /> {busy ? 'Starting…' : 'Turn on 2FA'}
          </button>
        )}

        {enroll && (
          <div className="enroll">
            <ol className="enroll-steps">
              <li>Install an authenticator app, such as Google Authenticator or Microsoft Authenticator.</li>
              <li>Scan this QR code with the app.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            <div className="enroll-body">
              <img className="enroll-qr" src={enroll.qr} alt="QR code to add BizGuard to your authenticator app" width={180} height={180} />
              <div className="enroll-code">
                <p className="muted"><KeyRound size={14} /> Can't scan? Enter this key in the app:</p>
                <div className="secret">
                  <code>{enroll.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { void navigator.clipboard.writeText(enroll.secret); setCopied(true) }}>
                    <Copy size={14} /> {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <OtpInput value={code} onChange={setCode} onComplete={confirm} disabled={busy} invalid={Boolean(error)} label="6-digit code from your authenticator app" />
                <div className="enroll-actions">
                  <button className="btn btn-primary" onClick={() => void confirm(code)} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm and turn on'}</button>
                  <button className="btn btn-secondary" onClick={() => setEnroll(null)} disabled={busy}>Cancel</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {factorId && (
          <div className="sec-actions">
            <p className="muted">Session level: <strong>{aal === 'aal2' ? 'verified with 2FA' : 'password only'}</strong>. Deleting evidence and other sensitive actions need a 2FA-verified session; this is enforced by the database.</p>
            <button className="btn btn-secondary" onClick={() => void turnOff()} disabled={busy}>Turn off 2FA</button>
          </div>
        )}
      </section>

      <section className="card sec-card">
        <div className="sec-card-head">
          <div className="sec-icon"><KeyRound size={22} /></div>
          <div>
            <h2>Passkeys</h2>
            <p className="muted">Sign in with your fingerprint, face or device PIN instead of a password. Coming in a later release.</p>
          </div>
          <span className="chip-soon">Coming soon</span>
        </div>
      </section>
    </>
  )
}
