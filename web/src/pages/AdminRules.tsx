import { Check, ShieldCheck, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Badge, StatusBadge } from '../components/StatusBadge'
import { ErrorScreen, fullPageError } from '../components/ErrorScreen'
import { LoadError } from '../components/Feedback'
import { useTitle } from '../components/hooks'
import { api } from '../lib/api'
import { LoadingScreen } from '../components/LoadingScreen'

interface RuleRow {
  rule_id: number
  rule_code: string
  field: string
  operator: string
  value: unknown
  result: string
  reason_text: string
  version: string
  active: boolean
  framework: { code: string; name: string } | null
}

/** Admin view of the applicability rules (read-only for now; editing arrives in Semester 1, FR7). */
export function AdminRules() {
  useTitle('Rules library')
  const [rules, setRules] = useState<RuleRow[] | null>(null)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(() => {
    setError(null)
    setRules(null)
    api<RuleRow[]>('/admin/rules').then(setRules, setError)
  }, [])
  useEffect(load, [load])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Rules library</h1>
          <p>Each rule flags a framework when a profile field matches. Rules are data, so changing one needs no new release.</p>
        </div>
      </div>
      {!!error && <LoadError error={error} what="the rules" onRetry={load} />}
      <CaReviews />
      <h2 className="team-h2">Applicability rules</h2>
      {!rules && !error && <LoadingScreen inline label="Loading the rules" sub="Fetching applicability rules" />}
      {rules && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Condition</th>
                <th scope="col">Framework</th>
                <th scope="col">Result and reason</th>
                <th scope="col">Version</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.rule_id}>
                  <td><span className="code">{r.rule_code}</span>{!r.active && <span className="sub">Off</span>}</td>
                  <td><span className="code">{r.field} {r.operator} {JSON.stringify(r.value)}</span></td>
                  <td>{r.framework?.name ?? '—'}</td>
                  <td style={{ paddingTop: '0.6rem', paddingBottom: '0.6rem' }}>
                    <StatusBadge status={r.result} />
                    <span className="sub">{r.reason_text}</span>
                  </td>
                  <td><Badge>v{r.version}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

interface CaReview { user_id: string; name: string; org_name: string; membership_no: string; status: string; submitted_at: string }

/**
 * Consultants who submitted an ICAI membership number. The admin checks it by hand against
 * ICAI's own member lookup, then marks it verified or rejected. Needs 2FA if the admin has it on.
 */
function CaReviews() {
  const [rows, setRows] = useState<CaReview[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    api<CaReview[]>('/admin/ca-reviews').then(setRows, (e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  async function decide(userId: string, decision: 'verified' | 'rejected') {
    setBusy(userId)
    setError(null)
    try {
      await api(`/admin/ca-reviews/${userId}`, { method: 'POST', body: JSON.stringify({ decision }) })
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the decision.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby="ca-reviews-h" style={{ marginBottom: '2rem' }}>
      <h2 id="ca-reviews-h" className="team-h2"><ShieldCheck size={18} aria-hidden="true" /> CA verifications {rows && <span className="muted">{rows.length} waiting</span>}</h2>
      <p className="muted" style={{ marginTop: 0, fontSize: '0.9rem' }}>
        Check each membership number against ICAI's member records (name and number must match) before marking it verified.
        The badge only says the number was checked.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!rows && !error && <div className="skeleton" />}
      {rows && rows.length === 0 && <p className="muted">Nothing to review.</p>}
      {rows && rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th scope="col">Consultant</th><th scope="col">Business</th><th scope="col">ICAI no.</th><th scope="col">Submitted</th><th scope="col"><span className="sr-only">Decision</span></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id}>
                  <td>{r.name}</td>
                  <td>{r.org_name}</td>
                  <td><span className="code">{r.membership_no}</span></td>
                  <td>{new Date(r.submitted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="num">
                    <span className="ca-review-actions">
                      <button className="btn btn-ghost btn-sm" disabled={busy === r.user_id} onClick={() => void decide(r.user_id, 'verified')}><Check size={16} /> Verify</button>
                      <button className="btn btn-danger btn-sm" disabled={busy === r.user_id} onClick={() => void decide(r.user_id, 'rejected')}><X size={16} /> Reject</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
