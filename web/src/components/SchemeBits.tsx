import { BookmarkCheck, BookmarkPlus, CalendarClock, Check, CheckCircle2, CircleDashed, CircleHelp, Clock, Eye, HelpCircle, Info, MapPin, Minus, Send, Sparkles, XCircle } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Disclaimer } from './Disclaimer'
import { CountUp } from './motion'
import { CATEGORY_LABEL, OPEN_LABEL, RESULT_META, TRACKER_LABEL, type OpenStatus, type SchemeListItem, type SchemeResult, type TrackerStatus } from '../lib/schemes'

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

/** The benefit line, without a doubled "Up to". */
function Benefit({ text }: { text: string }) {
  return /^up to /i.test(text) ? <>{text}</> : <><span className="sch-benefit-k">Limit</span> {text}</>
}

/** One scheme in a list: what it gives first, then how the business compares, and a way in. */
export function SchemeCard({ s, stateName, onTrack, busy, canEdit }: {
  s: SchemeListItem; stateName?: string | null; onTrack?: (s: SchemeListItem) => void; busy?: boolean; canEdit?: boolean
}) {
  const where = s.level === 'CENTRAL' ? 'Central, all India' : stateName ? `${stateName} ${s.level === 'UT' ? 'UT' : 'state'} scheme` : s.level === 'UT' ? 'UT scheme' : 'State scheme'
  return (
    <article className={`sch-card sch-${s.result.toLowerCase()}`} data-reveal>
      <div className="sch-card-head">
        <SchemeResultBadge result={s.result} />
        <span className="sch-level">{where}</span>
      </div>
      {s.maxBenefit && <p className="sch-benefit"><Benefit text={s.maxBenefit} /></p>}
      <h3>
        <Link className="sch-card-link" to={`/app/schemes/s/${s.code}`}>{s.shortName ?? s.name}</Link>
        {s.shortName && s.shortName !== s.name && <small>{s.name}</small>}
      </h3>
      <p className="sch-summary">{s.summary}</p>
      <ul className="sch-tags" aria-label="About this scheme">
        <li className="sch-cat">{CATEGORY_LABEL[s.category] ?? s.category}</li>
        <li><OpenBadge status={s.openStatus} /></li>
        {s.plusPoints > 0 && <li><span className="badge badge-ok" title="You meet a condition that usually brings a higher rate or priority"><Sparkles />Higher rate may apply</span></li>}
      </ul>
      {s.result === 'NEEDS_INFO' && s.missing.length > 0 && (
        <p className="sch-missing"><CircleHelp size={15} aria-hidden="true" /><span>To settle this, answer: {s.missing.slice(0, 3).map((m) => m.label.toLowerCase()).join(', ')}{s.missing.length > 3 ? ` and ${s.missing.length - 3} more` : ''}</span></p>
      )}
      <div className="sch-card-foot">
        <span className="sch-more" aria-hidden="true">Details and documents</span>
        {s.tracked
          ? <Link className="sch-tracked" to="/app/schemes/tracker"><BookmarkCheck size={16} aria-hidden="true" /> {TRACKER_LABEL[s.tracked.status]}</Link>
          : canEdit && onTrack && s.result !== 'OTHER_STATE' && (
            <button type="button" className="sch-save" disabled={busy} onClick={() => onTrack(s)} aria-label={`Save ${s.shortName ?? s.name} to My applications`}><BookmarkPlus size={16} aria-hidden="true" /> Save</button>
          )}
      </div>
    </article>
  )
}

const BAR_ORDER: SchemeResult[] = ['MAY_BE_ELIGIBLE', 'NEEDS_INFO', 'NOT_ELIGIBLE']

/**
 * The finder's headline: every scheme as one proportional strip, split by result. The strip grows in
 * when it scrolls into view; the numbers under it filter the list.
 */
export function MatchBar({ counts, filter, onFilter, children }: {
  counts: Record<SchemeResult, number>; filter: SchemeResult | 'ALL'; onFilter: (r: SchemeResult | 'ALL') => void; children?: ReactNode
}) {
  const total = BAR_ORDER.reduce((n, r) => n + (counts[r] ?? 0), 0)
  return (
    <section className="sch-match" aria-label="How your business matches" data-reveal>
      <h2>Checked <CountUp value={total} /> schemes against your answers</h2>
      <div className="sch-match-bar" aria-hidden="true">
        {BAR_ORDER.filter((r) => counts[r] > 0).map((r, i) => (
          <span key={r} className={`sch-seg sch-${r.toLowerCase()}${filter !== 'ALL' && filter !== r ? ' dim' : ''}`} style={{ flexGrow: counts[r], ['--i' as string]: i }} />
        ))}
      </div>
      <div className="sch-match-keys" role="group" aria-label="Filter by result">
        {BAR_ORDER.map((r) => (
          <button key={r} type="button" className={`sch-key sch-${r.toLowerCase()}${filter === r ? ' on' : ''}`} aria-pressed={filter === r} onClick={() => onFilter(filter === r ? 'ALL' : r)}>
            <b><CountUp value={counts[r] ?? 0} /></b>
            <span>{RESULT_META[r].label}</span>
          </button>
        ))}
      </div>
      {children}
    </section>
  )
}

const STAGES: TrackerStatus[] = ['INTERESTED', 'PREPARING', 'APPLIED', 'SANCTIONED']

/** Where an application stands, as the real sequence it follows. Rejected and withdrawn end the line early. */
export function StageSteps({ status, compact }: { status: TrackerStatus; compact?: boolean }) {
  const stopped = status === 'REJECTED' || status === 'WITHDRAWN'
  const at = stopped ? -1 : STAGES.indexOf(status)
  return (
    <div className={`sch-steps${compact ? ' compact' : ''}${stopped ? ' stopped' : ''}`}>
      <ol aria-label="Application stages">
        {STAGES.map((st, i) => (
          <li key={st} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            <span className="sch-step-dot" aria-hidden="true">{i < at || (i === at && st === 'SANCTIONED') ? <Check size={11} /> : null}</span>
            <span className="sch-step-l">{TRACKER_LABEL[st]}</span>
          </li>
        ))}
      </ol>
      {stopped && <p className="sch-steps-note"><TrackerBadge status={status} /></p>}
    </div>
  )
}

/**
 * Adds `stuck` once the page scrolls past the element's starting point, for sticky bars that lift
 * with a shadow. Place the returned sentinel ref on an empty element just before the bar.
 */
export function useStuck() {
  const sentinel = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !('IntersectionObserver' in window)) return
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < nav + 2), { rootMargin: `-${nav + 1}px 0px 0px 0px` })
    io.observe(el)
    return () => io.disconnect()
  })
  return { sentinel, stuck }
}

/** A thin line under the header that fills as the page scrolls (CSS scroll timeline; hidden where unsupported). */
export function ReadProgress() {
  return <div className="sch-read" aria-hidden="true" />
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
