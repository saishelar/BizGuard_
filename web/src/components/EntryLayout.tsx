import type { ReactNode } from 'react'
import { supabaseConfigured } from '../lib/supabase'

/** Sign-in and registration: the red ledger cover on the left, the form on a white page. */
export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="entry">
      <section className="cover">
        <div>
          <div className="brand">BizGuard</div>
          <h1>Know what applies. Prove you are ready.</h1>
          <ol aria-label="How BizGuard works">
            <li>Describe your business</li>
            <li>See which rules may apply, and why</li>
            <li>Upload proof against each requirement</li>
            <li>Fix the biggest gaps first</li>
          </ol>
        </div>
        <small>For Indian MSMEs. BizGuard assesses readiness; it does not certify compliance.</small>
      </section>
      <section className="entry-form">
        <div>
          {!supabaseConfigured && (
            <p className="config-warning">
              Supabase is not configured. Copy <code>web/.env.example</code> to <code>web/.env.local</code> and add your
              project URL and anon key.
            </p>
          )}
          {children}
        </div>
      </section>
    </div>
  )
}
