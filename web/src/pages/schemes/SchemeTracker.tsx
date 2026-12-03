import { CalendarClock, ExternalLink, FileText, Landmark } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { LoadingScreen } from '../../components/LoadingScreen'
import { OpenBadge, SchemeDisclaimer, SchemeTabs, StageSteps } from '../../components/SchemeBits'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { fmtDate } from '../../lib/licences'
import { TRACKER_LABEL, TRACKER_ORDER, type TrackerItem, type TrackerStatus } from '../../lib/schemes'

/** My applications: every saved scheme with its stage, documents ready and next date. */
export function SchemeTracker() {
  useTitle('My scheme applications')
  const [items, setItems] = useState<TrackerItem[] | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [filter, setFilter] = useState<TrackerStatus | 'ALL'>('ALL')

  const load = useCallback(() => {
    setError(null)
    api<{ items: TrackerItem[] }>('/schemes/tracker').then((r) => setItems(r.items)).catch(setError)
  }, [])
  useEffect(load, [load])

  const shown = useMemo(() => (items ?? []).filter((i) => filter === 'ALL' || i.status === filter), [items, filter])
  const upcoming = useMemo(() => (items ?? []).filter((i) => i.nextDate && !['SANCTIONED', 'REJECTED', 'WITHDRAWN'].includes(i.status)).sort((a, b) => (a.nextDate ?? '').localeCompare(b.nextDate ?? '')).slice(0, 4), [items])
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [items, filter])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page sch-page">
      <div className="page-head">
        <div>
          <h1>My scheme applications</h1>
          <p>Schemes you saved, where each one stands, and what is due next.</p>
        </div>
        <Link className="btn btn-secondary btn-sm" to="/app/licences/calendar"><CalendarClock size={16} /> Calendar</Link>
      </div>
      <SchemeTabs />

      {!!error && <LoadError error={error} what="your applications" onRetry={load} />}
      {!items && !error && <LoadingScreen inline label="Loading your applications" />}

      {items && items.length === 0 && (
        <div className="card empty">
          <HexPattern />
          <p>No schemes saved yet. Open a scheme and choose Save to track documents, dates and your application.</p>
          <Link className="btn btn-primary btn-sm" to="/app/schemes">Find schemes</Link>
        </div>
      )}

      {items && items.length > 0 && (
        <>
          {upcoming.length > 0 && (
            <section className="sch-upcoming" aria-labelledby="sch-up-h">
              <h2 id="sch-up-h">Coming up</h2>
              <ul>
                {upcoming.map((i) => {
                  const d = new Date(`${i.nextDate}T00:00:00`)
                  return (
                    <li key={i.id} data-reveal>
                      <Link to={`/app/schemes/s/${i.schemeCode}`}>
                        <span className="sch-date" aria-hidden="true"><b>{d.getDate()}</b>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                        <span><strong>{i.nextDateLabel ?? 'Next date'}</strong><small>{i.shortName ?? i.name}, {fmtDate(i.nextDate)}</small></span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          <div className="lic-toolbar">
            <div className="lic-chips" role="group" aria-label="Filter by status">
              {(['ALL', ...TRACKER_ORDER] as const).map((f) => {
                const n = f === 'ALL' ? items.length : items.filter((i) => i.status === f).length
                if (f !== 'ALL' && n === 0) return null
                return (
                  <button key={f} type="button" className={`lic-chip${filter === f ? ' on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                    {f === 'ALL' ? 'All' : TRACKER_LABEL[f]} <span>{n}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <ul className="sch-apps">
            {shown.map((i) => (
              <li key={i.id} className="sch-app" data-reveal>
                <div className="sch-app-name">
                  <span className="sch-level">{i.level === 'CENTRAL' ? 'Central' : i.jurisdiction}</span>
                  <h3><Link className="sch-card-link" to={`/app/schemes/s/${i.schemeCode}`}>{i.shortName ?? i.name}</Link></h3>
                  {i.shortName && <small>{i.name}</small>}
                  <OpenBadge status={i.openStatus} />
                </div>
                <StageSteps status={i.status} compact />
                <div className="sch-app-facts">
                  {i.docsTotal > 0 && (
                    <p className="sch-progress"><span style={{ width: `${Math.round((i.docsReady / i.docsTotal) * 100)}%` }} /><b><FileText size={13} aria-hidden="true" /> {i.docsReady} of {i.docsTotal} documents ready</b></p>
                  )}
                  <dl className="sch-facts">
                    {i.applicationNo && <><dt>Application no.</dt><dd>{i.applicationNo}</dd></>}
                    {i.appliedOn && <><dt>Applied on</dt><dd>{fmtDate(i.appliedOn)}</dd></>}
                    {i.nextDate && <><dt>{i.nextDateLabel ?? 'Next date'}</dt><dd>{fmtDate(i.nextDate)}</dd></>}
                  </dl>
                  {i.applicationUrl && <a className="lic-link sch-app-apply" href={i.applicationUrl} target="_blank" rel="noopener noreferrer">Official apply site <ExternalLink size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
                </div>
              </li>
            ))}
          </ul>
          <p className="sch-also"><Landmark size={16} aria-hidden="true" /> Reminders come 7 days and 1 day before each next date, in the bell and on the calendar.</p>
          <SchemeDisclaimer />
        </>
      )}
    </div>
  )
}
