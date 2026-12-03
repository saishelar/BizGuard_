import { AlertTriangle, ArrowRight, BadgeCheck, CalendarDays, ClipboardList, Clock, FileWarning, Hourglass, ListChecks, MapPin, RotateCw, Search, Settings2, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { RankedBars, SegmentedBar } from '../../components/charts'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { ExpiryBadge, LicenceDisclaimer } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { CountUp, useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { toast } from '../../lib/feedback'
import { fmtDate, LEVEL_LABEL, nextActions, resultParts, STAGES, type Overview } from '../../lib/licences'
import { LoadingScreen } from '../../components/LoadingScreen'

export function useOverview() {
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<unknown>(null)
  const load = useCallback(() => {
    setError(null)
    api<Overview>('/licences/overview').then(setData, setError)
  }, [])
  useEffect(load, [load])
  return { data, error, load }
}

function Kpi({ icon, label, value, tone, to }: { icon: ReactNode; label: string; value: number; tone?: 'risk' | 'warn' | 'ok'; to?: string }) {
  const body = (
    <>
      <span className={`lic-kpi-icon${tone ? ` ${tone}` : ''}`} aria-hidden="true">{icon}</span>
      <CountUp value={value} className="lic-kpi-n" />
      <span className="lic-kpi-l">{label}</span>
    </>
  )
  return to ? <Link to={to} className="card lic-kpi" data-reveal>{body}</Link> : <div className="card lic-kpi" data-reveal>{body}</div>
}

/** How many of the identified requirements are in the register: a ring that draws itself on reveal. */
function RegisterRing({ tracked, identified }: { tracked: number; identified: number }) {
  const pct = identified ? Math.min(1, tracked / identified) : 0
  const r = 52
  const len = 2 * Math.PI * r
  return (
    <div className="lic-ring" role="img" aria-label={`${tracked} of ${identified} identified requirements are in your licence register`}>
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={r} className="lic-ring-track" />
        <circle cx="64" cy="64" r={r} className="lic-ring-fill" style={{ strokeDasharray: len, '--ring-off': len * (1 - pct), '--ring-len': len } as CSSProperties} />
      </svg>
      <div className="lic-ring-c"><CountUp value={tracked} className="lic-ring-n" /><span>of {identified} in your register</span></div>
    </div>
  )
}

/** Licences & registrations dashboard: the readiness summary, what needs attention, and coverage. */
export function LicencesHome() {
  useTitle('Licences & registrations')
  const { me } = useAuth()
  const { data, error, load } = useOverview()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [data])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  const s = data?.summary
  const items = data?.items ?? []
  const renewals = items.filter((i) => i.instance && i.instance.expiry.state !== 'NO_DATE' && i.instance.expiry.state !== 'ACTIVE')
    .sort((a, b) => (a.instance!.expiry.daysLeft ?? 0) - (b.instance!.expiry.daysLeft ?? 0))
  const actions = nextActions(items)
  const stageRows = STAGES.map((st) => ({
    label: st.title,
    value: items.filter((i) => st.key.includes(i.stage) && i.result !== 'NOT_INDICATED').length,
    to: '/app/licences/needs',
  }))

  async function renewalTask(id: number, name: string) {
    try {
      await api(`/licences/${id}/renewal-task`, { method: 'POST' })
      toast.success('Renewal task created', `${name} is in your task list with a due date.`)
    } catch (err) { toast.fromError(err, { what: 'create the renewal task' }) }
  }

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>Licences & registrations</h1>
          <p>What your business may need to set up and run, what you hold, and what is due next.</p>
        </div>
        <div className="lic-head-actions">
          {data && <button className="btn btn-ghost btn-sm" onClick={load}><RotateCw size={16} /> Refresh</button>}
          {canEdit && data?.profileComplete && <Link className="btn btn-secondary btn-sm" to="/app/licences/setup"><Settings2 size={16} /> Update business setup</Link>}
          {data?.profileComplete && <Link className="btn btn-primary btn-sm" to="/app/licences/needs">What do I need? <ArrowRight size={16} /></Link>}
        </div>
      </div>

      {!!error && <LoadError error={error} what="your licences" onRetry={load} />}
      {!data && !error && <LoadingScreen inline label="Loading your licences" sub="Gathering requirements, renewals and deadlines" />}

      {data && !data.profileComplete && (
        <div className="card empty lic-start" data-reveal>
          <HexPattern />
          <div className="icon-tile"><ClipboardList size={20} /></div>
          <h2>Find out what your business may need</h2>
          <p>Answer seven short questions about your structure, location, activities and size. BizGuard checks them against its rules and lists the registrations,
            licences and approvals that may apply, with the reason for each and where to apply.</p>
          {canEdit
            ? <Link className="btn btn-primary" to="/app/licences/setup">Set up my business <ArrowRight size={16} /></Link>
            : <p className="muted">Ask the business owner or compliance manager to complete the setup.</p>}
          <p className="muted lic-start-cov">Coverage today: central registrations plus {data.coverage.coveredStates.join(' and ') || 'no states yet'}. Other states show central items only.</p>
        </div>
      )}

      {data && data.profileComplete && s && (
        <>
          {data.coverage.state?.coverage === 'NOT_COVERED' && (
            <Notice tone="warning" title={`${data.coverage.state.name} is not covered yet`}>
              Only central registrations are shown. State, district and municipal requirements for {data.coverage.state.name} have not been added to BizGuard, so check them with the state's own portal.
            </Notice>
          )}

          <section className="card lic-hero" aria-labelledby="lic-hero-h" data-reveal>
            <span className="lic-orb a" aria-hidden="true" /><span className="lic-orb b" aria-hidden="true" />
            <div className="lic-hero-id">
              <p className="lic-kicker">Your BizGuard licence readiness</p>
              <h2 id="lic-hero-h">{data.business?.name ?? 'Your business'}</h2>
              <p className="lic-hero-meta">
                <span><MapPin size={14} aria-hidden="true" /> {[data.business?.city, data.business?.state].filter(Boolean).join(', ') || 'Location not set'}</span>
                {data.business?.sector && <span>{data.business.sector}</span>}
              </p>
              <RegisterRing tracked={s.tracked} identified={s.identified} />
            </div>
            <div className="lic-hero-cols">
              <div>
                <p className="lic-hero-k">Setup requirements</p>
                <p className="lic-hero-line"><BadgeCheck size={16} aria-hidden="true" /> <b><CountUp value={s.identified} /></b> identified</p>
                <p className="lic-hero-line warn"><AlertTriangle size={16} aria-hidden="true" /> <b><CountUp value={s.needsVerification} /></b> need verification</p>
              </div>
              <div>
                <p className="lic-hero-k">Licences you hold</p>
                <p className="lic-hero-line"><ShieldCheck size={16} aria-hidden="true" /> <b><CountUp value={s.active} /></b> active</p>
                <p className="lic-hero-line warn"><Clock size={16} aria-hidden="true" /> <b><CountUp value={s.expiringSoon} /></b> renewal approaching</p>
                <p className="lic-hero-line risk"><FileWarning size={16} aria-hidden="true" /> <b><CountUp value={s.missing} /></b> potentially missing</p>
              </div>
              <div className="lic-hero-next">
                <p className="lic-hero-k">Next actions</p>
                {actions.length === 0
                  ? <p className="muted">Nothing urgent. Keep your register up to date.</p>
                  : <ol>{actions.slice(0, 4).map((x) => <li key={x.key}><Link to={x.to}>{x.title}</Link><small>{x.detail}</small></li>)}</ol>}
              </div>
            </div>
          </section>

          <div className="lic-kpis" role="list" aria-label="Licence counts">
            <Kpi icon={<ListChecks size={18} />} label="Requirements identified" value={s.identified} to="/app/licences/needs" />
            <Kpi icon={<BadgeCheck size={18} />} label="Active" value={s.active} tone="ok" to="/app/licences/register" />
            <Kpi icon={<Search size={18} />} label="Potentially applicable" value={s.potential} to="/app/licences/needs" />
            <Kpi icon={<AlertTriangle size={18} />} label="Needs verification" value={s.needsVerification} tone="warn" to="/app/licences/needs" />
            <Kpi icon={<Hourglass size={18} />} label="Application pending" value={s.applicationPending} to="/app/licences/register" />
            <Kpi icon={<Clock size={18} />} label="Expiring soon" value={s.expiringSoon} tone="warn" to="/app/licences/calendar" />
            <Kpi icon={<FileWarning size={18} />} label="Expired" value={s.expired} tone="risk" to="/app/licences/register" />
            <Kpi icon={<ClipboardList size={18} />} label="Potentially missing" value={s.missing} tone="risk" to="/app/licences/needs" />
          </div>

          <div className="ch-grid">
            <section className="card ch-card" aria-labelledby="lic-split" data-reveal>
              <div className="ch-card-head"><div><h2 id="lic-split">How your requirements split</h2><p>{items.length} requirements checked for your business and location.</p></div></div>
              <div className="ch-hero"><b><CountUp value={s.likely} /></b><span>likely required</span></div>
              <SegmentedBar parts={resultParts(s)} unit="requirement" label="Licence requirements by result" />
            </section>
            <section className="card ch-card" aria-labelledby="lic-stage" data-reveal>
              <div className="ch-card-head"><div><h2 id="lic-stage">When they come up</h2><p>Identified requirements by stage of the business.</p></div></div>
              <RankedBars rows={stageRows} unit="requirement" empty="Nothing identified yet." />
            </section>
          </div>

          <div className="lic-two">
            <section className="card lic-panel" aria-labelledby="lic-renew" data-reveal>
              <div className="lic-panel-head">
                <h2 id="lic-renew"><CalendarDays size={18} aria-hidden="true" /> Upcoming renewals</h2>
                <Link to="/app/licences/calendar" className="small-link">Calendar <ArrowRight size={14} /></Link>
              </div>
              {renewals.length === 0
                ? <p className="muted">No expiry dates within 90 days. Add expiry dates to the licences you hold to get reminders {data.reminderDays.join(', ')} days before.</p>
                : (
                  <ul className="lic-renew-list">
                    {renewals.slice(0, 6).map((i) => (
                      <li key={i.code}>
                        <div>
                          <Link to={`/app/licences/r/${i.code}`}>{i.name}</Link>
                          <small>Expires {fmtDate(i.instance!.expiresOn)}</small>
                        </div>
                        <ExpiryBadge state={i.instance!.expiry.state} daysLeft={i.instance!.expiry.daysLeft} />
                        {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void renewalTask(i.instance!.id, i.name)}>Create renewal task</button>}
                      </li>
                    ))}
                  </ul>
                )}
            </section>

            <section className="card lic-panel" aria-labelledby="lic-cov" data-reveal>
              <div className="lic-panel-head"><h2 id="lic-cov"><ShieldCheck size={18} aria-hidden="true" /> Dataset coverage</h2></div>
              <p className="lic-cov-big"><b>{data.coverage.verified}</b> of {data.coverage.records} requirement records are source-verified</p>
              <div className="ch-meter-track lic-cov-track" role="meter" aria-valuemin={0} aria-valuemax={data.coverage.records} aria-valuenow={data.coverage.verified} aria-label="Source-verified records">
                <span style={{ width: `${data.coverage.records ? Math.round((data.coverage.verified / data.coverage.records) * 100) : 0}%` }} />
              </div>
              <ul className="lic-cov-list">
                <li><span className="badge badge-info">Partial</span> Central (India-wide) registrations</li>
                {data.coverage.coveredStates.map((st) => <li key={st}><span className="badge badge-info">Partial</span> {st}</li>)}
                <li><span className="badge badge-neutral">Not yet covered</span> {data.coverage.totalStates - data.coverage.coveredStates.length} other states and UTs</li>
              </ul>
              <p className="muted lic-cov-note">This is not a complete list of every Indian licence. Records whose official source could not be confirmed are marked
                "Source needs verification" and carry no guessed links. Levels covered: {Object.values(LEVEL_LABEL).join(', ').toLowerCase()}.</p>
            </section>
          </div>

          <LicenceDisclaimer />
        </>
      )}
    </div>
  )
}
