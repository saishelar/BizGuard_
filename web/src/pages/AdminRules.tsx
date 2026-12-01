import { useEffect, useState } from 'react'
import { api } from '../lib/api'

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

const RESULT_LABEL: Record<string, string> = {
  APPLICABLE: 'Applicable',
  POTENTIALLY_APPLICABLE: 'Potentially applicable',
  NEEDS_REVIEW: 'Needs review',
  NOT_APPLICABLE: 'Not applicable',
}

/** Admin view of the applicability rules (read-only for now; editing arrives in Semester 1, FR7). */
export function AdminRules() {
  const [rules, setRules] = useState<RuleRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<RuleRow[]>('/admin/rules').then(setRules, (e: Error) => setError(e.message))
  }, [])

  return (
    <section className="sheet">
      <h1>Rules library</h1>
      <p>Each rule flags a framework when a business profile field matches. Rules are data, so changing them needs no new release.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {rules && (
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">If profile field</th>
              <th scope="col">Framework</th>
              <th scope="col">Result</th>
              <th scope="col">Version</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.rule_id}>
                <td>{r.rule_code}{!r.active && <span className="tag"> (off)</span>}</td>
                <td>{r.field} {r.operator} {JSON.stringify(r.value)}</td>
                <td>{r.framework?.name ?? '—'}</td>
                <td title={r.reason_text}>{RESULT_LABEL[r.result] ?? r.result}</td>
                <td>{r.version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
