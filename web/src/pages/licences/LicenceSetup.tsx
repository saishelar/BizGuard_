import { Briefcase, Building, Check, CircleAlert, Factory, Home, Info, KeyRound, MapPin, Rocket, Store, Users, Warehouse, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { Notice } from '../../components/Feedback'
import { LoadingScreen } from '../../components/LoadingScreen'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { FieldError } from '../../components/AuthBits'
import { LicenceRadar, type Preview } from '../../components/LicenceRadar'
import { ChoiceTiles, NumberStepper } from '../../components/form/Controls'
import { Select, Text } from '../../components/form/Fields'
import { useTitle } from '../../components/hooks'
import { api, ApiError } from '../../lib/api'
import { toast } from '../../lib/feedback'
import { LEGAL_STRUCTURE_OPTIONS, STATES } from '../../lib/india'

type Answers = Record<string, unknown>
type Errors = Partial<Record<string, string>>

interface Options {
  sectors: { code: string; name: string }[]
  activities: { code: string; sector_code: string; name: string; hint: string | null }[]
  jurisdictions: { code: string; name: string; kind: string; coverage: string; note: string | null }[]
}

export interface SaveResult {
  saved: boolean
  archived: number
  movedFrom: string | null
  newlyTriggered: { code: string; name: string }[]
}

const STEPS = ['Structure', 'Location', 'Industry', 'Activities', 'People', 'Turnover', 'Special activities']

/** Yes / No / Not sure. "Not sure" is stored as null, which the rules treat as unknown (Needs verification). */
function Tri({ id, label, help, value, onChange, error, strings }: {
  id: string; label: string; help?: string; value: unknown; onChange: (v: unknown) => void; error?: string; strings?: boolean
}) {
  const opts: [string, string, unknown][] = strings
    ? [['yes', 'Yes', 'yes'], ['no', 'No', 'no'], ['ns', 'Not sure', 'not_sure']]
    : [['yes', 'Yes', true], ['no', 'No', false], ['ns', 'Not sure', null]]
  return (
    <fieldset className="field yesno" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{label}</legend>
      {help && <p className="help">{help}</p>}
      <div className="seg">
        {opts.map(([key, l, val]) => (
          <label key={key} className={value !== undefined && value === val ? 'on' : undefined}>
            <input type="radio" name={id} checked={value !== undefined && value === val} onChange={() => onChange(val)} />
            <span className="seg-tick" aria-hidden="true"><Check size={12} /></span>{l}
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} msg={error} />
    </fieldset>
  )
}

/** "Set up my business": seven short steps that feed the licence rules. Saved together at the end. */
export function LicenceSetup() {
  useTitle('Set up my business')
  const navigate = useNavigate()
  const { me } = useAuth()
  const [opts, setOpts] = useState<Options | null>(null)
  const [a, setA] = useState<Answers>({})
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loadErr, setLoadErr] = useState<unknown>(null)
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const load = () => {
    setLoadErr(null)
    Promise.all([api<Options>('/licences/options'), api<{ answers: Answers; completedAt: string | null }>('/licences/profile')]).then(([o, p]) => {
      setOpts(o)
      // A never-answered setup shows blank yes/no choices (undefined) rather than "Not sure".
      const fresh = !p.completedAt
      setA(Object.fromEntries(Object.entries(p.answers).map(([k, v]) => [k, fresh && v === null ? undefined : v])))
    }, setLoadErr)
  }
  useEffect(load, [])

  const set = (k: string) => (v: unknown) => { setA((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })) }
  const str = (k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '')
  const acts = Array.isArray(a.activities) ? (a.activities as string[]) : []

  const stateCoverage = opts?.jurisdictions.find((j) => j.name === str('state'))
  const sectorOptions = useMemo<[string, string][]>(() => {
    const list = (opts?.sectors ?? []).map((s) => [s.name, s.name] as [string, string])
    const cur = str('sector')
    return cur && !list.some(([v]) => v === cur) ? [[cur, cur], ...list] : list
  }, [opts, a.sector]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => {
    if (!opts) return []
    const chosen = opts.sectors.find((s) => s.name === str('sector'))?.code
    return [...opts.sectors].sort((x, y) => (x.code === chosen ? -1 : y.code === chosen ? 1 : 0))
      .map((s) => ({ ...s, items: opts.activities.filter((x) => x.sector_code === s.code) }))
      .filter((g) => g.items.length)
  }, [opts, a.sector]) // eslint-disable-line react-hooks/exhaustive-deps

  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'

  // Live preview: re-run the rules on the answers so far, a moment after the user stops changing them.
  useEffect(() => {
    if (!opts || !canEdit) return
    const t = setTimeout(() => {
      setPreviewing(true)
      api<Preview>('/licences/preview', { method: 'POST', body: JSON.stringify(previewBody()) })
        .then(setPreview, () => { /* the preview is a nice-to-have; the real save reports errors */ })
        .finally(() => setPreviewing(false))
    }, 450)
    return () => clearTimeout(t)
  }, [a, opts, canEdit]) // eslint-disable-line react-hooks/exhaustive-deps

  function check(n: number): Errors {
    const e: Errors = {}
    const need = (k: string, msg: string) => { if (a[k] === undefined || a[k] === '' ) e[k] = msg }
    if (n === 0) { need('setupStage', 'Choose one'); need('legalStructure', 'Choose your business structure') }
    if (n === 1) {
      need('state', 'Choose your state or UT')
      if (str('city').trim().length < 2) e.city = 'Enter your city'
      if (!/^[1-9][0-9]{5}$/.test(str('pinCode'))) e.pinCode = 'Enter a 6-digit PIN code'
      need('premisesType', 'Choose one')
    }
    if (n === 2) { need('sector', 'Choose your sector'); need('businessType', 'Choose one') }
    if (n === 4 && (typeof a.employees !== 'number' || a.employees < 0)) e.employees = 'Enter the number of people'
    if (n === 5) {
      const t = a.annualTurnoverLakh
      if (t !== null && t !== undefined && t !== '' && (Number.isNaN(Number(t)) || Number(t) < 0)) e.annualTurnoverLakh = 'Enter an amount in lakh, or leave it blank'
    }
    if (n === 6) {
      for (const k of ['imports', 'exports', 'ecommerceSales', 'alcohol', 'hazardousMaterials', 'fleet', 'highPowerLoad', 'pollutionImpact', 'foreignInvestment']) {
        if (a[k] === undefined) e[k] = 'Choose an answer (Not sure is fine)'
      }
    }
    return e
  }

  /** Only answers that are already valid go to the preview; the rest count as unknown. */
  function previewBody() {
    const out: Record<string, unknown> = {}
    const pick = (k: string, ok: boolean) => { if (ok) out[k] = a[k] }
    pick('setupStage', a.setupStage === 'planning' || a.setupStage === 'operating')
    pick('legalStructure', typeof a.legalStructure === 'string' && a.legalStructure !== '')
    pick('state', STATES.includes(str('state')))
    if (str('district').trim()) out.district = str('district').trim()
    if (str('city').trim().length >= 2) out.city = str('city').trim()
    if (/^[1-9][0-9]{5}$/.test(str('pinCode'))) out.pinCode = str('pinCode')
    pick('premisesType', typeof a.premisesType === 'string' && a.premisesType !== '')
    if (str('sector').length >= 2) out.sector = str('sector')
    pick('businessType', typeof a.businessType === 'string' && a.businessType !== '')
    out.activities = acts
    if (typeof a.employees === 'number' && a.employees >= 0) out.employees = a.employees
    const t = a.annualTurnoverLakh
    if (t !== undefined && t !== '' && t !== null && !Number.isNaN(Number(t)) && Number(t) >= 0) out.annualTurnoverLakh = Number(t)
    for (const k of ['imports', 'exports', 'ecommerceSales', 'alcohol', 'hazardousMaterials', 'fleet', 'highPowerLoad', 'pollutionImpact', 'foreignInvestment', 'gstRegistered']) {
      if (a[k] !== undefined) out[k] = a[k]
    }
    return out
  }

  function body() {
    const t = a.annualTurnoverLakh
    const tri = (k: string) => (a[k] === undefined ? null : a[k])
    return {
      setupStage: a.setupStage, legalStructure: a.legalStructure, state: a.state, district: str('district').trim() || null, city: str('city').trim(),
      pinCode: str('pinCode'), premisesType: a.premisesType, sector: a.sector, businessType: a.businessType, activities: acts,
      products: str('products').trim() || null, employees: Number(a.employees ?? 0),
      annualTurnoverLakh: t === null || t === undefined || t === '' ? null : Number(t),
      imports: tri('imports'), exports: tri('exports'), ecommerceSales: tri('ecommerceSales'), alcohol: tri('alcohol'), hazardousMaterials: tri('hazardousMaterials'),
      fleet: tri('fleet'), highPowerLoad: tri('highPowerLoad'), pollutionImpact: tri('pollutionImpact'), foreignInvestment: tri('foreignInvestment'), gstRegistered: tri('gstRegistered'),
    }
  }

  async function next(ev: FormEvent) {
    ev.preventDefault()
    const e = check(step)
    setErrors(e)
    setFormError(null)
    if (Object.keys(e).length) {
      document.getElementById(Object.keys(e)[0])?.focus()
      return
    }
    if (step < STEPS.length - 1) { setDir('fwd'); setStep(step + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setBusy(true)
    try {
      const res = await api<SaveResult>('/licences/profile', { method: 'PUT', body: JSON.stringify(body()) })
      toast.success('Business profile saved', 'Your requirements were recalculated.')
      navigate('/app/licences/needs', { state: { saved: res } })
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) {
        const fe = Object.fromEntries(err.fields.map((f) => [f.field, f.message]))
        setErrors(fe)
        const stepOf: Record<string, number> = { setupStage: 0, legalStructure: 0, state: 1, district: 1, city: 1, pinCode: 1, premisesType: 1, sector: 2, businessType: 2, products: 2, activities: 3, employees: 4, annualTurnoverLakh: 5 }
        const first = err.fields.map((f) => stepOf[f.field]).find((s) => s !== undefined)
        if (first !== undefined) setStep(first)
        setFormError('Please correct the highlighted fields.')
      } else {
        toast.fromError(err, { what: 'save your business profile' })
      }
    } finally {
      setBusy(false)
    }
  }

  const fatal = fullPageError(loadErr)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  if (!opts) return <LoadingScreen inline label="Opening your business setup" sub="Loading the questions" />
  if (!canEdit) {
    return <div className="card empty"><p>Only the business owner or a compliance manager can change these answers.</p></div>
  }

  return (
    <div className="lic-setup">
      <div className="lic-setup-main">
      <nav className="lic-progress" aria-label="Setup progress">
        <div className="lic-progress-top">
          <span>Step {step + 1} of {STEPS.length}</span>
          <b>{STEPS[step]}</b>
          <span>{Math.round((step / STEPS.length) * 100)}% done</span>
        </div>
        <ol style={{ '--prog': step / (STEPS.length - 1) } as CSSProperties}>
          {STEPS.map((t, i) => (
            <li key={t} className={i < step ? 'done' : i === step ? 'now' : undefined}>
              <button type="button" disabled={i >= step || busy} onClick={() => { setDir('back'); setStep(i) }} aria-current={i === step ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${t}${i < step ? ' (done, go back)' : i === step ? ' (current)' : ''}`} title={t}>
                <span className="lic-progress-dot">{i < step ? <Check size={11} /> : i + 1}</span>
                <span className="lic-progress-t">{t}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <form className="card onboard-card lic-setup-card" onSubmit={next} noValidate>
        <span className="ob-ghost" aria-hidden="true">0{step + 1}</span>
        <p className="ob-eyebrow"><span className="ob-rule" aria-hidden="true" />Set up my business · step {step + 1} of {STEPS.length}</p>
        <h1 key={step}>{['How is the business set up?', 'Where is it?', 'What kind of business is it?', 'What does it do?', 'How many people work there?', 'How big is it?', 'Anything special?'][step]}</h1>
        {formError && <p className="form-error" role="alert"><CircleAlert size={16} /> {formError}</p>}

        <div key={step} className={`lic-step-anim ${dir}`}>
        {step === 0 && (
          <div className="form-stack">
            <ChoiceTiles id="setupStage" label="Where are you now?" value={str('setupStage')} onChange={set('setupStage')} error={errors.setupStage}
              options={[
                { value: 'planning', label: 'Planning to start', hint: 'Show what to get before opening', icon: <Rocket size={20} /> },
                { value: 'operating', label: 'Already running', hint: 'Check what you hold and what is due', icon: <Store size={20} /> },
              ]} />
            <Select id="legalStructure" label="Business structure" value={str('legalStructure')} onChange={set('legalStructure')} error={errors.legalStructure} options={LEGAL_STRUCTURE_OPTIONS}
              help="The same activity can need different registrations depending on the structure." />
          </div>
        )}

        {step === 1 && (
          <div className="form-grid">
            <Select id="state" label="State / UT" value={str('state')} onChange={set('state')} error={errors.state} options={STATES.map((s) => [s, s])} />
            <Text id="district" label={<>District <span className="muted">(optional)</span></>} value={str('district')} onChange={set('district')} maxLength={80} />
            <Text id="city" label="City or town" value={str('city')} onChange={set('city')} error={errors.city} maxLength={80} autoComplete="address-level2" />
            <Text id="pinCode" label="PIN code" placeholder="411001" value={str('pinCode')} onChange={(v) => set('pinCode')(v.replace(/\D/g, '').slice(0, 6))} error={errors.pinCode} inputMode="numeric" autoComplete="postal-code" />
            {stateCoverage && (
              <div className="span-2">
                {stateCoverage.coverage === 'NOT_COVERED'
                  ? <Notice tone="warning" title={`${stateCoverage.name} is not covered yet`}>We will show central registrations only. State and local requirements for {stateCoverage.name} have not been added, so check them with the state portal.</Notice>
                  : <Notice tone="info" title={`${stateCoverage.name}: partial coverage`}>{stateCoverage.note}</Notice>}
              </div>
            )}
            <ChoiceTiles id="premisesType" label="Premises" className="span-2 compact" value={str('premisesType')} onChange={set('premisesType')} error={errors.premisesType}
              options={[
                { value: 'owned', label: 'Owned', icon: <KeyRound size={18} /> },
                { value: 'rented', label: 'Rented', icon: <Building size={18} /> },
                { value: 'home', label: 'From home', icon: <Home size={18} /> },
                { value: 'shared', label: 'Shared / co-working', icon: <Users size={18} /> },
                { value: 'none', label: 'No premises yet', icon: <MapPin size={18} /> },
              ]} />
          </div>
        )}

        {step === 2 && (
          <div className="form-stack">
            <Select id="sector" label="Main sector" value={str('sector')} onChange={set('sector')} error={errors.sector} options={sectorOptions} />
            <ChoiceTiles id="businessType" label="Do you make, trade or serve?" value={str('businessType')} onChange={set('businessType')} error={errors.businessType}
              options={[
                { value: 'manufacturing', label: 'Manufacturing', hint: 'You make or process goods', icon: <Factory size={20} /> },
                { value: 'trading', label: 'Trading', hint: 'You buy and resell', icon: <Warehouse size={20} /> },
                { value: 'services', label: 'Services', hint: 'You do work for clients', icon: <Briefcase size={20} /> },
              ]} />
            <Text id="products" label={<>Main products or services <span className="muted">(optional)</span></>} value={str('products')} onChange={set('products')} maxLength={300} placeholder="For example: packaged snacks, interior design, mobile repairs" />
          </div>
        )}

        {step === 3 && (
          <div className="form-stack">
            <p className="help-banner"><Info size={16} /> Pick everything you do or plan to do. Activities decide sector licences such as FSSAI, drug licences or PESO. Your sector is listed first.</p>
            {groups.map((g) => (
              <fieldset key={g.code} className="field lic-acts">
                <legend>{g.name}</legend>
                <div className="checks">
                  {g.items.map((x) => {
                    const on = acts.includes(x.code)
                    return (
                      <label key={x.code} className={`chip-check${on ? ' on' : ''}`} title={x.hint ?? undefined}>
                        <input type="checkbox" checked={on} onChange={(e) => set('activities')(e.target.checked ? [...acts, x.code] : acts.filter((c) => c !== x.code))} />
                        {on && <Check size={14} />} {x.name}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            ))}
            {acts.length === 0 && <p className="muted">None picked. You can continue, but sector-specific licences will not be checked.</p>}
          </div>
        )}

        {step === 4 && (
          <div className="form-stack">
            <NumberStepper id="employees" label="People working in the business (including contract staff)" value={typeof a.employees === 'number' ? a.employees : 0} onChange={set('employees')} min={0} max={1000000} error={errors.employees} />
            <p className="help-banner"><Info size={16} /> Several labour registrations depend on head count, for example ESIC (10 or more persons, per ESIC). Use your best estimate if you are still hiring.</p>
          </div>
        )}

        {step === 5 && (
          <div className="form-stack">
            <Text id="annualTurnoverLakh" label={<>Expected or actual annual turnover, in ₹ lakh <span className="muted">(leave blank if unsure)</span></>} type="number" min={0} step="0.01" inputMode="decimal"
              value={a.annualTurnoverLakh === null || a.annualTurnoverLakh === undefined ? '' : String(a.annualTurnoverLakh)}
              onChange={(v) => set('annualTurnoverLakh')(v === '' ? null : v)} error={errors.annualTurnoverLakh} placeholder="e.g. 45" />
            <Tri id="gstRegistered" label="Is the business GST registered?" value={a.gstRegistered} onChange={set('gstRegistered')} />
            <p className="help-banner"><Info size={16} /> Leaving turnover blank is fine. Requirements that depend on it will show as Needs verification instead of guessing.</p>
          </div>
        )}

        {step === 6 && (
          <div className="form-stack lic-special">
            <Tri id="imports" label="Do you import goods or services?" value={a.imports} onChange={set('imports')} error={errors.imports} />
            <Tri id="exports" label="Do you export?" value={a.exports} onChange={set('exports')} error={errors.exports} />
            <Tri id="ecommerceSales" label="Do you sell online (marketplaces or your own store)?" value={a.ecommerceSales} onChange={set('ecommerceSales')} error={errors.ecommerceSales} />
            <Tri id="alcohol" label="Do you make, store, serve or sell alcohol?" value={a.alcohol} onChange={set('alcohol')} error={errors.alcohol} />
            <Tri id="hazardousMaterials" label="Do you store or handle hazardous materials?" help="Fuel, gas cylinders, chemicals, explosives." value={a.hazardousMaterials} onChange={set('hazardousMaterials')} error={errors.hazardousMaterials} />
            <Tri id="fleet" label="Do you run vehicles for the business?" help="Delivery vans, trucks, cabs." value={a.fleet} onChange={set('fleet')} error={errors.fleet} />
            <Tri id="highPowerLoad" strings label="Will you need a large electricity connection?" help="Heavy machinery, a transformer or a high-tension connection." value={a.highPowerLoad} onChange={set('highPowerLoad')} error={errors.highPowerLoad} />
            <Tri id="pollutionImpact" strings label="Do your operations cause emissions, effluent or waste?" value={a.pollutionImpact} onChange={set('pollutionImpact')} error={errors.pollutionImpact} />
            <Tri id="foreignInvestment" label="Does the business have foreign investment?" value={a.foreignInvestment} onChange={set('foreignInvestment')} error={errors.foreignInvestment} />
          </div>
        )}

        </div>

        <div className="onboard-actions">
          {step > 0 && <button type="button" className="btn btn-secondary" onClick={() => { setDir('back'); setStep(step - 1) }} disabled={busy}>Back</button>}
          <span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/app/licences')} disabled={busy}><XCircle size={16} /> Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>{busy ? 'Saving…' : step === STEPS.length - 1 ? 'Show my requirements' : 'Continue'}</button>
        </div>
      </form>
      </div>
      <LicenceRadar preview={preview} loading={previewing} />
    </div>
  )
}
