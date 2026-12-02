import { BookOpen, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { HexPattern } from '../components/Honeycomb'
import { Badge } from '../components/StatusBadge'
import { useTitle } from '../components/hooks'
import { api, type FrameworkSummary } from '../lib/api'

const TYPE: Record<FrameworkSummary['type'], { label: string; tone: 'info' | 'ok' | 'review' }> = {
  LEGAL: { label: 'Legal obligation', tone: 'info' },
  VOLUNTARY: { label: 'Voluntary standard', tone: 'ok' },
  CHECKLIST: { label: 'Checklist', tone: 'review' },
}

export function Library() {
  useTitle('Frameworks')
  const [frameworks, setFrameworks] = useState<FrameworkSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    setFrameworks(null)
    api<FrameworkSummary[]>('/library/frameworks').then(setFrameworks, (e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Frameworks</h1>
          <p>The rulebooks BizGuard checks your business against. Each requirement links to its official source.</p>
        </div>
      </div>

      {error && (
        <div className="card" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <span>Couldn't load the frameworks. {error}</span>
          <button className="btn btn-secondary btn-sm" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      )}

      {!frameworks && !error && [0, 1, 2, 3].map((i) => <div className="skeleton" key={i} />)}

      {frameworks && frameworks.length === 0 && (
        <div className="card empty">
          <HexPattern />
          <div className="icon-tile"><BookOpen size={20} /></div>
          <p>The library is empty. Run <code>supabase/seed.sql</code> in the Supabase SQL editor to load the demo frameworks.</p>
        </div>
      )}

      {frameworks && frameworks.length > 0 && (
        <div className="table-wrap">
          <table className="table">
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
                    {f.placeholder && <span className="sub">Placeholder, not assessed yet</span>}
                  </td>
                  <td className="muted">{f.category}</td>
                  <td><Badge tone={TYPE[f.type].tone}>{TYPE[f.type].label}</Badge></td>
                  <td className="num">{f.requirement[0]?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
