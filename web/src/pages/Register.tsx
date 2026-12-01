import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EntryLayout } from '../components/EntryLayout'
import { api, ApiError } from '../lib/api'

const FIELDS = [
  { name: 'organizationName', label: 'Business name', type: 'text', autoComplete: 'organization' },
  { name: 'name', label: 'Your name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password (at least 8 characters)', type: 'password', autoComplete: 'new-password' },
] as const

type FieldName = (typeof FIELDS)[number]['name']

export function Register() {
  const navigate = useNavigate()
  const [values, setValues] = useState<Record<FieldName, string>>({ organizationName: '', name: '', email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setFieldErrors({})
    try {
      await api('/auth/register', { method: 'POST', body: JSON.stringify(values) })
      navigate('/sign-in?registered', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) {
        setFieldErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1>Register your business</h1>
        <p>You become the business owner and can invite your team later.</p>
        {FIELDS.map((f) => (
          <div className="field" key={f.name}>
            <label htmlFor={f.name}>{f.label}</label>
            <input
              id={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              required
              value={values[f.name]}
              aria-invalid={Boolean(fieldErrors[f.name])}
              aria-describedby={fieldErrors[f.name] ? `${f.name}-error` : undefined}
              onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
            />
            {fieldErrors[f.name] && <span className="field-error" id={`${f.name}-error`}>{fieldErrors[f.name]}</span>}
          </div>
        ))}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Registering…' : 'Register business'}</button>
        <p className="switch">Already registered? <Link to="/sign-in">Sign in</Link></p>
      </form>
    </EntryLayout>
  )
}
