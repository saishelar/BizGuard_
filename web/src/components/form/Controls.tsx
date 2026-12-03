import { Check, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { FieldError } from '../AuthBits'

/** Whole-number input with − / + buttons (the native spinner arrows are hidden). */
export function NumberStepper({ id, label, value, onChange, min = 1, max = 10000, error }: {
  id: string; label: ReactNode; value: number; onChange: (v: number) => void; min?: number; max?: number; error?: string
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min))
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="num">
        <button type="button" aria-label="Decrease" onClick={() => onChange(clamp(value - 1))} disabled={value <= min}><Minus size={16} /></button>
        <input id={id} type="number" inputMode="numeric" min={min} max={max} value={value} aria-invalid={Boolean(error)}
          onChange={(e) => onChange(e.target.value === '' ? min : clamp(Number(e.target.value)))} />
        <button type="button" aria-label="Increase" onClick={() => onChange(clamp(value + 1))} disabled={value >= max}><Plus size={16} /></button>
      </div>
      <FieldError id={`${id}-error`} msg={error} />
    </div>
  )
}

/** Radio choices drawn as tiles with an icon and a short hint. */
export function ChoiceTiles({ id, label, value, onChange, options, error, className = '' }: {
  id: string; label: ReactNode; value: string; onChange: (v: string) => void
  options: { value: string; label: string; hint?: string; icon?: ReactNode }[]; error?: string; className?: string
}) {
  return (
    <fieldset className={`field tiles ${className}`} aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{label}</legend>
      <div className="tile-row">
        {options.map((o) => (
          <label key={o.value} className={`tile${value === o.value ? ' on' : ''}`}>
            <input type="radio" name={id} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.icon && <span className="tile-icon" aria-hidden="true">{o.icon}</span>}
            <span className="tile-text"><strong>{o.label}</strong>{o.hint && <small>{o.hint}</small>}</span>
            <span className="tile-tick" aria-hidden="true"><Check size={12} /></span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} msg={error} />
    </fieldset>
  )
}

/**
 * The business "record card" beside the wizard: fills in live as answers are given,
 * with a ring showing how much of the profile is complete. Decorative summary only.
 */
export function LiveCard({ rows, done, total, step }: { rows: [string, string | undefined][]; done: number; total: number; step: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  const C = 2 * Math.PI * 22
  return (
    <aside className="live" aria-label="Your business profile so far">
      <div className="live-paper">
        <div className="live-head">
          <p className="live-kicker">BG / Profile · 0{step}</p>
          <div className="live-ring" role="img" aria-label={`Profile ${pct}% complete`}>
            <svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" className="track" /><circle cx="25" cy="25" r="22" className="fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} /></svg>
            <span>{pct}%</span>
          </div>
        </div>
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className={v ? 'set' : undefined}>
              <dt>{k}</dt>
              <dd>{v || <i aria-label="not answered yet" />}</dd>
            </div>
          ))}
        </dl>
        <p className="live-note">Your answers decide which requirements may apply. You can change them later.</p>
      </div>
    </aside>
  )
}

/** Digits only, dropping a pasted +91 / 91 / 0 prefix: "+91 98765 43210" -> "9876543210". */
const nationalDigits = (typed: string) => {
  let d = typed.replace(/\D/g, '')
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2)
  else if (d.length > 10 && d.startsWith('0')) d = d.slice(1)
  return d.slice(0, 10)
}

/** Indian phone number with a fixed +91 prefix; shows digits grouped 5-5 as you type. */
export function PhoneInput({ id, label, value, onChange, error }: {
  id: string; label: ReactNode; value: string; onChange: (v: string) => void; error?: string
}) {
  // Stored value may already be +91XXXXXXXXXX from the server; show only the 10 digits.
  const digits = value.replace(/^\+91/, '').replace(/\D/g, '').slice(0, 10)
  const shown = digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`phone${digits.length === 10 ? ' full' : ''}`}>
        <span className="phone-cc" aria-hidden="true">IN <b>+91</b></span>
        <input id={id} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={shown}
          aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(nationalDigits(e.target.value))} />
        <span className="phone-count" aria-hidden="true">{digits.length}/10</span>
      </div>
      <FieldError id={`${id}-error`} msg={error} />
    </div>
  )
}
