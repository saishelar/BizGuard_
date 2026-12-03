import { ArrowRight, Building2, Factory, GitCompareArrows, Globe, Minus, Plus, RotateCcw, ShoppingBag, Truck, Users, UtensilsCrossed } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { LicenceDisclaimer, ResultBadge } from '../../components/LicenceBits'
import type { Preview } from '../../components/LicenceRadar'
import { LoadingScreen } from '../../components/LoadingScreen'
import { useTitle } from '../../components/hooks'
import { CountUp, useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { confirmDialog, toast } from '../../lib/feedback'
import { STATES } from '../../lib/india'
import { LEVEL_LABEL, RESULT_META, type LicenceResult } from '../../lib/licences'

type Answers = Record<string, unknown>
interface Options { activities: { code: string; sector_code: string; name: string }[]; jurisdictions: { name: string; coverage: string }[] }

const FLAGS: { key: string; label: string; icon: ReactNode }[] = [
  { key: 'imports', label: 'Import goods', icon: <Globe size={15} /> },
  { key: 'exports', label: 'Export', icon: <Globe size={15} /> },
  { key: 'ecommerceSales', label: 'Sell online', icon: <ShoppingBag size={15} /> },
  { key: 'fleet', label: 'Run vehicles', icon: <Truck size={15} /> },
  { key: 'hazardousMaterials', label: 'Store hazardous materials', icon: <Factory size={15} /> },
  { key: 'alcohol', label: 'Alcohol', icon: <UtensilsCrossed size={15} /> },
  { key: 'foreignInvestment', label: 'Foreign investment', icon: <Globe size={15} /> },
]

/** Drops anything the preview schema would refuse; missing answers count as unknown there. */
function clean(a: Answers): Answers {
  const out: Answers = {}
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === '') continue
    if (k === 'pinCode' && !/^[1-9][0-9]{5}$/.test(String(v))) continue
    if (k === 'city' && String(v).trim().length < 2) continue
    if (k === 'state' && !STATES.includes(String(v))) continue
    out[k] = v
  }
  return out
}

type Change = { code: string; name: string; level: string; before?: LicenceResult; after?: LicenceResult }

/**
 * Expansion planner: change a few answers ("what if we open in Karnataka?", "what if we start
 * selling food?") and compare against today's saved answers. Nothing is saved unless you choose to.
 */
export function LicencePlanner() {
  useTitle('Expansion planner')
  const navigate = useNavigate()
  const { me } = useAuth()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const [opts, setOpts] = useState<Options | null>(null)
  const [base, setBase] = useState<Answers | null>(null)
  const [plan, setPlan] = useState<Answers>({})
  const [complete, setComplete] = useState(false)
  const [before, setBefore] = useState<Preview | null>(null)
  const [after, setAfter] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [before, after])

  const load = () => {
    setError(null)
    Promise.all([api<Options>('/licences/options'), api<{ answers: Answers; completedAt: string | null }>('/licences/profile')]).then(([o, p]) => {
      setOpts(o); setBase(p.answers); setPlan(p.answers); setComplete(!!p.completedAt)
      return api<Preview>('/licences/preview', { method: 'POST', body: JSON.stringify(clean(p.answers)) }).then(setBefore)
    }).catch(setError)
  }
  useEffect(load, [])

  useEffect(() => {
    if (!base) return
    const t = setTimeout(() => {
      setBusy(true)
      api<Preview>('/licences/preview', { method: 'POST', body: JSON.stringify(clean(plan)) }).then(setAfter, () => undefined).finally(() => setBusy(false))
    }, 350)
    return () => clearTimeout(t)
  }, [plan, base])

  const changes = useMemo(() => {
    const b = new Map((before?.items ?? []).map((i) => [i.code, i]))
    const a = new Map((after?.items ?? []).map((i) => [i.code, i]))
    const added: Change[] = []; const removed: Change[] = []; const moved: Change[] = []
    for (const [code, x] of a) {
      const old = b.get(code)
      if (!old) added.push({ code, name: x.name, level: x.level, after: x.result })
      else if (old.result !== x.result) moved.push({ code, name: x.name, level: x.level, before: old.result, after: x.result })
    }
    for (const [code, x] of b) if (!a.has(code)) removed.push({ code, name: x.name, level: x.level, before: x.result })
    return { added, removed, moved }
  }, [before, after])

  const set = (k: string, v: unknown) => setPlan((p) => ({ ...p, [k]: v }))
  const acts = Array.isArray(plan.activities) ? (plan.activities as string[]) : []
  const toggleAct = (code: string) => set('activities', acts.includes(code) ? acts.filter((c) => c !== code) : [...acts, code])
  const dirty = JSON.stringify(plan) !== JSON.stringify(base)

  function preset(kind: string) {
    if (!base) return
    const p: Answers = { ...base }
    const a = Array.isArray(base.activities) ? [...(base.activities as string[])] : []
    if (kind === 'state') p.state = base.state === 'Karnataka' ? 'Maharashtra' : 'Karnataka'
    if (kind === 'food') { const food = opts?.activities.filter((x) => /food|restaurant|catering|bakery/i.test(x.name)).slice(0, 2).map((x) => x.code) ?? []; p.activities = [...new Set([...a, ...food])] }
    if (kind === 'hire') p.employees = Math.max(Number(base.employees ?? 0), 25)
    if (kind === 'export') { p.exports = true; p.imports = true }
    setPlan(p)
  }

  async function adopt() {
    const ok = await confirmDialog({ title: 'Make this your real business setup?', message: 'Your saved answers will be replaced with these, and your requirements will be recalculated. If the state changes, records for the old state are archived, not deleted.', confirmLabel: 'Save these answers' })
    if (!ok) return
    const body = { ...plan, district: plan.district ?? null, products: plan.products ?? null }
    try {
      const res = await api('/licences/profile', { method: 'PUT', body: JSON.stringify(body) })
      toast.success('Business setup updated')
      navigate('/app/licences/needs', { state: { saved: res } })
    } catch (err) { toast.fromError(err, { what: 'save these answers' }) }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  if (error) return <LoadError error={error} what="the planner" onRetry={load} />
  if (!opts || !base) return <LoadingScreen label="Opening the planner" sub="Loading your current answers" />
  if (!complete) {
    return (
      <div className="card empty"><p>Complete "Set up my business" first, so the planner has something to compare against.</p>
        {canEdit && <Link className="btn btn-primary btn-sm" to="/app/licences/setup">Set up my business <ArrowRight size={16} /></Link>}</div>
    )
  }

  const diff = (after?.total ?? 0) - (before?.total ?? 0)

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>Expansion planner</h1>
          <p>Try a change before you make it. BizGuard compares it with your saved answers and shows which requirements would come in or drop out. Nothing is saved.</p>
        </div>
        {dirty && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlan(base)}><RotateCcw size={16} /> Reset</button>}
      </div>

      <div className="lic-plan-presets" role="group" aria-label="Quick scenarios">
        <button type="button" className="lic-chip" onClick={() => preset('state')}><Building2 size={15} /> Open in {base.state === 'Karnataka' ? 'Maharashtra' : 'Karnataka'}</button>
        <button type="button" className="lic-chip" onClick={() => preset('food')}><UtensilsCrossed size={15} /> Start selling food</button>
        <button type="button" className="lic-chip" onClick={() => preset('hire')}><Users size={15} /> Grow to 25 people</button>
        <button type="button" className="lic-chip" onClick={() => preset('export')}><Globe size={15} /> Start importing and exporting</button>
      </div>

      <div className="lic-plan">
        <section className="card lic-panel lic-plan-controls" aria-labelledby="plan-h" data-reveal>
          <h2 id="plan-h" className="lic-side-h"><GitCompareArrows size={17} aria-hidden="true" /> Your scenario</h2>
          <div className="field">
            <label htmlFor="pl-state">State / UT</label>
            <select id="pl-state" value={String(plan.state ?? '')} onChange={(e) => set('state', e.target.value)}>
              {STATES.map((s) => <option key={s} value={s}>{s}{opts.jurisdictions.find((j) => j.name === s)?.coverage === 'NOT_COVERED' ? ' (central only)' : ''}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pl-emp">People working in the business</label>
            <div className="lic-plan-num">
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Fewer people" onClick={() => set('employees', Math.max(0, Number(plan.employees ?? 0) - 5))}><Minus size={15} /></button>
              <input id="pl-emp" type="number" min={0} value={Number(plan.employees ?? 0)} onChange={(e) => set('employees', Math.max(0, Number(e.target.value) || 0))} />
              <button type="button" className="btn btn-ghost btn-sm" aria-label="More people" onClick={() => set('employees', Number(plan.employees ?? 0) + 5)}><Plus size={15} /></button>
            </div>
          </div>
          <fieldset className="field">
            <legend>What changes</legend>
            <div className="checks">
              {FLAGS.map((f) => {
                const on = plan[f.key] === true
                return <button key={f.key} type="button" className={`lic-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => set(f.key, on ? false : true)}>{f.icon} {f.label}</button>
              })}
            </div>
          </fieldset>
          <details className="lic-plan-acts">
            <summary>Activities ({acts.length} chosen)</summary>
            <div className="checks">
              {opts.activities.map((x) => <button key={x.code} type="button" className={`lic-chip${acts.includes(x.code) ? ' on' : ''}`} aria-pressed={acts.includes(x.code)} onClick={() => toggleAct(x.code)}>{x.name}</button>)}
            </div>
          </details>
        </section>

        <section className={`lic-plan-result${busy ? ' busy' : ''}`} aria-live="polite" aria-labelledby="res-h">
          <div className="card lic-plan-score" data-reveal>
            <div><span>Today</span><CountUp value={before?.total ?? 0} className="lic-plan-n" /></div>
            <ArrowRight size={22} aria-hidden="true" />
            <div><span>With this change</span><CountUp value={after?.total ?? 0} className="lic-plan-n" /></div>
            <p id="res-h" className={diff > 0 ? 'up' : diff < 0 ? 'down' : undefined}>{!dirty ? 'Change something on the left to compare.' : diff === 0 ? 'Same number of requirements' : `${diff > 0 ? '+' : ''}${diff} requirement${Math.abs(diff) === 1 ? '' : 's'}`}</p>
          </div>
          {dirty && opts.jurisdictions.find((j) => j.name === plan.state)?.coverage === 'NOT_COVERED' && <Notice tone="warning" title={`${String(plan.state)} is not covered yet`}>Only central requirements are compared for this state.</Notice>}

          <ChangeList title="Would come in" tone="add" items={changes.added} empty="Nothing new." />
          <ChangeList title="Result would change" tone="move" items={changes.moved} empty="No changes in result." />
          <ChangeList title="Would no longer be indicated" tone="drop" items={changes.removed} empty="Nothing drops out." />

          {dirty && canEdit && (
            <div className="lic-plan-adopt" data-reveal>
              <p>Going ahead with this? Saving updates your real answers and recalculates everything.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void adopt()}>Make this my setup</button>
            </div>
          )}
        </section>
      </div>
      <LicenceDisclaimer />
    </div>
  )
}

function ChangeList({ title, tone, items, empty }: { title: string; tone: 'add' | 'move' | 'drop'; items: Change[]; empty: string }) {
  return (
    <section className={`card lic-panel lic-plan-list ${tone}`} data-reveal>
      <h3>{title} <span className="lic-stage-n">{items.length}</span></h3>
      {items.length === 0 ? <p className="muted">{empty}</p> : (
        <ul>
          {items.map((c) => (
            <li key={c.code} className="lic-pop">
              <Link to={`/app/licences/r/${c.code}`}>{c.name}</Link>
              <small>{LEVEL_LABEL[c.level as keyof typeof LEVEL_LABEL] ?? c.level}</small>
              <span className="grow" />
              {c.before && c.after ? <span className="lic-plan-move">{RESULT_META[c.before].label} → <ResultBadge result={c.after} /></span> : <ResultBadge result={(c.after ?? c.before)!} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
