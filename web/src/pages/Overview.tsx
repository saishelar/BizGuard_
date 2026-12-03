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
 * Landing page after sign-in: what may apply, the path from profile to readiness score, and live
 * numbers for proof, gaps and open tasks.
 */
interface EvidenceSummary { overall: { score: number | null }; frameworks: { items: { requirementId: number; status: string }[] }[] }
interface TaskSummary { status: string; requirementId: number | null }

const STEPS: { label: string; sub: string; to?: string; cta?: string }[] = [
  { label: 'Sign in with your role', sub: 'Owner, employee or admin access.' },
  { label: 'Fill in your business profile', sub: 'Sector, size and how you handle data.', to: '/app/onboarding' },
  { label: 'See which frameworks may apply', sub: 'Each result shows its reason.', to: '/app/applicability' },
  { label: 'Add proof for each requirement', sub: 'Upload documents and link them.', to: '/app/evidence', cta: 'Add proof' },
  { label: 'Review gaps and your readiness score', sub: 'Weighted, with the formula shown.', to: '/app/evidence', cta: 'See score' },
  { label: 'Turn gaps into tasks', sub: 'Assign an owner, due date and priority.', to: '/app/evidence', cta: 'Create tasks' },
]

export function Overview() {
  useTitle('Overview')
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0]
  const profileDone = !!me?.onboarding.complete
  const isAdmin = me?.user.role === 'ADMIN'

  // Business users see their applicability results; admins see the shared library.
  const [results, setResults] = useState<ApplicabilityResponse | null>(null)
  const [library, setLibrary] = useState<FrameworkSummary[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [evidence, setEvidence] = useState<EvidenceSummary | null>(null)
  const [tasks, setTasks] = useState<TaskSummary[] | null>(null)
  useEffect(() => {
    if (isAdmin) { api<FrameworkSummary[]>('/library/frameworks').then(setLibrary, () => setLibrary([])); return }
    if (profileDone) {
      api<ApplicabilityResponse>('/applicability').then(setResults, () => { setResults(null); setFailed(true) })
      api<EvidenceSummary>('/evidence').then(setEvidence, () => setEvidence(null))
      api<{ tasks: TaskSummary[] }>('/tasks').then((r) => setTasks(r.tasks), () => setTasks([]))
    }
  }, [isAdmin, profileDone])

  // Live progress from evidence and tasks.
  const items = evidence?.frameworks.flatMap((f) => f.items) ?? []
  const withProof = items.filter((i) => i.status !== 'MISSING' && i.status !== 'EXPIRED').length
  const gapCount = items.filter((i) => i.status !== 'VERIFIED' && i.status !== 'SUBMITTED').length
  const openTasks = (tasks ?? []).filter((t) => t.status !== 'DONE').length
  // Gaps match the Evidence page: missing, partial or expired proof.
  const tasked = new Set((tasks ?? []).filter((t) => t.requirementId && t.status !== 'DONE').map((t) => t.requirementId))
  const gaps = items.filter((i) => i.status === 'MISSING' || i.status === 'PARTIAL' || i.status === 'EXPIRED')
  const untasked = gaps.filter((i) => !tasked.has(i.requirementId)).length
  const score = evidence?.overall.score ?? null
  const state = (i: number): 'done' | 'ready' | 'soon' => {
    if (i === 0) return 'done'
    if (i === 1) return profileDone ? 'done' : 'ready'
    if (!profileDone) return 'soon'
    if (i === 2) return results ? 'done' : 'ready'
    if (i === 3) return withProof > 0 ? 'done' : 'ready'
    if (i === 4) return withProof > 0 && score !== null ? 'done' : 'ready'
    return items.length > 0 && untasked === 0 ? 'done' : 'ready'
  }
  const done = STEPS.filter((_, i) => state(i) === 'done').length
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
          <Meter value={withProof} max={Math.max(items.length, 1)} label="Requirements with proof linked"
            note={items.length ? `${withProof} of ${items.length}. ${score === null ? 'Your readiness score appears once you link evidence.' : `Readiness ${score}%.`}` : 'Shows once your results are in.'} />
        </div>
        <Link className="card ov-stat" to="/app/evidence">
          <div className="stat-label"><SearchCheck size={16} /> Gaps found</div>
          <div className="stat-value num">{evidence ? gapCount : '–'}<small>{evidence ? 'requirements still need proof' : 'after evidence'}</small></div>
        </Link>
        <Link className="card ov-stat" to="/app/tasks">
          <div className="stat-label"><ListTodo size={16} /> Open tasks</div>
          <div className="stat-value num">{tasks ? openTasks : '–'}</div>
        </Link>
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
                {st === 'ready' && s.to && <Link className="btn btn-ghost btn-sm" to={s.to}>{s.cta ?? (i === 2 ? 'View results' : 'Continue')} <ArrowRight size={15} /></Link>}
                {st === 'soon' && <span className="chip-soon">Soon</span>}
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
