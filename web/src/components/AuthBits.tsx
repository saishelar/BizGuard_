import { CircleAlert, Fingerprint, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Google mark (official colours), drawn inline so no third-party request is made. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

function AppleMark() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 20" aria-hidden="true" fill="currentColor">
      <path d="M13.2 10.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8zM10.9 3.8c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z" />
    </svg>
  )
}

/** Shown only on browsers that can do passkeys (WebAuthn with a built-in authenticator). */
function passkeysSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function'
}

export function SocialButtons({ onGoogle, busy }: { onGoogle: () => void; busy?: boolean }) {
  return (
    <div className="social-row">
      <button type="button" className="btn btn-social" onClick={onGoogle} disabled={busy}>
        <GoogleMark /> Continue with Google
      </button>
      {passkeysSupported() && (
        <button type="button" className="btn btn-social" disabled title="Passkey sign-in is planned for a later release" aria-describedby="passkey-soon">
          <Fingerprint size={18} aria-hidden="true" /> Use a passkey <span className="chip-soon" id="passkey-soon">Coming soon</span>
        </button>
      )}
      <button type="button" className="btn btn-social" disabled title="Apple sign-in is planned for Semester 2" aria-describedby="apple-soon">
        <AppleMark /> Apple <span className="chip-soon" id="apple-soon">Coming soon</span>
      </button>
    </div>
  )
}

export function Divider({ children }: { children: ReactNode }) {
  return <div className="or-divider"><span>{children}</span></div>
}

/** Rough strength estimate for the meter; the server enforces the real rules. */
export function passwordScore(pw: string): 0 | 1 | 2 | 3 | 4 {
  let s = 0
  if (pw.length >= 10) s++
  if (pw.length >= 14) s++
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) s++
  return Math.min(4, s) as 0 | 1 | 2 | 3 | 4
}

export function PasswordMeter({ value }: { value: string }) {
  const score = passwordScore(value)
  const label = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score]
  return (
    <div className="pw-meter" aria-live="polite">
      <div className="pw-bars">{[0, 1, 2, 3].map((i) => <i key={i} className={i < score ? `on s${score}` : undefined} />)}</div>
      <span>{value ? label : 'At least 10 characters, with a letter and a number'}</span>
    </div>
  )
}

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null
  return <span className="field-error" id={id}><CircleAlert size={14} /> {msg}</span>
}

/** Required and optional consent checkboxes shown at sign-up. */
export function ConsentChecks({
  terms, privacy, marketing, onChange, errors,
}: {
  terms: boolean
  privacy: boolean
  marketing: boolean
  onChange: (k: 'acceptTerms' | 'acceptPrivacy' | 'marketingOptIn', v: boolean) => void
  errors: Partial<Record<string, string>>
}) {
  return (
    <fieldset className="consents">
      <legend className="sr-only">Agreements</legend>
      <label className="check">
        <input type="checkbox" checked={terms} onChange={(e) => onChange('acceptTerms', e.target.checked)} aria-invalid={Boolean(errors.acceptTerms)} />
        <span>I agree to the <Link to="/terms" target="_blank">Terms of Use</Link>, including that BizGuard gives a readiness assessment, not legal advice or certification. <em>Required</em></span>
      </label>
      <FieldError id="acceptTerms-error" msg={errors.acceptTerms} />
      <label className="check">
        <input type="checkbox" checked={privacy} onChange={(e) => onChange('acceptPrivacy', e.target.checked)} aria-invalid={Boolean(errors.acceptPrivacy)} />
        <span>I have read the <Link to="/privacy" target="_blank">Privacy Notice</Link> and agree to BizGuard processing my details for the purposes it describes. <em>Required</em></span>
      </label>
      <FieldError id="acceptPrivacy-error" msg={errors.acceptPrivacy} />
      <label className="check">
        <input type="checkbox" checked={marketing} onChange={(e) => onChange('marketingOptIn', e.target.checked)} />
        <span>Send me occasional product updates by email. <em>Optional, you can change this any time</em></span>
      </label>
    </fieldset>
  )
}

export function SecurityNote() {
  return (
    <p className="security-note">
      <Lock size={14} /> Your connection is encrypted. Passwords are stored only as secure hashes, and each business can see only its own data.
    </p>
  )
}
