import { useAuth } from '../auth/context'

/**
 * Landing page after sign-in. Becomes the readiness dashboard (FR13) on Sat 5 Dec;
 * until then it shows the demo flow so each finished step can be ticked off.
 */
const STEPS = [
  { label: 'Sign in with your role', done: true },
  { label: 'Fill in your business profile', done: false },
  { label: 'See which frameworks may apply, with reasons', done: false },
  { label: 'Upload documents as proof for each requirement', done: false },
  { label: 'Review gaps and your readiness score', done: false },
  { label: 'Turn gaps into tasks', done: false },
]

export function Overview() {
  const { me } = useAuth()
  const firstName = me?.user.name.split(' ')[0]

  return (
    <section className="sheet">
      <h1>Namaste, {firstName}</h1>
      <p>
        {me?.organization?.name ?? 'Your business'} is set up. Work through these steps to see what applies to you and
        what proof is still missing.
      </p>
      <ol className="next-steps">
        {STEPS.map((s) => (
          <li key={s.label} className={s.done ? 'done' : undefined}>
            {s.label}
            {s.done && <span className="tag"> (done)</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}
