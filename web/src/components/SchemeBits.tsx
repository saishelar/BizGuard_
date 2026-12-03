import { ArrowRight, BookmarkCheck, BookmarkPlus, CalendarClock, CheckCircle2, CircleDashed, CircleHelp, Clock, Eye, HelpCircle, Info, MapPin, Minus, Send, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Disclaimer } from './Disclaimer'
import { CATEGORY_LABEL, LEVEL_LABEL, OPEN_LABEL, RESULT_META, TRACKER_LABEL, type OpenStatus, type SchemeListItem, type SchemeResult, type TrackerStatus } from '../lib/schemes'

/** Scheme badges. Never colour alone: each carries an icon and words. */

const RESULT_ICON: Record<SchemeResult, ReactNode> = {
  MAY_BE_ELIGIBLE: <CheckCircle2 />, NEEDS_INFO: <CircleHelp />, NOT_ELIGIBLE: <Minus />, OTHER_STATE: <MapPin />,
}

export function SchemeResultBadge({ result }: { result: SchemeResult }) {
  const m = RESULT_META[result]
  return <span className={`badge badge-${m.tone}`} title={m.hint}>{RESULT_ICON[result]}{m.label}</span>
}

export function OpenBadge({ status }: { status: OpenStatus }) {
  const tone = status === 'OPEN' || status === 'ALWAYS_OPEN' ? 'ok' : status === 'CLOSED' ? 'risk' : status === 'WINDOW' ? 'info' : 'neutral'
  const icon = status === 'CLOSED' ? <XCircle /> : status === 'WINDOW' ? <CalendarClock /> : status === 'UNKNOWN' ? <HelpCircle /> : <Clock />
  return <span className={`badge badge-${tone}`}>{icon}{OPEN_LABEL[status]}</span>
}

const TRACKER_ICON: Record<TrackerStatus, [string, ReactNode]> = {
  INTERESTED: ['neutral', <Eye />], PREPARING: ['info', <CircleDashed />], APPLIED: ['info', <Send />],
  SANCTIONED: ['ok', <CheckCircle2 />], REJECTED: ['risk', <XCircle />], WITHDRAWN: ['neutral', <Minus />],
}

export function TrackerBadge({ status }: { status: TrackerStatus }) {
  const [tone, icon] = TRACKER_ICON[status]
  return <span className={`badge badge-${tone}`}>{icon}{TRACKER_LABEL[status]}</span>
}

/** Sub-navigation shared by the scheme pages. */
export function SchemeTabs() {
  const tabs: [string, string][] = [['/app/schemes', 'Scheme finder'], ['/app/schemes/states', 'All states'], ['/app/schemes/tracker', 'My applications'], ['/app/schemes/quiz', 'Eligibility questions']]
  return (
    <nav className="sch-tabs" aria-label="Scheme pages">
      {tabs.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
    </nav>
  )
}

/** One scheme in a list: what it gives, how the business compares, and a way in. */
export function SchemeCard({ s, stateName, onTrack, busy, canEdit }: {
  s: SchemeListItem; stateName?: string | null; onTrack?: (s: SchemeListItem) => void; busy?: boolean; canEdit?: boolean
}) {
  return (
    <article className={`sch-card card sch-${s.result.toLowerCase()}`} data-reveal>
      <div className="sch-card-top">
        <SchemeResultBadge result={s.result} />
        <span className="sch-level">{s.level === 'CENTRAL' ? 'Central' : `${LEVEL_LABEL[s.level]}${stateName ? ` · ${stateName}` : ''}`}</span>
      </div>
      <h3><Link to={`/app/schemes/s/${s.code}`}>{s.shortName && s.shortName !== s.name ? <>{s.shortName}<small>{s.name}</small></> : s.name}</Link></h3>
      <p className="sch-summary">{s.summary}</p>
      {s.maxBenefit && <p className="sch-max">{/^up to /i.test(s.maxBenefit) ? <strong>{s.maxBenefit}</strong> : <><strong>Limit:</strong> {s.maxBenefit}</>}</p>}
      <div className="sch-meta">
        <span className="sch-cat">{CATEGORY_LABEL[s.category] ?? s.category}</span>
        <OpenBadge status={s.openStatus} />
        {s.plusPoints > 0 && <span className="badge badge-ok" title="You meet a condition that usually brings a higher rate or priority"><Info />Higher rate may apply</span>}
      </div>
      {s.result === 'NEEDS_INFO' && s.missing.length > 0 && (
        <p className="sch-missing">Needs: {s.missing.slice(0, 3).map((m) => m.label).join(', ')}{s.missing.length > 3 ? ` +${s.missing.length - 3}` : ''}</p>
      )}
      <div className="sch-card-actions">
        <Link className="btn btn-secondary btn-sm" to={`/app/schemes/s/${s.code}`}>Details & documents <ArrowRight size={15} /></Link>
        {s.tracked
          ? <Link className="sch-tracked" to="/app/schemes/tracker"><BookmarkCheck size={15} aria-hidden="true" /> {TRACKER_LABEL[s.tracked.status]}</Link>
          : canEdit && onTrack && s.result !== 'OTHER_STATE' && (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onTrack(s)}><BookmarkPlus size={15} /> Save</button>
          )}
      </div>
    </article>
  )
}

/** NFR6 plus the scheme-specific caveat, on every scheme result screen. */
export function SchemeDisclaimer() {
  return (
    <p className="ap-foot lic-disclaimer">
      <Info size={15} aria-hidden="true" />
      <span>
        <strong>BizGuard shows schemes you may be eligible for; it does not decide eligibility.</strong> Scheme details are our summary of official
        sources and change often. Confirm amounts, dates, documents and eligibility on the official page or with the implementing office before
        applying. <Disclaimer />
      </span>
    </p>
  )
}
