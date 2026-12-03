import { CircleAlert, MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { supabase } from '../lib/supabase'
import { OtpInput } from './OtpInput'
import { Stamp } from './Stamp'

const COOLDOWN = 30

/**
 * Length of Supabase's email codes (Authentication > Sign In / Providers > Email > Email OTP Length).
 * This project uses 8; set VITE_EMAIL_OTP_LENGTH if the dashboard setting changes (6 to 10).
 */
const CODE_LENGTH = (() => { const n = Number(import.meta.env.VITE_EMAIL_OTP_LENGTH); return Number.isInteger(n) && n >= 6 && n <= 10 ? n : 8 })()

/**
 * "Check your inbox": the code from the sign-up email confirms the address. Codes are
 * checked by our server (rate-limited); resending waits 30 seconds between sends.
 */
export function EmailCodeStep({ email, onVerified, onBack, startCooldown = true }: {
  email: string
  onVerified: () => void
  onBack?: () => void
  /** Start the resend timer immediately (a code was just sent). */
  startCooldown?: boolean
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [wait, setWait] = useState(startCooldown ? COOLDOWN : 0)

  useEffect(() => {
    if (wait <= 0) return
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])

  async function verify(c: string) {
    if (busy || c.length !== CODE_LENGTH) return
    setBusy(true)
    setError(null)
    try {
      const tokens = await api<{ access_token: string; refresh_token: string }>('/auth/verify-email', {
        method: 'POST', body: JSON.stringify({ email, code: c }),
      })
      const { error: e } = await supabase.auth.setSession(tokens)
      if (e) throw new Error('Your email is confirmed. Please sign in.')
      setDone(true)
      window.setTimeout(onVerified, 1100)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    if (wait > 0) return
    setError(null)
    try {
      const r = await api<{ message: string }>('/auth/resend-code', { method: 'POST', body: JSON.stringify({ email }) })
      setInfo(r.message)
      setWait(COOLDOWN)
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) setError(e.message)
      else setError('Could not send a new code. Try again shortly.')
    }
  }

  return (
    <div className="code-step">
      <p className="step-label">Confirm your email</p>
      <h1>Check your inbox</h1>
      <p className="intro">
        We sent a {CODE_LENGTH}-digit code to <strong>{email}</strong>. Enter it below; it expires soon.
      </p>
      {done ? (
        <div className="code-done"><Stamp text="Verified" /></div>
      ) : (
        <>
          {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
          {info && !error && <p className="notice" role="status"><MailCheck size={16} /> {info}</p>}
          <OtpInput length={CODE_LENGTH} value={code} onChange={setCode} onComplete={verify} disabled={busy} invalid={Boolean(error)} label={`${CODE_LENGTH}-digit code from your email`} />
          <button type="button" className="btn btn-primary" disabled={busy || code.length !== CODE_LENGTH} onClick={() => void verify(code)}>
            {busy ? 'Checking…' : 'Confirm email'}
          </button>
          <div className="code-actions">
            <button type="button" className="link-btn" onClick={() => void resend()} disabled={wait > 0} aria-live="polite">
              {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            </button>
            {onBack && <button type="button" className="link-btn" onClick={onBack}>Use a different email</button>}
          </div>
          <p className="security-note">Codes can be tried a few times only; after that, wait 10 minutes and request a new one.</p>
        </>
      )}
    </div>
  )
}
