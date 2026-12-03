import { ArrowRight, CalendarClock, ExternalLink, FileText, Landmark } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { LoadingScreen } from '../../components/LoadingScreen'
import { OpenBadge, SchemeDisclaimer, SchemeTabs, TrackerBadge } from '../../components/SchemeBits'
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
          <Link className="btn btn-primary btn-sm" to="/app/schemes">Find schemes <ArrowRight size={16} /></Link>
        </div>
      )}

      {items && items.length > 0 && (
        <>
          {upcoming.length > 0 && (
            <section className="sch-upcoming card" aria-label="Next dates">
              <h2><CalendarClock size={18} aria-hidden="true" /> Coming up</h2>
              <ul>
                {upcoming.map((i) => (
                  <li key={i.id}><Link to={`/app/schemes/s/${i.schemeCode}`}><b>{fmtDate(i.nextDate)}</b> {i.nextDateLabel ?? 'Next date'}: {i.shortName ?? i.name}</Link></li>
                ))}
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
          <div className="sch-grid">
            {shown.map((i) => (
              <article key={i.id} className="card sch-card" data-reveal>
                <div className="sch-card-top">
                  <TrackerBadge status={i.status} />
                  <span className="sch-level">{i.level === 'CENTRAL' ? 'Central' : i.jurisdiction}</span>
                </div>
                <h3><Link to={`/app/schemes/s/${i.schemeCode}`}>{i.shortName ?? i.name}{i.shortName && <small>{i.name}</small>}</Link></h3>
                {i.docsTotal > 0 && (
                  <p className="sch-progress"><span style={{ width: `${Math.round((i.docsReady / i.docsTotal) * 100)}%` }} /><b><FileText size={13} aria-hidden="true" /> {i.docsReady}/{i.docsTotal} documents ready</b></p>
                )}
                <dl className="sch-facts">
                  {i.applicationNo && <><dt>Application no.</dt><dd>{i.applicationNo}</dd></>}
                  {i.appliedOn && <><dt>Applied on</dt><dd>{fmtDate(i.appliedOn)}</dd></>}
                  {i.nextDate && <><dt>{i.nextDateLabel ?? 'Next date'}</dt><dd>{fmtDate(i.nextDate)}</dd></>}
                </dl>
                <div className="sch-meta"><OpenBadge status={i.openStatus} /></div>
                <div className="sch-card-actions">
                  <Link className="btn btn-secondary btn-sm" to={`/app/schemes/s/${i.schemeCode}`}>Open <ArrowRight size={15} /></Link>
                  {i.applicationUrl && <a className="lic-link" href={i.applicationUrl} target="_blank" rel="noopener noreferrer">Apply site <ExternalLink size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
                </div>
              </article>
            ))}
          </div>
          <p className="sch-also"><Landmark size={16} aria-hidden="true" /> Reminders come 7 days and 1 day before each next date, in the bell and on the calendar.</p>
          <SchemeDisclaimer />
        </>
      )}
    </div>
  )
}
