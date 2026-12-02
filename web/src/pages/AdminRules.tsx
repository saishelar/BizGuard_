import { RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Badge, StatusBadge } from '../components/StatusBadge'
import { useTitle } from '../components/hooks'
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

/** Admin view of the applicability rules (read-only for now; editing arrives in Semester 1, FR7). */
export function AdminRules() {
  useTitle('Rules library')
  const [rules, setRules] = useState<RuleRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    setRules(null)
    api<RuleRow[]>('/admin/rules').then(setRules, (e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Rules library</h1>
          <p>Each rule flags a framework when a profile field matches. Rules are data, so changing one needs no new release.</p>
        </div>
      </div>
      {error && (
        <div className="card" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <span>Couldn't load the rules. {error}</span>
          <button className="btn btn-secondary btn-sm" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      )}
      {!rules && !error && [0, 1, 2].map((i) => <div className="skeleton" key={i} />)}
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
