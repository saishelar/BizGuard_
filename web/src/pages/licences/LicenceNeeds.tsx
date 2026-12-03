import { ArrowRight, CalendarDays, ChevronRight, FileWarning, Info, Plus, Search, Settings2, Sparkles } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { LicenceDisclaimer, LifecycleBadge, ResultBadge, VerificationBadge } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { scrollToId, useReveal, useScrollProgress, useScrollSpy } from '../../components/motion'
import { api } from '../../lib/api'
import { toast } from '../../lib/feedback'
import { daysText, fmtDate, LEVEL_LABEL, RESULT_META, STAGES, type LicenceItem, type LicenceResult } from '../../lib/licences'
import type { SaveResult } from './LicenceSetup'
import { useOverview } from './LicencesHome'
import { LoadingScreen } from '../../components/LoadingScreen'
import { Dropdown } from '../../components/form/Dropdown'

const FILTERS: (LicenceResult | 'ALL')[] = ['ALL', 'LIKELY_REQUIRED', 'POTENTIALLY_APPLICABLE', 'NEEDS_VERIFICATION']

/** "What do I need to set up and run my business?": requirements by stage, each with its reason. */
export function LicenceNeeds() {
  useTitle('What do I need?')
  const { me } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const saved = (location.state as { saved?: SaveResult } | null)?.saved ?? null
  const { data, error, load } = useOverview()
  const [filter, setFilter] = useState<LicenceResult | 'ALL'>('ALL')
  const [level, setLevel] = useState<string>('ALL')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'

  const items = data?.items ?? []
  const flagged = items.filter((i) => i.result !== 'NOT_INDICATED')
  const shown = useMemo(() => flagged.filter((i) =>
    (filter === 'ALL' || i.result === filter)
    && (level === 'ALL' || i.level === level)
    && (!q.trim() || `${i.name} ${i.authority?.name ?? ''} ${i.category}`.toLowerCase().includes(q.trim().toLowerCase())),
  ), [flagged, filter, level, q])
  const notIndicated = items.filter((i) => i.result === 'NOT_INDICATED' && !i.outOfArea)
  const missingDocs = items.filter((i) => i.instance && i.instance.docsRequired > i.instance.docsDone)
  const deadlines = items.flatMap((i) => {
    const out: { key: string; code: string; title: string; date: string; days: number | null }[] = []
    if (i.instance?.expiresOn && i.instance.expiry.state !== 'ACTIVE') out.push({ key: `${i.code}-x`, code: i.code, title: `${i.name} expires`, date: i.instance.expiresOn, days: i.instance.expiry.daysLeft })
    if (i.instance?.applicationDeadline && i.instance.applicationDeadline >= (data?.today ?? '')) out.push({ key: `${i.code}-a`, code: i.code, title: `Apply for ${i.name}`, date: i.instance.applicationDeadline, days: null })
    return out
  }).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)

  async function track(i: LicenceItem) {
    setBusy(i.code)
    try {
      await api('/licences/track', { method: 'POST', body: JSON.stringify({ requirementCode: i.code, status: 'NOT_STARTED' }) })
      toast.success('Added to your licence register', i.name)
      navigate(`/app/licences/r/${i.code}`)
    } catch (err) {
      toast.fromError(err, { what: 'add it to your register' })
      setBusy(null)
    }
  }

  const root = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  useReveal(root, [data, filter, level, q])
  useScrollProgress(line, [data, filter, level, q])
  const stageIds = data?.profileComplete ? STAGES.map((_, i) => `st-${i}`) : []
  const activeStage = useScrollSpy(stageIds)
  const activeIdx = activeStage ? stageIds.indexOf(activeStage) : 0

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>What do I need to set up and run my business?</h1>
          <p>Requirements that may apply, grouped by when they come up. Every item says why it showed up.</p>
        </div>
        {canEdit && data?.profileComplete && <Link className="btn btn-secondary btn-sm" to="/app/licences/setup"><Settings2 size={16} /> Change my answers</Link>}
      </div>

      {!!error && <LoadError error={error} what="your requirements" onRetry={load} />}
      {!data && !error && <LoadingScreen inline label="Working out what you need" sub="Checking your answers against the licence rules" />}

      {data && !data.profileComplete && (
        <div className="card empty">
          <HexPattern />
          <p>Answer the setup questions first, so BizGuard can check which registrations and licences may apply.</p>
          {canEdit && <Link className="btn btn-primary btn-sm" to="/app/licences/setup">Set up my business <ArrowRight size={16} /></Link>}
        </div>
      )}

      {data && data.profileComplete && (
        <>
          {saved && saved.newlyTriggered.length > 0 && (
            <div className="lic-change" role="status">
              <Sparkles size={18} aria-hidden="true" />
              <div>
                <strong>{saved.newlyTriggered.length} new requirement{saved.newlyTriggered.length === 1 ? '' : 's'} detected</strong>
                <ul>{saved.newlyTriggered.map((n) => <li key={n.code}><Link to={`/app/licences/r/${n.code}`}>+ {n.name}</Link></li>)}</ul>
                <small>Reason: your business details changed.</small>
              </div>
            </div>
          )}
          {saved && saved.movedFrom && (
            <Notice tone="info" title={`Location changed from ${saved.movedFrom}`}>
              Requirements were recalculated for your new state. {saved.archived > 0 ? `${saved.archived} record${saved.archived === 1 ? '' : 's'} from ${saved.movedFrom} ${saved.archived === 1 ? 'was' : 'were'} archived, not deleted, so their history stays available.` : 'No records needed archiving.'}
            </Notice>
          )}
          {data.coverage.state?.coverage === 'NOT_COVERED' && (
            <Notice tone="warning" title={`${data.coverage.state.name} is not covered yet`}>Only central registrations are listed. Check state and local requirements with the state portal.</Notice>
          )}

          <div className="lic-toolbar" role="search">
            <div className="lic-chips" role="group" aria-label="Filter by result">
              {FILTERS.map((f) => {
                const n = f === 'ALL' ? flagged.length : flagged.filter((i) => i.result === f).length
                return (
                  <button key={f} type="button" className={`lic-chip${filter === f ? ' on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                    {f === 'ALL' ? 'All' : RESULT_META[f].label} <span>{n}</span>
                  </button>
                )
              })}
            </div>
            <div className="lic-tools">
              <label className="lic-search">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Search requirements</span>
                <input type="search" placeholder="Search licence or authority" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <Dropdown compact hideLabel id="needs-level" label="Level" value={level} onChange={setLevel}
                options={[{ value: 'ALL', label: 'All levels' }, ...Object.entries(LEVEL_LABEL).map(([k, v]) => ({ value: k, label: v }))]} />
            </div>
          </div>

          <div className="lic-layout">
            <div className="lic-journey">
            <nav className="lic-stage-nav" aria-label="Jump to a stage">
              {STAGES.map((st, idx) => (
                <button key={st.title} type="button" className={idx === activeIdx ? 'on' : idx < activeIdx ? 'past' : undefined} aria-current={idx === activeIdx ? 'true' : undefined} onClick={() => scrollToId(`st-${idx}`)}>
                  <span>{idx + 1}</span>{st.title}<b>{shown.filter((i) => st.key.includes(i.stage)).length}</b>
                </button>
              ))}
            </nav>
            <div className="lic-timeline" ref={line}>
              <span className="lic-rail-line" aria-hidden="true"><i /></span>
              {STAGES.map((st, idx) => {
                const list = shown.filter((i) => st.key.includes(i.stage))
                return (
                  <section key={st.title} className={`lic-stage${idx <= activeIdx ? ' reached' : ''}`} aria-labelledby={`st-${idx}`}>
                    <div className="lic-stage-dot" aria-hidden="true">{idx + 1}</div>
                    <h2 id={`st-${idx}`}>{st.title} <span className="lic-stage-n">{list.length}</span></h2>
                    <p className="ap-group-sub">{st.sub}</p>
                    {list.length === 0
                      ? <p className="muted lic-stage-empty">{st.key.includes('RENEWAL') ? 'Renewal dates for licences you hold appear in Upcoming deadlines and the calendar.' : 'Nothing here for the current filters.'}</p>
                      : list.map((i) => <NeedCard key={i.code} i={i} canEdit={canEdit} busy={busy === i.code} onTrack={() => void track(i)} />)}
                  </section>
                )
              })}
            </div>
            </div>

            <aside className="lic-side">
              <section className="card lic-panel">
                <h2 className="lic-side-h"><FileWarning size={17} aria-hidden="true" /> Missing documents</h2>
                {missingDocs.length === 0
                  ? <p className="muted">No checklist documents outstanding for the licences you track.</p>
                  : <ul className="lic-side-list">{missingDocs.map((i) => <li key={i.code}><Link to={`/app/licences/r/${i.code}`}>{i.name}</Link><small>{i.instance!.docsDone} of {i.instance!.docsRequired} documents</small></li>)}</ul>}
              </section>
              <section className="card lic-panel">
                <h2 className="lic-side-h"><CalendarDays size={17} aria-hidden="true" /> Upcoming deadlines</h2>
                {deadlines.length === 0
                  ? <p className="muted">No dates yet. Add expiry dates and application deadlines on each licence.</p>
                  : <ul className="lic-side-list">{deadlines.map((d) => <li key={d.key}><Link to={`/app/licences/r/${d.code}`}>{d.title}</Link><small>{fmtDate(d.date)}{d.days !== null && ` · ${daysText(d.days)}`}</small></li>)}</ul>}
                <Link to="/app/licences/calendar" className="small-link">Open calendar <ArrowRight size={14} /></Link>
              </section>
              <section className="card lic-panel lic-legend">
                <h2 className="lic-side-h"><Info size={17} aria-hidden="true" /> How to read this</h2>
                <dl>
                  {(['LIKELY_REQUIRED', 'POTENTIALLY_APPLICABLE', 'NEEDS_VERIFICATION', 'NOT_INDICATED'] as LicenceResult[]).map((r) => (
                    <div key={r}><dt><ResultBadge result={r} /></dt><dd>{RESULT_META[r].blurb}</dd></div>
                  ))}
                </dl>
              </section>
            </aside>
          </div>

          {notIndicated.length > 0 && (
            <section className="ap-group" aria-labelledby="lic-none" data-reveal>
              <h2 id="lic-none">Not currently indicated</h2>
              <p className="ap-group-sub">Known requirements that your current answers do not point to. If the business changes, update your answers.</p>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">Requirement</th><th scope="col">Authority</th><th scope="col">Level</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
                  <tbody>
                    {notIndicated.map((i) => (
                      <tr key={i.code}>
                        <td>{i.name}<span className="sub">{i.category}</span></td>
                        <td className="muted">{i.authority?.name ?? '–'}</td>
                        <td className="muted">{LEVEL_LABEL[i.level]}</td>
                        <td><Link to={`/app/licences/r/${i.code}`} className="small-link">Details <ChevronRight size={14} /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <LicenceDisclaimer />
        </>
      )}
    </div>
  )
}

function NeedCard({ i, canEdit, busy, onTrack }: { i: LicenceItem; canEdit: boolean; busy: boolean; onTrack: () => void }) {
  const first = i.reasons[0]
  return (
    <article className={`card lic-need r-${i.result.toLowerCase()}`} data-reveal>
      <div className="lic-need-head">
        <div>
          <h3><Link to={`/app/licences/r/${i.code}`}>{i.name}</Link></h3>
          <p className="ap-meta">{i.authority?.name ?? 'Authority not set'} · {LEVEL_LABEL[i.level]}{i.obligation === 'OPTIONAL' && ' · Optional'}</p>
        </div>
        <ResultBadge result={i.result} />
      </div>
      <div className="lic-need-why">
        <p className="ap-why-k">Why</p>
        {first ? <p>{first.reason}{i.reasons.length > 1 && <span className="muted"> (+{i.reasons.length - 1} more)</span>}</p>
          : i.missing.length ? <p>We need to know {i.missing.join(', ')} to tell.</p>
            : <p>{i.summary}</p>}
        {first?.nextStep && <p className="lic-next"><b>Next step:</b> {first.nextStep}</p>}
      </div>
      <div className="lic-need-foot">
        <VerificationBadge verification={i.verification} date={i.lastVerifiedOn} />
        {i.instance ? <LifecycleBadge status={i.instance.status} /> : <span className="badge badge-neutral">Not in your register</span>}
        <span className="grow" />
        {!i.instance && canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={onTrack} disabled={busy}><Plus size={15} /> {busy ? 'Adding…' : 'Track'}</button>}
        <Link className="btn btn-ghost btn-sm" to={`/app/licences/r/${i.code}`}>Details <ArrowRight size={15} /></Link>
      </div>
    </article>
  )
}
