import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { supabaseConfigured } from '../lib/supabase'
import { Logo } from './Brand'
import { Honeycomb } from './Honeycomb'

const FLOW = ['Describe your business', 'See what may apply, and why', 'Attach the proof you hold', 'Fix the biggest gaps first']

/** Sign-in and registration: honeycomb panel on the left, the form on the right. */
export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="entry">
      <section className="entry-art">
        <Honeycomb chips={false} />
        <div>
          <Logo />
          <h2>Know what applies. <span className="hl">Prove you're ready.</span></h2>
          <ol aria-label="How BizGuard works">
            {FLOW.map((s, i) => (
              <li key={s}><span>{i + 1}</span>{s}</li>
            ))}
          </ol>
        </div>
        <small>Built for Indian MSMEs. BizGuard assesses readiness; it does not certify compliance.</small>
      </section>
      <section className="entry-form">
        <div className="inner">
          {!supabaseConfigured && (
            <p className="notice warn" role="status">
              <TriangleAlert size={16} />
              <span>Supabase is not configured yet. Copy <code>web/.env.example</code> to <code>web/.env.local</code> and add your project URL and anon key.</span>
            </p>
          )}
          {children}
        </div>
      </section>
    </div>
  )
}
