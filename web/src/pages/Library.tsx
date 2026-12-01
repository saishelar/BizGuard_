import { useEffect, useState } from 'react'
import { api, type FrameworkSummary } from '../lib/api'

const TYPE_LABEL: Record<FrameworkSummary['type'], string> = {
  LEGAL: 'Legal obligation',
  VOLUNTARY: 'Voluntary standard',
  CHECKLIST: 'Checklist',
}

export function Library() {
  const [frameworks, setFrameworks] = useState<FrameworkSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<FrameworkSummary[]>('/library/frameworks').then(setFrameworks, (e: Error) => setError(e.message))
  }, [])

  return (
    <section className="sheet">
      <h1>Standards library</h1>
      <p>The rulebooks BizGuard checks your business against. Each requirement links to its official source.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!frameworks && !error && <p>Loading the library…</p>}
      {frameworks && frameworks.length === 0 && (
        <p>The library is empty. Run <code>supabase/seed.sql</code> in the Supabase SQL editor to load the demo frameworks.</p>
      )}
      {frameworks && frameworks.length > 0 && (
        <table className="ledger">
          <thead>
            <tr>
              <th scope="col">Framework</th>
              <th scope="col">Area</th>
              <th scope="col">Type</th>
              <th scope="col" className="num">Requirements</th>
            </tr>
          </thead>
          <tbody>
            {frameworks.map((f) => (
              <tr key={f.framework_id}>
                <td>
                  {f.name}
                  {f.placeholder && <span className="tag"> (placeholder)</span>}
                </td>
                <td>{f.category}</td>
                <td>{TYPE_LABEL[f.type]}</td>
                <td className="num">{f.requirement[0]?.count ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
