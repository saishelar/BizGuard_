import { Briefcase, Building2, Check, CircleAlert, Factory, Info, ShieldCheck, Store, User, Users, UsersRound } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { FieldError } from '../components/AuthBits'
import { LightBar } from '../components/LightBits'
import { ChoiceTiles, LiveCard, NumberStepper, PhoneInput } from '../components/form/Controls'
import { DatePicker } from '../components/form/DatePicker'
import { Dropdown } from '../components/form/Dropdown'
import { useTitle } from '../components/hooks'
import { api, ApiError } from '../lib/api'

type Profile = Record<string, unknown>
type Errors = Partial<Record<string, string>>

const STEPS = [
  { n: 1, title: 'Account' },
  { n: 2, title: 'Business basics' },
  { n: 3, title: 'Data and systems' },
  { n: 4, title: 'Money and registrations', optional: true },
  { n: 5, title: 'Ownership and preferences', optional: true },
]

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry']
const SECTORS = ['Retail and wholesale', 'Textiles and apparel', 'Food processing', 'Engineering and fabrication', 'IT and software services', 'Healthcare and pharma', 'Education and training', 'Hospitality and food service', 'Logistics and transport', 'Construction and real estate', 'Agriculture and allied', 'Financial services', 'Professional services', 'Other']

/* ---------- small form controls ---------- */

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function Select({ id, label, value, onChange, options, error, placeholder = 'Choose…', help }: {
  id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][]; error?: string; placeholder?: string; help?: string
}) {
  // Optional fields (custom placeholder such as "Prefer not to say") can be set back to empty.
  return (
    <Dropdown id={id} label={label} value={value} onChange={onChange} error={error} placeholder={placeholder} help={help}
      clearable={placeholder !== 'Choose…'} options={options.map(([v, l]) => ({ value: v, label: l }))} />
  )
}

function YesNo({ id, label, help, value, onChange, error, allowUnsure, allowSkip }: {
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

function Checks({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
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

function Text({ id, label, value, onChange, error, type = 'text', ...rest }: {
  id: string; label: ReactNode; value: string; onChange: (v: string) => void; error?: string; type?: string
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} {...rest} />
      <FieldError id={`${id}-error`} msg={error} />
    </div>
  )
}

/* ---------- wizard ---------- */

export function Onboarding() {
  useTitle('Set up your business')
  const navigate = useNavigate()
  const { me, refresh, signOut } = useAuth()
  const [step, setStep] = useState<number>(Math.min(5, Math.max(2, me?.onboarding.step ?? 2)))
  const [p, setP] = useState<Profile>({})
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    api<Profile | null>('/profile').then((data) => {
      if (data) setP(data)
      setLoaded(true)
    }, () => setLoaded(true))
  }, [])

  const val = (k: string) => (p[k] ?? '') as string
  const set = (k: string) => (v: unknown) => setP((s) => ({ ...s, [k]: v }))
  const arr = (k: string) => (Array.isArray(p[k]) ? (p[k] as string[]) : [])

  function bodyFor(n: number): Record<string, unknown> {
    if (n === 2) return {
      businessName: val('businessName'), sector: val('sector'), businessType: val('businessType'), legalStructure: val('legalStructure'),
      state: val('state'), city: val('city'), pinCode: val('pinCode'), phone: val('phone'), establishedOn: val('establishedOn'),
      employeesRange: val('employeesRange'), locationsCount: Number(p.locationsCount ?? 1),
    }
    if (n === 3) return {
      collectsCustomerData: p.collectsCustomerData, customerDataKinds: arr('customerDataKinds'), collectsEmployeeData: p.collectsEmployeeData,
      acceptsOnlinePayments: p.acceptsOnlinePayments, hasWebsiteOrApp: p.hasWebsiteOrApp, dataStorage: val('dataStorage'),
      thirdPartyProcessors: p.thirdPartyProcessors, hadSecurityIncident: val('hadSecurityIncident'),
    }
    if (n === 4) return {
      turnoverRange: p.turnoverRange || null, investmentRange: p.investmentRange || null, udyamRegistered: p.udyamRegistered ?? null,
      gstRegistered: p.gstRegistered ?? null, gstFiling: p.gstRegistered ? p.gstFiling || null : null, fyEndMonth: Number(p.fyEndMonth ?? 3),
      dpiitStartup: p.dpiitStartup ?? null, exports: p.exports ?? null, certifications: arr('certifications'),
    }
    return { womenLed: p.womenLed ?? null, socialCategory: p.socialCategory || null, consultantEmail: val('consultantEmail') || null, reminderPref: 'email' }
  }

  /** Quick checks before sending; the server validates everything again. */
  function check(n: number): Errors {
    const e: Errors = {}
    if (n === 2) {
      if (val('businessName').trim().length < 2) e.businessName = 'Enter your business name'
      for (const k of ['sector', 'businessType', 'legalStructure', 'state', 'employeesRange']) if (!val(k)) e[k] = 'Choose one'
      if (val('city').trim().length < 2) e.city = 'Enter your city'
      if (!/^[1-9][0-9]{5}$/.test(val('pinCode'))) e.pinCode = 'Enter a 6-digit PIN code'
      if (!/^[1-9][0-9]{9}$/.test(val('phone').replace(/^\+91/, ''))) e.phone = 'Enter a 10-digit phone number'
      if (!val('establishedOn')) e.establishedOn = 'Enter the date'
    }
    if (n === 3) {
      for (const k of ['collectsCustomerData', 'collectsEmployeeData', 'acceptsOnlinePayments', 'hasWebsiteOrApp', 'thirdPartyProcessors']) {
        if (typeof p[k] !== 'boolean') e[k] = 'Choose yes or no'
      }
      if (!val('dataStorage')) e.dataStorage = 'Choose one'
      if (!val('hadSecurityIncident')) e.hadSecurityIncident = 'Choose one'
    }
    return e
  }

  async function finish() {
    await refresh()
    navigate('/app', { replace: true })
  }

  async function save(ev: FormEvent) {
    ev.preventDefault()
    const e = check(step)
    setErrors(e)
    setError(null)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const data = await api<Profile>(`/profile/step/${step}`, { method: 'PUT', body: JSON.stringify(bodyFor(step)) })
      setP(data)
      if (step === 5) await finish()
      else setStep(step + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
      else setError(err instanceof Error ? err.message : 'Could not save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function skip() {
    setBusy(true)
    setError(null)
    try {
      await api(`/profile/step/${step}/skip`, { method: 'POST' })
      if (step === 5) await finish()
      else setStep(step + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not skip. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const current = STEPS.find((s) => s.n === step)!
  const label = (opts: [string, string][], v: string) => opts.find(([k]) => k === v)?.[1]
  const since = val('establishedOn') ? new Date(val('establishedOn')).getFullYear().toString() : undefined
  const liveRows: [string, string | undefined][] = [
    ['Business', val('businessName').trim() || undefined],
    ['Sector', val('sector') || undefined],
    ['Type', label([['manufacturing', 'Manufacturing'], ['services', 'Services'], ['trading', 'Trading']], val('businessType'))],
    ['Location', [val('city').trim(), val('state')].filter(Boolean).join(', ') || undefined],
    ['Phone', val('phone') ? `+91 ${val('phone').replace(/^\+91/, '').replace(/^(\d{5})(\d+)/, '$1 $2')}` : undefined],
    ['Since', since],
    ['Team', val('employeesRange') ? `${val('employeesRange').replace('-', '–')} people` : undefined],
    ['Data', typeof p.collectsCustomerData === 'boolean' ? (p.collectsCustomerData ? 'Collects customer data' : 'No customer data') : undefined],
  ]
  const required = ['businessName', 'sector', 'businessType', 'legalStructure', 'state', 'city', 'pinCode', 'phone', 'establishedOn', 'employeesRange',
    'collectsCustomerData', 'collectsEmployeeData', 'acceptsOnlinePayments', 'hasWebsiteOrApp', 'dataStorage', 'thirdPartyProcessors', 'hadSecurityIncident']
  const doneCount = required.filter((k) => p[k] !== undefined && p[k] !== null && p[k] !== '').length

  return (
    <div className="lt onboard-page">
      <LightBar>
        {me?.user.name && <span className="muted hide-sm">Signed in as {me.user.name}</span>}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void signOut()}>Sign out</button>
      </LightBar>
      <main className="onboard-main">
      {!loaded ? <div className="page-status">Loading your profile…</div> : (
    <div className="onboard">
      <ol className="stepper" aria-label="Sign-up progress" style={{ '--prog': (step - 1) / 4 } as React.CSSProperties}>
        {STEPS.map((s) => (
          <li key={s.n} className={s.n < step ? 'done' : s.n === step ? 'now' : undefined} aria-current={s.n === step ? 'step' : undefined}>
            <span className="dot">{s.n < step ? <Check size={14} /> : s.n}</span>
            <span className="t">{s.title}{s.optional && <em> (optional)</em>}</span>
          </li>
        ))}
      </ol>

      <div className="onboard-body">
      <form className="card onboard-card" onSubmit={save} noValidate>
        <span className="ob-ghost" aria-hidden="true">0{step}</span>
        <p className="ob-eyebrow"><span className="ob-rule" aria-hidden="true" />Step {step} of 5{current.optional && ' · optional'}</p>
        <h1 key={step}>{current.title}</h1>
        {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}

        {step === 2 && (
          <div className="form-grid">
            <Text id="businessName" label="Business name" value={val('businessName')} onChange={set('businessName')} error={errors.businessName} maxLength={200} autoComplete="organization" />
            <Select id="sector" label="Sector" value={val('sector')} onChange={set('sector')} error={errors.sector} options={SECTORS.map((s) => [s, s])} />
            <ChoiceTiles id="businessType" label="Type of business" className="span-2" value={val('businessType')} onChange={set('businessType')} error={errors.businessType}
              options={[
                { value: 'manufacturing', label: 'Manufacturing', hint: 'You make goods', icon: <Factory size={20} /> },
                { value: 'services', label: 'Services', hint: 'You do work for clients', icon: <Briefcase size={20} /> },
                { value: 'trading', label: 'Trading', hint: 'You buy and resell', icon: <Store size={20} /> },
              ]} />
            <Select id="legalStructure" label="Legal structure" value={val('legalStructure')} onChange={set('legalStructure')} error={errors.legalStructure}
              options={[['proprietorship', 'Sole proprietorship'], ['partnership', 'Partnership firm'], ['LLP', 'LLP'], ['company', 'Private / public company'], ['opc', 'One Person Company'], ['other', 'Other']]} />
            <Select id="state" label="State / UT" value={val('state')} onChange={set('state')} error={errors.state} options={STATES.map((s) => [s, s])} />
            <Text id="city" label="City" value={val('city')} onChange={set('city')} error={errors.city} maxLength={80} autoComplete="address-level2" />
            <Text id="pinCode" label="PIN code" className="pin" placeholder="411001" value={val('pinCode')} onChange={(v) => set('pinCode')(v.replace(/\D/g, '').slice(0, 6))} error={errors.pinCode} inputMode="numeric" autoComplete="postal-code" />
            <PhoneInput id="phone" label="Business phone" value={val('phone')} onChange={set('phone')} error={errors.phone} />
            <DatePicker id="establishedOn" label="Date of establishment" value={val('establishedOn')} onChange={set('establishedOn')} error={errors.establishedOn} max={todayIso()} />
            <NumberStepper id="locationsCount" label="Number of locations" value={Number(p.locationsCount ?? 1)} onChange={set('locationsCount')} error={errors.locationsCount} />
            <ChoiceTiles id="employeesRange" label="Number of employees" className="span-2 compact" value={val('employeesRange')} onChange={set('employeesRange')} error={errors.employeesRange}
              options={[
                { value: '1-9', label: '1–9', hint: 'Micro team', icon: <User size={18} /> },
                { value: '10-49', label: '10–49', hint: 'Small', icon: <Users size={18} /> },
                { value: '50-249', label: '50–249', hint: 'Medium', icon: <UsersRound size={18} /> },
                { value: '250+', label: '250+', hint: 'Large', icon: <Building2 size={18} /> },
              ]} />
          </div>
        )}

        {step === 3 && (
          <div className="form-stack">
            <p className="help-banner"><Info size={16} /> These answers decide which data-protection and cybersecurity rules may apply (DPDP, CERT-In, ISO 27001).</p>
            <YesNo id="collectsCustomerData" label="Do you collect customers' personal data?" help="Names, phone numbers, emails, addresses and the like." value={p.collectsCustomerData} onChange={set('collectsCustomerData')} error={errors.collectsCustomerData} />
            {p.collectsCustomerData === true && (
              <Checks label="Which kinds?" value={arr('customerDataKinds')} onChange={set('customerDataKinds')}
                options={[['contact', 'Contact details'], ['financial', 'Financial (bank, card, UPI)'], ['health', 'Health'], ['children', "Children's data"]]} />
            )}
            <YesNo id="collectsEmployeeData" label="Do you keep employee data?" value={p.collectsEmployeeData} onChange={set('collectsEmployeeData')} error={errors.collectsEmployeeData} />
            <YesNo id="acceptsOnlinePayments" label="Do you accept online payments?" value={p.acceptsOnlinePayments} onChange={set('acceptsOnlinePayments')} error={errors.acceptsOnlinePayments} />
            <YesNo id="hasWebsiteOrApp" label="Do you have a website or app?" value={p.hasWebsiteOrApp} onChange={set('hasWebsiteOrApp')} error={errors.hasWebsiteOrApp} />
            <Select id="dataStorage" label="Where do you store business data?" value={val('dataStorage')} onChange={set('dataStorage')} error={errors.dataStorage}
              options={[['own', 'Our own computers or servers'], ['cloud', 'Cloud services'], ['both', 'Both']]} />
            <YesNo id="thirdPartyProcessors" label="Do other companies process data for you?" help="For example a payment gateway, CRM or your accountant." value={p.thirdPartyProcessors} onChange={set('thirdPartyProcessors')} error={errors.thirdPartyProcessors} />
            <YesNo id="hadSecurityIncident" label="Have you had a data breach or security incident?" value={val('hadSecurityIncident') || undefined} onChange={set('hadSecurityIncident')} error={errors.hadSecurityIncident} allowUnsure />
          </div>
        )}

        {step === 4 && (
          <div className="form-grid">
            <p className="help-banner span-2"><Info size={16} /> Used to estimate your MSME class and match schemes. Ranges are enough; verify your class at udyamregistration.gov.in.</p>
            <Select id="turnoverRange" label="Annual turnover" value={val('turnoverRange')} onChange={set('turnoverRange')} placeholder="Prefer not to say"
              options={[['lt_10cr', 'Up to ₹10 crore'], ['10_100cr', '₹10 to 100 crore'], ['100_500cr', '₹100 to 500 crore'], ['gt_500cr', 'Over ₹500 crore']]} />
            <Select id="investmentRange" label="Investment in plant, machinery or equipment" value={val('investmentRange')} onChange={set('investmentRange')} placeholder="Prefer not to say"
              options={[['lt_2_5cr', 'Up to ₹2.5 crore'], ['2_5_25cr', '₹2.5 to 25 crore'], ['25_125cr', '₹25 to 125 crore'], ['gt_125cr', 'Over ₹125 crore']]} />
            <YesNo id="udyamRegistered" label="Udyam registered?" help="You can add the number later on your profile." value={p.udyamRegistered} onChange={set('udyamRegistered')} />
            <YesNo id="gstRegistered" label="GST registered?" value={p.gstRegistered} onChange={set('gstRegistered')} />
            {p.gstRegistered === true && (
              <Select id="gstFiling" label="GST filing frequency" value={val('gstFiling')} onChange={set('gstFiling')} options={[['monthly', 'Monthly'], ['quarterly', 'Quarterly']]} />
            )}
            <Select id="fyEndMonth" label="Financial year ends in" value={String(p.fyEndMonth ?? 3)} onChange={(v) => set('fyEndMonth')(Number(v) || 3)} placeholder="March (default)"
              options={['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [String(i + 1), m])} />
            <YesNo id="dpiitStartup" label="DPIIT-recognised startup?" value={p.dpiitStartup} onChange={set('dpiitStartup')} />
            <YesNo id="exports" label="Do you export?" value={p.exports} onChange={set('exports')} />
            <div className="span-2"><Checks label="Existing certifications" value={arr('certifications')} onChange={set('certifications')} options={[['iso27001', 'ISO/IEC 27001'], ['iso9001', 'ISO 9001']]} /></div>
          </div>
        )}

        {step === 5 && (
          <div className="form-stack">
            <p className="help-banner"><ShieldCheck size={16} /> Optional. Some government schemes depend on these details, so we use them <strong>only to match schemes</strong>. They are never shown to anyone outside your business, and you can remove them any time.</p>
            <YesNo id="womenLed" label="Is the business women-led?" value={p.womenLed} onChange={set('womenLed')} allowSkip />
            <Select id="socialCategory" label="Owner's social category" value={val('socialCategory')} onChange={set('socialCategory')} placeholder="Prefer not to say"
              options={[['general', 'General'], ['sc', 'SC'], ['st', 'ST'], ['obc', 'OBC'], ['prefer_not', 'Prefer not to say']]} />
            <Text id="consultantEmail" label={<>CA or consultant email <span className="muted">(we'll let you invite them later)</span></>} type="email" value={val('consultantEmail')} onChange={set('consultantEmail')} error={errors.consultantEmail} maxLength={254} />
            <Select id="reminderPref" label="Reminders" value="email" onChange={() => undefined} options={[['email', 'Email (more options later)']]} placeholder="Email" />
          </div>
        )}

        <div className="onboard-actions">
          {step > 2 && <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)} disabled={busy}>Back</button>}
          <span className="grow" />
          {current.optional && <button type="button" className="btn btn-ghost" onClick={() => void skip()} disabled={busy}>Skip for now</button>}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : step === 5 ? 'Finish' : 'Save and continue'}</button>
        </div>
      </form>
      <LiveCard rows={liveRows} done={doneCount} total={required.length} step={step} />
      </div>
    </div>
      )}
      </main>
    </div>
  )
}
