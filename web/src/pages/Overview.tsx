import { ArrowRight, Check, ListTodo, SearchCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { CHART, Meter, RankedBars, SegmentedBar } from '../components/charts'
import { useTitle } from '../components/hooks'
import { LoadingScreen } from '../components/LoadingScreen'
import { api, type FrameworkSummary } from '../lib/api'
import { LIKELY, requirementRows, resultParts, type ApplicabilityResponse } from '../lib/applicability'
import { PILLARS, visibleItems } from '../lib/pillars'

/**
 * Landing page after sign-in. Becomes the readiness dashboard (FR13) on Sat 5 Dec;
 * until then it shows the demo flow so each finished step can be ticked off.
 */
const STEPS = [
  { label: 'Sign in with your role', sub: 'Owner, employee or admin access.' },
  { label: 'Fill in your business profile', sub: 'Sector, size and how you handle data.', to: '/app/onboarding' },
  { label: 'See which frameworks may apply', sub: 'Each result shows its reason.', to: '/app/applicability' },
  { label: 'Add proof for each requirement', sub: 'Upload documents and link them.' },
  { label: 'Review gaps and your readiness score', sub: 'Weighted, with the formula shown.' },
  { label: 'Turn gaps into tasks', sub: 'Assign an owner, due date and priority.' },
]

export function Overview() {
  useTitle('Overview')
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0]
  const profileDone = !!me?.onboarding.complete
  // Steps 1-3 are live; 3 is ready as soon as the profile is complete.
  const state = (i: number): 'done' | 'ready' | 'soon' => i === 0 || (i === 1 && profileDone) ? 'done' : (i === 1 || (i === 2 && profileDone)) ? 'ready' : 'soon'
  const isAdmin = me?.user.role === 'ADMIN'
  const done = STEPS.filter((_, i) => state(i) === 'done').length

  // Business users see their applicability results; admins see the shared library.
  const [results, setResults] = useState<ApplicabilityResponse | null>(null)
  const [library, setLibrary] = useState<FrameworkSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (isAdmin) { api<FrameworkSummary[]>('/library/frameworks').then(setLibrary, () => setLibrary([])); return }
    if (profileDone) api<ApplicabilityResponse>('/applicability').then(setResults, () => { setResults(null); setFailed(true) })
  }, [isAdmin, profileDone])
  const waiting = isAdmin ? library === null : profileDone && results === null && !failed

  const flagged = results?.results.filter((r) => r.label !== 'NOT_APPLICABLE') ?? []
  const reqTotal = flagged.reduce((n, r) => n + r.requirementCount, 0)
  const likely = results?.results.filter((r) => LIKELY.includes(r.label)).length ?? 0

  if (waiting) return <LoadingScreen inline label={`Namaste, ${firstName}`} sub="Preparing your overview" />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Namaste, {firstName}</h1>
          <p>{me?.organization?.name ?? 'Your business'} is set up. Here's what comes next.</p>
        </div>
        {profileDone && me?.user.role !== 'ADMIN' && (
          <Link className="btn btn-primary btn-sm" to="/app/applicability">See what may apply <ArrowRight size={16} /></Link>
        )}
      </div>

      {results && results.profileComplete && (
        <div className="ch-grid">
          <section className="card ch-card" aria-labelledby="ov-split">
            <div className="ch-card-head">
              <div><h2 id="ov-split">What may apply</h2><p>{results.results.length} frameworks checked against your profile.</p></div>
              <Link to="/app/applicability">See the reasons <ArrowRight size={14} /></Link>
            </div>
            <div className="ch-hero"><b>{likely}</b><span>likely to matter for your business</span></div>
            <SegmentedBar parts={resultParts(results.results)} unit="framework" label="Applicability results" />
          </section>
          <section className="card ch-card" aria-labelledby="ov-reqs">
            <div className="ch-card-head">
              <div><h2 id="ov-reqs">Requirements to check</h2><p>{reqTotal} across {flagged.length} frameworks.</p></div>
              <Link to="/app/library">Frameworks <ArrowRight size={14} /></Link>
            </div>
            <RankedBars rows={requirementRows(results.results)} empty="No framework is flagged yet." />
          </section>
        </div>
      )}

      {isAdmin && library && library.length > 0 && (
        <div className="ch-grid">
          <section className="card ch-card" aria-labelledby="ov-lib">
            <div className="ch-card-head"><div><h2 id="ov-lib">Rules library</h2><p>Requirements per framework.</p></div><Link to="/app/library">Open <ArrowRight size={14} /></Link></div>
            <RankedBars rows={[...library].sort((a, b) => (b.requirement[0]?.count ?? 0) - (a.requirement[0]?.count ?? 0)).map((f) => ({ label: f.name, value: f.requirement[0]?.count ?? 0, muted: f.placeholder, sub: f.placeholder ? 'Placeholder' : undefined }))} />
          </section>
          <section className="card ch-card" aria-labelledby="ov-types">
            <div className="ch-card-head"><div><h2 id="ov-types">Framework types</h2><p>{library.length} in the library.</p></div></div>
            <SegmentedBar unit="framework" label="Framework types" parts={[
              { label: 'Legal obligation', value: library.filter((f) => f.type === 'LEGAL').length, color: CHART.purple },
              { label: 'Voluntary standard', value: library.filter((f) => f.type === 'VOLUNTARY').length, color: CHART.green },
              { label: 'Checklist', value: library.filter((f) => f.type === 'CHECKLIST').length, color: CHART.amber },
            ]} />
          </section>
        </div>
      )}

      <section className="grid-3 pillars" aria-label="Main features" style={{ marginBottom: '1rem' }}>
        {PILLARS.map((p) => {
          const items = me ? visibleItems(p, me.user.role) : []
          const live = items.filter((i) => i.to)
          const Icon = p.icon
          return (
            <article key={p.key} className="card pillar">
              <span className="pillar-icon"><Icon size={20} /></span>
              <h2>{p.title}</h2>
              <p>{p.blurb}</p>
              <ul>
                {items.map((i) => (
                  <li key={i.label}>
                    {i.to ? <Link to={i.to}>{i.label} <ArrowRight size={14} /></Link> : <span className="muted">{i.label}</span>}
                    {!i.to && <span className="chip-soon">Soon</span>}
                  </li>
                ))}
              </ul>
              {live.length === 0 && <span className="badge badge-neutral pillar-note">Coming in Semester 2</span>}
            </article>
          )
        })}
      </section>

      <div className="grid-3" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <Meter value={0} max={Math.max(reqTotal, 1)} label="Requirements with proof linked"
            note={reqTotal ? `0 of ${reqTotal} so far. Your readiness score appears once you link evidence.` : 'Shows once your results are in.'} />
        </div>
        <div className="card">
          <div className="stat-label"><SearchCheck size={16} /> Gaps found</div>
          <div className="stat-value num">–<small>after evidence</small></div>
        </div>
        <div className="card">
          <div className="stat-label"><ListTodo size={16} /> Open tasks</div>
          <div className="stat-value num">0</div>
        </div>
      </div>

      <section className="card" aria-labelledby="next-title">
        <div className="ch-card-head" style={{ marginBottom: '0.75rem' }}>
          <h2 id="next-title" style={{ fontSize: '1.15rem' }}>Your path to a readiness score</h2>
          <span className="muted" style={{ fontSize: '0.88rem' }}>{done} of {STEPS.length} steps done</span>
        </div>
        <Meter value={done} max={STEPS.length} label="Setup progress" />
        <ol className="checklist">
          {STEPS.map((s, i) => {
            const st = state(i)
            return (
              <li key={s.label} className={st === 'done' ? 'done' : undefined}>
                <span className="dot">{st === 'done' ? <Check size={14} /> : i + 1}</span>
                <span>
                  {s.label}
                  <span className="label-sub">{s.sub}</span>
                </span>
                {st === 'done' && <span className="badge badge-ok">Done</span>}
                {st === 'ready' && s.to && <Link className="btn btn-ghost btn-sm" to={s.to}>{i === 2 ? 'View results' : 'Continue'} <ArrowRight size={15} /></Link>}
                {st === 'soon' && <span className="chip-soon">Soon</span>}
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
