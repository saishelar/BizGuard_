import { ArrowRight, ChevronRight, Search } from 'lucide-react'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { ExpiryBadge, LicenceDisclaimer, LifecycleBadge } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { fmtDate, LEVEL_LABEL, STATUS_LABEL } from '../../lib/licences'
import { useOverview } from './LicencesHome'

type Sort = 'expiry' | 'name' | 'updated'

/** The licences and registrations this business tracks: numbers, dates, documents and status. */
export function LicenceRegister() {
  useTitle('Licence register')
  const { data, error, load } = useOverview()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('ALL')
  const [when, setWhen] = useState('ALL')
  const [sort, setSort] = useState<Sort>('expiry')

  const tracked = (data?.items ?? []).filter((i) => i.instance)
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    const list = tracked.filter((i) => {
      const inst = i.instance!
      if (status !== 'ALL' && inst.status !== status) return false
      if (when === 'EXPIRING' && !['CRITICAL', 'DUE_SOON', 'UPCOMING'].includes(inst.expiry.state)) return false
      if (when === 'EXPIRED' && inst.expiry.state !== 'EXPIRED') return false
      if (when === 'NODATE' && inst.expiry.state !== 'NO_DATE') return false
      return !t || `${i.name} ${i.authority?.name ?? ''} ${inst.licenceNumber ?? ''} ${inst.applicationNo ?? ''}`.toLowerCase().includes(t)
    })
    return list.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'updated') return b.instance!.updatedAt.localeCompare(a.instance!.updatedAt)
      return (a.instance!.expiresOn ?? '9999').localeCompare(b.instance!.expiresOn ?? '9999')
    })
  }, [tracked, q, status, when, sort])
  const statuses = [...new Set(tracked.map((i) => i.instance!.status))]

  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [data, rows.length, q, status, when, sort])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>Licence register</h1>
          <p>Every licence and registration you track, with numbers, expiry dates and document progress.</p>
        </div>
        <Link className="btn btn-secondary btn-sm" to="/app/licences/needs">Add from what you need <ArrowRight size={16} /></Link>
      </div>

      {!!error && <LoadError error={error} what="your licence register" onRetry={load} />}
      {!data && !error && <div className="skeleton ap-skel" />}

      {data && tracked.length === 0 && (
        <div className="card empty">
          <HexPattern />
          <p>Nothing in your register yet. Open "What do I need?" and choose Track on the licences you hold or plan to apply for.</p>
          <Link className="btn btn-primary btn-sm" to={data.profileComplete ? '/app/licences/needs' : '/app/licences/setup'}>{data.profileComplete ? 'What do I need?' : 'Set up my business'} <ArrowRight size={16} /></Link>
        </div>
      )}

      {data && tracked.length > 0 && (
        <>
          <div className="lic-toolbar" role="search">
            <label className="lic-search grow">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search the register</span>
              <input type="search" placeholder="Search name, authority or number" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="lic-tools">
              <label className="lic-select"><span className="sr-only">Status</span>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="ALL">All statuses</option>
                  {statuses.map((s) => <option key={s} value={s}>{STATUS_LABEL[s] ?? s}</option>)}
                </select>
              </label>
              <label className="lic-select"><span className="sr-only">Renewal date</span>
                <select value={when} onChange={(e) => setWhen(e.target.value)}>
                  <option value="ALL">Any renewal date</option>
                  <option value="EXPIRING">Expiring within 90 days</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="NODATE">No expiry date</option>
                </select>
              </label>
              <label className="lic-select"><span className="sr-only">Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="expiry">Sort: expiry date</option>
                  <option value="name">Sort: name</option>
                  <option value="updated">Sort: recently updated</option>
                </select>
              </label>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table lic-table">
              <caption className="sr-only">Tracked licences and registrations</caption>
              <thead>
                <tr>
                  <th scope="col">Licence / registration</th>
                  <th scope="col">Status</th>
                  <th scope="col">Number</th>
                  <th scope="col">Expiry</th>
                  <th scope="col">Documents</th>
                  <th scope="col"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const inst = i.instance!
                  return (
                    <tr key={i.code} data-reveal>
                      <td><Link to={`/app/licences/r/${i.code}`} className="lic-row-name">{i.name}</Link><span className="sub">{i.authority?.name ?? '–'} · {LEVEL_LABEL[i.level]}{i.outOfArea && ' · outside your current state'}</span></td>
                      <td><LifecycleBadge status={inst.status} /></td>
                      <td className="muted">{inst.licenceNumber ?? inst.applicationNo ?? '–'}</td>
                      <td>{inst.expiresOn ? <><span className="lic-date">{fmtDate(inst.expiresOn)}</span><ExpiryBadge state={inst.expiry.state} daysLeft={inst.expiry.daysLeft} /><Runway daysLeft={inst.expiry.daysLeft} state={inst.expiry.state} /></> : <span className="muted">–</span>}</td>
                      <td>{inst.docsRequired > 0 ? `${inst.docsDone} / ${inst.docsRequired}` : inst.docsLinked > 0 ? `${inst.docsLinked} uploaded` : <span className="muted">–</span>}</td>
                      <td><Link to={`/app/licences/r/${i.code}`} className="small-link" aria-label={`Open ${i.name}`}>Open <ChevronRight size={14} /></Link></td>
                    </tr>
                  )
                })}
                {rows.length === 0 && <tr><td colSpan={6} className="muted">No licences match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <LicenceDisclaimer />
        </>
      )}
    </div>
  )
}

/** A short bar showing how much of the coming year is left before expiry. */
function Runway({ daysLeft, state }: { daysLeft: number | null; state: string }) {
  if (daysLeft === null) return null
  const pct = Math.max(0, Math.min(1, daysLeft / 365))
  return <span className={`lic-runway s-${state.toLowerCase()}`} aria-hidden="true"><i style={{ '--w': pct } as CSSProperties} /></span>
}
