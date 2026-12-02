import { CircleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EntryLayout } from '../components/EntryLayout'
import { PasswordInput } from '../components/PasswordInput'
import { useTitle } from '../components/hooks'
import { api, ApiError } from '../lib/api'

const FIELDS = [
  { name: 'organizationName', label: 'Business name', type: 'text', autoComplete: 'organization' },
  { name: 'name', label: 'Your name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Work email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', help: 'At least 8 characters.' },
] as const

type FieldName = (typeof FIELDS)[number]['name']

export function Register() {
  useTitle('Register')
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
        setError(err instanceof Error ? err.message : 'Registration failed. Try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <EntryLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1>Register your business</h1>
        <p className="intro">You'll be the business owner and can invite your team later.</p>
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
        {FIELDS.map((f) => {
          const err = fieldErrors[f.name]
          const common = {
            id: f.name,
            autoComplete: f.autoComplete,
            required: true,
            value: values[f.name],
            'aria-invalid': Boolean(err),
            'aria-describedby': err ? `${f.name}-error` : undefined,
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues({ ...values, [f.name]: e.target.value }),
          }
          return (
            <div className="field" key={f.name}>
              <label htmlFor={f.name}>{f.label}</label>
              {f.type === 'password' ? <PasswordInput {...common} /> : <input {...common} type={f.type} />}
              {err ? (
                <span className="field-error" id={`${f.name}-error`}><CircleAlert size={14} /> {err}</span>
              ) : 'help' in f ? (
                <span className="muted" style={{ fontSize: '0.825rem' }}>{f.help}</span>
              ) : null}
            </div>
          )
        })}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="switch">Already registered? <Link to="/sign-in">Sign in</Link></p>
      </form>
    </EntryLayout>
  )
}
