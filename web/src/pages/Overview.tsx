import { ArrowRight, Check, Gauge, ListTodo, SearchCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { useTitle } from '../components/hooks'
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
          <div className="stat-label"><Gauge size={16} /> Overall readiness</div>
          <div className="stat-value num">–<small>after your profile</small></div>
        </div>
        <div className="card">
          <div className="stat-label"><SearchCheck size={16} /> Gaps found</div>
          <div className="stat-value num">–</div>
        </div>
        <div className="card">
          <div className="stat-label"><ListTodo size={16} /> Open tasks</div>
          <div className="stat-value num">0</div>
        </div>
      </div>

      <section className="card" aria-labelledby="next-title">
        <h2 id="next-title" style={{ fontSize: '1.15rem' }}>Your path to a readiness score</h2>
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
