import { Check, Gauge, ListTodo, SearchCheck } from 'lucide-react'
import { useAuth } from '../auth/context'
import { useTitle } from '../components/hooks'

/**
 * Landing page after sign-in. Becomes the readiness dashboard (FR13) on Sat 5 Dec;
 * until then it shows the demo flow so each finished step can be ticked off.
 */
const STEPS = [
  { label: 'Sign in with your role', sub: 'Owner, employee or admin access.', done: true },
  { label: 'Fill in your business profile', sub: 'Sector, size and how you handle data.', done: false },
  { label: 'See which frameworks may apply', sub: 'Each result shows its reason.', done: false },
  { label: 'Add proof for each requirement', sub: 'Upload documents and link them.', done: false },
  { label: 'Review gaps and your readiness score', sub: 'Weighted, with the formula shown.', done: false },
  { label: 'Turn gaps into tasks', sub: 'Assign an owner, due date and priority.', done: false },
]

export function Overview() {
  useTitle('Overview')
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0]

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Namaste, {firstName}</h1>
          <p>{me?.organization?.name ?? 'Your business'} is set up. Here's what comes next.</p>
        </div>
      </div>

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
          {STEPS.map((s, i) => (
            <li key={s.label} className={s.done ? 'done' : undefined}>
              <span className="dot">{s.done ? <Check size={14} /> : i + 1}</span>
              <span>
                {s.label}
                <span className="label-sub">{s.sub}</span>
              </span>
              {s.done ? <span className="badge badge-ok">Done</span> : <span className="chip-soon">Soon</span>}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
