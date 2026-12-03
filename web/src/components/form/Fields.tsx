import { Check } from 'lucide-react'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { FieldError } from '../AuthBits'
import { Dropdown } from './Dropdown'

/** Small form fields shared by onboarding and the licence setup flow. */

export function Select({ id, label, value, onChange, options, error, placeholder = 'Choose…', help }: {
  id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][]; error?: string; placeholder?: string; help?: string
}) {
  // Optional fields (custom placeholder such as "Prefer not to say") can be set back to empty.
  return (
    <Dropdown id={id} label={label} value={value} onChange={onChange} error={error} placeholder={placeholder} help={help}
      clearable={placeholder !== 'Choose…'} options={options.map(([v, l]) => ({ value: v, label: l }))} />
  )
}

export function YesNo({ id, label, help, value, onChange, error, allowUnsure, allowSkip }: {
  id: string; label: string; help?: string; value: unknown; onChange: (v: boolean | string | null) => void; error?: string; allowUnsure?: boolean; allowSkip?: boolean
}) {
  const opts: [string, string, boolean | string | null][] = [['yes', 'Yes', allowUnsure ? 'yes' : true], ['no', 'No', allowUnsure ? 'no' : false]]
  if (allowUnsure) opts.push(['not_sure', 'Not sure', 'not_sure'])
  if (allowSkip) opts.push(['skip', 'Prefer not to say', null])
  return (
    <fieldset className="field yesno">
      <legend>{label}</legend>
      {help && <p className="help">{help}</p>}
      <div className="seg">
        {opts.map(([key, l, val]) => (
          <label key={key} className={value === val && value !== undefined ? 'on' : undefined}>
            <input type="radio" name={id} checked={value === val} onChange={() => onChange(val)} />
            <span className="seg-tick" aria-hidden="true"><Check size={12} /></span>{l}
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} msg={error} />
    </fieldset>
  )
}

export function Checks({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="checks">
        {options.map(([v, l]) => (
          <label key={v} className={`chip-check${value.includes(v) ? ' on' : ''}`}>
            <input type="checkbox" checked={value.includes(v)} onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} />
            {value.includes(v) && <Check size={14} />} {l}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Text({ id, label, value, onChange, error, type = 'text', ...rest }: {
  id: string; label: ReactNode; value: string; onChange: (v: string) => void; error?: string; type?: string
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} {...rest} />
      <FieldError id={`${id}-error`} msg={error} />
    </div>
  )
}
