import { Info } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { FieldError } from '../../components/AuthBits'
import { LoadError } from '../../components/Feedback'
import { LoadingScreen } from '../../components/LoadingScreen'
import { SchemeTabs } from '../../components/SchemeBits'
import { Checks, Select, YesNo } from '../../components/form/Fields'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { ApiError, api } from '../../lib/api'
import { toast } from '../../lib/feedback'

interface Answers {
  founderAge: number | null; founderEducation: string | null; firstGeneration: boolean | null; exServiceman: boolean | null
  pwdOwner: boolean | null; minorityOwner: boolean | null; areaType: string | null; projectCostLakh: number | null
  familyIncomeLakh: number | null; fundingPurpose: string[]; traditionalArtisan: boolean | null; priorGovtSubsidy: boolean | null
  womenLed: boolean | null; socialCategory: string | null; setupStage: string | null
}

const EDUCATION: [string, string][] = [
  ['none', 'No formal schooling'], ['below_8', 'Below Class 8'], ['class_8', 'Class 8 pass'], ['class_10', 'Class 10 pass'],
  ['class_12', 'Class 12 pass'], ['iti_diploma', 'ITI / diploma'], ['graduate', 'Graduate'], ['postgraduate', 'Postgraduate'],
]
const PURPOSES: [string, string][] = [
  ['new_unit', 'Start a new unit'], ['expansion', 'Expand'], ['working_capital', 'Working capital'], ['machinery', 'Machinery'],
  ['technology_upgrade', 'Technology upgrade'], ['export', 'Exports'], ['certification', 'Certification'], ['training', 'Training'], ['marketing', 'Marketing'],
]

const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v))

/**
 * The optional scheme questions. Every one can be skipped: a skipped question leaves the related
 * check as "Needs info", never as a fail. Answers are saved to the business profile.
 */
export function SchemeQuiz() {
  useTitle('Scheme eligibility questions')
  const navigate = useNavigate()
  const { me } = useAuth()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const [a, setA] = useState<Answers | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const load = useCallback(() => {
    setError(null)
    api<{ answers: Answers }>('/schemes/quiz').then((r) => setA(r.answers)).catch(setError)
  }, [])
  useEffect(load, [load])

  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [a])
  const keys = a ? (Object.keys(a) as (keyof Answers)[]) : []
  const answered = a ? keys.filter((k) => (Array.isArray(a[k]) ? (a[k] as string[]).length > 0 : a[k] !== null && a[k] !== '')).length : 0

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((cur) => (cur ? { ...cur, [k]: v } : cur))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!a) return
    const errs: Record<string, string> = {}
    if (a.founderAge !== null && (!Number.isInteger(a.founderAge) || a.founderAge < 14 || a.founderAge > 100)) errs.founderAge = 'Enter an age from 14 to 100'
    for (const k of ['projectCostLakh', 'familyIncomeLakh'] as const) if (a[k] !== null && (Number.isNaN(a[k]) || (a[k] as number) < 0)) errs[k] = 'Enter an amount in lakh, or leave it empty'
    setFieldErrors(errs)
    if (Object.keys(errs).length) { toast.kind('validation', 'Check the highlighted answers'); return }
    setBusy(true)
    try {
      await api('/schemes/quiz', { method: 'PUT', body: JSON.stringify(a) })
      toast.success('Answers saved', 'Scheme matches were updated.')
      navigate('/app/schemes')
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setFieldErrors(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
      toast.fromError(err, { what: 'save your answers' })
    } finally {
      setBusy(false)
    }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page sch-page">
      <div className="page-head">
        <div>
          <h1>Scheme eligibility questions</h1>
          <p>All optional. Each answer lets BizGuard settle more scheme checks. Skip anything you prefer not to share.</p>
        </div>
      </div>
      <SchemeTabs />
      {!!error && <LoadError error={error} what="your answers" onRetry={load} />}
      {!a && !error && <LoadingScreen inline label="Loading your answers" />}
      {a && !canEdit && <p className="sch-muted">Only owners and compliance managers can change these answers.</p>}
      {a && (
        <form className="sch-quiz" onSubmit={submit} noValidate>
          <fieldset className="card sch-block" disabled={!canEdit} data-reveal>
            <legend>About the founder</legend>
            <p className="sch-muted sch-legend-sub">Many schemes give a higher rate to women, SC/ST, first-generation and young founders.</p>
            <div className="sch-quiz-grid">
              <div className="field">
                <label htmlFor="q-age">Founder's age</label>
                <input id="q-age" type="number" inputMode="numeric" min={14} max={100} value={a.founderAge ?? ''} aria-invalid={!!fieldErrors.founderAge || undefined}
                  aria-describedby={fieldErrors.founderAge ? 'q-age-error' : undefined} onChange={(e) => set('founderAge', numOrNull(e.target.value))} />
                <FieldError id="q-age-error" msg={fieldErrors.founderAge} />
              </div>
              <Select id="q-edu" label="Highest education" value={a.founderEducation ?? ''} onChange={(v) => set('founderEducation', v || null)} options={EDUCATION} placeholder="Prefer not to say" />
            </div>
            <YesNo id="q-women" label="Is the business led or majority-owned by a woman?" value={a.womenLed} onChange={(v) => set('womenLed', v as boolean | null)} allowSkip />
            <Select id="q-social" label="Social category" value={a.socialCategory ?? ''} onChange={(v) => set('socialCategory', v || null)} placeholder="Prefer not to say"
              options={[['general', 'General'], ['sc', 'Scheduled Caste (SC)'], ['st', 'Scheduled Tribe (ST)'], ['obc', 'Other Backward Class (OBC)']]}
              help="Many schemes give SC/ST and OBC entrepreneurs a higher rate." />
            <YesNo id="q-first" label="First in the family to run a business?" value={a.firstGeneration} onChange={(v) => set('firstGeneration', v as boolean | null)} allowSkip />
            <div className="sch-quiz-grid">
              <YesNo id="q-ex" label="Ex-serviceman?" value={a.exServiceman} onChange={(v) => set('exServiceman', v as boolean | null)} allowSkip />
              <YesNo id="q-pwd" label="Person with disability?" value={a.pwdOwner} onChange={(v) => set('pwdOwner', v as boolean | null)} allowSkip />
              <YesNo id="q-min" label="From a notified minority community?" value={a.minorityOwner} onChange={(v) => set('minorityOwner', v as boolean | null)} allowSkip />
            </div>
          </fieldset>

          <fieldset className="card sch-block" disabled={!canEdit} data-reveal>
            <legend>About the business and the money you need</legend>
            <p className="sch-muted sch-legend-sub">Subsidies often depend on whether the unit is new, where it is, and what the money pays for.</p>
            <Select id="q-stage" label="Where are you now?" value={a.setupStage ?? ''} onChange={(v) => set('setupStage', v || null)} placeholder="Not answered"
              options={[['planning', 'Planning a new business'], ['operating', 'Already operating']]} help="Many subsidies are only for new units." />
            <Select id="q-area" label="Location" value={a.areaType ?? ''} onChange={(v) => set('areaType', v || null)} placeholder="Not answered"
              options={[['rural', 'Rural'], ['urban', 'Urban']]} help="Rural units often get a higher subsidy." />
            <div className="sch-quiz-grid">
              <div className="field">
                <label htmlFor="q-cost">Project cost or loan needed (₹ lakh)</label>
                <input id="q-cost" type="number" inputMode="decimal" min={0} step="0.5" value={a.projectCostLakh ?? ''} aria-invalid={!!fieldErrors.projectCostLakh || undefined} aria-describedby={fieldErrors.projectCostLakh ? 'q-cost-error' : undefined}
                  onChange={(e) => set('projectCostLakh', numOrNull(e.target.value))} />
                <p className="help">For example 8 for ₹8 lakh, 150 for ₹1.5 crore.</p>
                <FieldError id="q-cost-error" msg={fieldErrors.projectCostLakh} />
              </div>
              <div className="field">
                <label htmlFor="q-income">Family income per year (₹ lakh)</label>
                <input id="q-income" type="number" inputMode="decimal" min={0} step="0.5" value={a.familyIncomeLakh ?? ''} aria-invalid={!!fieldErrors.familyIncomeLakh || undefined} aria-describedby={fieldErrors.familyIncomeLakh ? 'q-income-error' : undefined}
                  onChange={(e) => set('familyIncomeLakh', numOrNull(e.target.value))} />
                <p className="help">Some state schemes have an income limit.</p>
                <FieldError id="q-income-error" msg={fieldErrors.familyIncomeLakh} />
              </div>
            </div>
            <Checks label="What is the money for?" options={PURPOSES} value={a.fundingPurpose} onChange={(v) => set('fundingPurpose', v)} />
            <YesNo id="q-artisan" label="Traditional artisan or craft business (for example carpenter, potter, weaver, tailor)?" value={a.traditionalArtisan} onChange={(v) => set('traditionalArtisan', v as boolean | null)} allowSkip />
            <YesNo id="q-prior" label="Have you already received a government subsidy for a business (for example PMEGP)?" value={a.priorGovtSubsidy} onChange={(v) => set('priorGovtSubsidy', v as boolean | null)} allowSkip />
          </fieldset>

          <p className="sch-note"><Info size={15} aria-hidden="true" /> Used only to match schemes. Your state, sector, MSME class and Udyam/GST status come from your business profile (<Link to="/app/licences/setup">Set up my business</Link>).</p>
          {canEdit && (
            <div className="sch-savebar">
              <div className="sch-savebar-p">
                <span><b>{answered}</b> of {keys.length} answered</span>
                <span className="sch-savebar-track" aria-hidden="true"><i style={{ width: `${keys.length ? (answered / keys.length) * 100 : 0}%` }} /></span>
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy}>Save and see matches</button>
            </div>
          )}
        </form>
      )}
    </div>
  )
}
