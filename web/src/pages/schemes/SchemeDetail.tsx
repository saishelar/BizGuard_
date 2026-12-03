import { ArrowLeft, BookmarkPlus, Check, CheckCircle2, CircleHelp, FileText, ListChecks, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { OfficialLink, VerificationBadge } from '../../components/LicenceBits'
import { LoadingScreen } from '../../components/LoadingScreen'
import { OpenBadge, ReadProgress, SchemeDisclaimer, SchemeResultBadge, SchemeTabs, StageSteps, TrackerBadge } from '../../components/SchemeBits'
import { DatePicker } from '../../components/form/DatePicker'
import { Dropdown } from '../../components/form/Dropdown'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { confirmDialog, toast } from '../../lib/feedback'
import { fmtDate } from '../../lib/licences'
import { CATEGORY_LABEL, GROUP_LABEL, LEVEL_LABEL, RESULT_META, TRACKER_LABEL, TRACKER_ORDER, type SchemeDetail as Detail, type TrackerStatus } from '../../lib/schemes'

/** One scheme: benefits, eligibility checks with reasons, documents, how to apply, and the business's own tracker. */
export function SchemeDetail() {
  const { code = '' } = useParams()
  const { me } = useAuth()
  const role = me?.user.role
  const canEdit = role === 'OWNER' || role === 'COMPLIANCE_MANAGER'
  const [data, setData] = useState<Detail | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  useTitle(data?.scheme.shortName ?? data?.scheme.name ?? 'Scheme')

  const load = useCallback(() => {
    setError(null)
    api<Detail>(`/schemes/${encodeURIComponent(code)}`).then(setData).catch(setError)
  }, [code])
  useEffect(load, [load])
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [data])

  async function track() {
    setBusy(true)
    try {
      await api('/schemes/tracker', { method: 'POST', body: JSON.stringify({ schemeCode: code }) })
      toast.success('Saved to My applications')
      load()
    } catch (err) {
      toast.fromError(err, { what: 'save this scheme' })
    } finally {
      setBusy(false)
    }
  }

  async function save(patch: Record<string, unknown>, quiet = false) {
    if (!data?.tracker) return
    setBusy(true)
    try {
      await api(`/schemes/tracker/${data.tracker.id}`, { method: 'PUT', body: JSON.stringify(patch) })
      if (!quiet) toast.success('Saved')
      load()
    } catch (err) {
      toast.fromError(err, { what: 'save your changes', retry: () => save(patch, quiet) })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!data?.tracker) return
    const ok = await confirmDialog({ title: 'Remove this scheme from My applications?', message: 'Your notes, dates and document ticks for it will be deleted.', confirmLabel: 'Remove', tone: 'danger' })
    if (!ok) return
    try {
      await api(`/schemes/tracker/${data.tracker.id}`, { method: 'DELETE' })
      toast.success('Removed from My applications')
      load()
    } catch (err) {
      toast.fromError(err, { what: 'remove it' })
    }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  if (!data) {
    return (
      <div className="lic-page sch-page">
        <SchemeTabs />
        {error ? <LoadError error={error} what="this scheme" onRetry={load} /> : <LoadingScreen inline label="Loading scheme" />}
      </div>
    )
  }

  const { scheme: s, match, documents, tracker } = data
  const required = match.criteria.filter((c) => c.kind === 'REQUIRED')
  const preferred = match.criteria.filter((c) => c.kind === 'PREFERRED')
  const ready = new Set(tracker?.docsReady ?? [])
  const met = required.filter((c) => c.met === true).length
  const failed = required.filter((c) => c.met === false).length
  const open = required.length - met - failed
  const tally = [met && `${met} met`, failed && `${failed} not met`, open && `${open} need${open === 1 ? 's' : ''} an answer`].filter(Boolean).join(', ')

  return (
    <div ref={root} className="lic-page sch-page sch-detail">
      <ReadProgress />
      <SchemeTabs />
      <Link className="sch-back" to={s.level === 'CENTRAL' ? '/app/schemes' : `/app/schemes/states/${s.jurisdiction}`}><ArrowLeft size={15} aria-hidden="true" /> {s.level === 'CENTRAL' ? 'Scheme finder' : `${s.jurisdictionName} schemes`}</Link>
      <header className={`sch-hero sch-${match.result.toLowerCase()}`}>
        <div className="sch-hero-main">
          <p className="sch-level">{s.level === 'CENTRAL' ? 'Central scheme, all India' : `${LEVEL_LABEL[s.level]} scheme, ${s.jurisdictionName}`}</p>
          <h1>{s.name}</h1>
          <p className="sch-hero-sum">{s.summary}</p>
          <div className="sch-meta">
            <SchemeResultBadge result={match.result} />
            <OpenBadge status={s.openStatus} />
            <VerificationBadge verification={s.verification} date={s.linkCheckedOn} />
          </div>
        </div>
        <div className="sch-hero-side">
          <span className="sch-cat">{CATEGORY_LABEL[s.category] ?? s.category}</span>
          <p className="sch-hero-amt">{s.maxBenefit ?? 'See benefits below'}</p>
          <p className="sch-muted sch-small">Run by {s.authority}</p>
          {canEdit && !tracker && match.result !== 'OTHER_STATE' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={track}><BookmarkPlus size={16} /> Save to My applications</button>}
          {tracker && <TrackerBadge status={tracker.status} />}
        </div>
      </header>

      <div className="sch-columns">
        <div className="sch-main">
          <section className="card sch-block" data-reveal>
            <h2>What you can get</h2>
            <p>{s.benefits}</p>
            {s.period && <p className="sch-period"><strong>Period:</strong> {s.period}</p>}
            {s.targetGroups.length > 0 && <div className="sch-groups">{s.targetGroups.map((g) => <span key={g} className="sch-cat">{GROUP_LABEL[g] ?? g}</span>)}</div>}
          </section>

          <section className="card sch-block" data-reveal>
            <h2><ListChecks size={18} aria-hidden="true" /> Eligibility checks</h2>
            <p className="sch-result-line"><SchemeResultBadge result={match.result} /> <span>{RESULT_META[match.result].hint}</span></p>
            {required.length > 0 && (
              <div className="sch-tally">
                <span className="sch-tally-bar" aria-hidden="true">
                  {met > 0 && <i className="met" style={{ flexGrow: met }} />}
                  {open > 0 && <i className="unknown" style={{ flexGrow: open }} />}
                  {failed > 0 && <i className="fail" style={{ flexGrow: failed }} />}
                </span>
                <span>{required.length} check{required.length === 1 ? '' : 's'}: {tally}</span>
              </div>
            )}
            {required.length > 0 ? (
              <ul className="sch-checks">
                {required.map((c) => (
                  <li key={c.label} className={c.met === true ? 'met' : c.met === false ? 'fail' : 'unknown'} data-reveal>
                    {c.met === true ? <CheckCircle2 aria-hidden="true" /> : c.met === false ? <XCircle aria-hidden="true" /> : <CircleHelp aria-hidden="true" />}
                    <div>
                      <strong>{c.label}</strong>
                      <span className="sr-only">{c.met === true ? ' (met)' : c.met === false ? ' (not met)' : ' (needs an answer)'}</span>
                      {c.met === false && c.failText && <small>{c.failText}</small>}
                      {c.met === null && c.missing.length > 0 && <small>Needs an answer for {c.missing.map((m) => m.label.toLowerCase()).join(', ')}.{canEdit && <> <Link to="/app/schemes/quiz">Answer the question</Link></>}</small>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="sch-muted">BizGuard cannot check this scheme from your profile yet. Read the eligibility below and on the official page.</p>}
            {preferred.length > 0 && (
              <>
                <h3>Could bring a higher rate or priority</h3>
                <ul className="sch-checks sch-plus">
                  {preferred.map((c) => (
                    <li key={c.label} className={c.met === true ? 'met' : 'neutral'}>
                      {c.met === true ? <CheckCircle2 aria-hidden="true" /> : <Plus aria-hidden="true" />}
                      <div><strong>{c.label}</strong>{c.met === true && <small>Your answers match this.</small>}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3>Eligibility in short</h3>
            <p>{s.eligibility}</p>
          </section>

          <section className="card sch-block" data-reveal>
            <h2><FileText size={18} aria-hidden="true" /> Documents</h2>
            {documents.length === 0 ? (
              <p className="sch-muted">The document list for this scheme is not verified yet. Check the official page or ask the implementing office.</p>
            ) : (
              <>
                {tracker && <p className="sch-muted">{ready.size} of {documents.length} ready. Tick what you have.</p>}
                <ul className="sch-docs">
                  {documents.map((d) => (
                    <li key={d.id}>
                      {tracker && canEdit ? (
                        <label className={`sch-doc-check${ready.has(d.id) ? ' on' : ''}`}>
                          <input type="checkbox" checked={ready.has(d.id)} disabled={busy}
                            onChange={(e) => save({ docsReady: e.target.checked ? [...ready, d.id] : [...ready].filter((x) => x !== d.id) }, true)} />
                          <span className="sch-tick" aria-hidden="true"><Check size={12} /></span>
                          <span><strong>{d.name}</strong>{d.need === 'CONDITIONAL' && <em> if applicable</em>}{d.note && <small>{d.note}</small>}</span>
                        </label>
                      ) : (
                        <span className="sch-doc"><FileText size={15} aria-hidden="true" /><span><strong>{d.name}</strong>{d.need === 'CONDITIONAL' && <em> if applicable</em>}{d.note && <small>{d.note}</small>}</span></span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card sch-block" data-reveal>
            <h2>How to apply</h2>
            {s.howToApply && <p>{s.howToApply}</p>}
            <div className="sch-links">
              <OfficialLink href={s.applicationUrl} label="Apply on the official site" />
              {s.sourceUrl && s.sourceUrl !== s.applicationUrl && <OfficialLink href={s.sourceUrl} label="Official scheme page" />}
              {s.guidelineUrl && <OfficialLink href={s.guidelineUrl} label="Guidelines (PDF)" />}
            </div>
            <Notice tone={s.verification === 'VERIFIED' ? 'success' : 'warning'} title={s.verification === 'VERIFIED' ? 'Checked against the official source' : 'Confirm before you apply'}>
              {s.verificationNote ?? 'Confirm the current terms on the official page.'}{s.linkCheckedOn && ` Last link check: ${fmtDate(s.linkCheckedOn)}.`}
            </Notice>
          </section>
        </div>

        <aside className="sch-side">
          {tracker ? (
            <TrackerPanel key={tracker.updatedAt} tracker={tracker} docs={documents.length} canEdit={canEdit} busy={busy} onSave={save} onRemove={remove} />
          ) : (
            <div className="card sch-block">
              <h2>Track this scheme</h2>
              <p className="sch-muted">Save it to My applications to tick off documents, record your application number and get reminders before your dates.</p>
              {canEdit && match.result !== 'OTHER_STATE' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={track}><BookmarkPlus size={16} /> Save</button>}
            </div>
          )}
          {role === 'ADMIN' && <AdminVerify code={s.code} verification={s.verification} onDone={load} />}
        </aside>
      </div>
      <SchemeDisclaimer />
    </div>
  )
}

function TrackerPanel({ tracker, docs, canEdit, busy, onSave, onRemove }: {
  tracker: NonNullable<Detail['tracker']>; docs: number; canEdit: boolean; busy: boolean
  onSave: (patch: Record<string, unknown>) => void; onRemove: () => void
}) {
  const [status, setStatus] = useState<TrackerStatus>(tracker.status)
  const [applicationNo, setApplicationNo] = useState(tracker.applicationNo ?? '')
  const [appliedOn, setAppliedOn] = useState(tracker.appliedOn ?? '')
  const [nextDate, setNextDate] = useState(tracker.nextDate ?? '')
  const [nextDateLabel, setNextDateLabel] = useState(tracker.nextDateLabel ?? '')
  const [notes, setNotes] = useState(tracker.notes ?? '')

  return (
    <form className="card sch-block sch-tracker" onSubmit={(e) => {
      e.preventDefault()
      onSave({ status, applicationNo: applicationNo || null, appliedOn: appliedOn || null, nextDate: nextDate || null, nextDateLabel: nextDateLabel || null, notes: notes || null })
    }}>
      <h2>My application</h2>
      <StageSteps status={tracker.status} />
      {docs > 0 && <p className="sch-progress"><span style={{ width: `${Math.round((tracker.docsReady.length / docs) * 100)}%` }} /><b>{tracker.docsReady.length}/{docs} documents ready</b></p>}
      <Dropdown id="trk-status" label="Status" value={status} onChange={(v) => setStatus(v as TrackerStatus)} disabled={!canEdit}
        options={TRACKER_ORDER.map((t) => ({ value: t, label: TRACKER_LABEL[t] }))} />
      <div className="field">
        <label htmlFor="trk-no">Application number</label>
        <input id="trk-no" value={applicationNo} maxLength={80} disabled={!canEdit} onChange={(e) => setApplicationNo(e.target.value)} />
      </div>
      <DatePicker id="trk-applied" label="Applied on" value={appliedOn} onChange={setAppliedOn} />
      <DatePicker id="trk-next" label="Next date (deadline or follow-up)" value={nextDate} onChange={setNextDate} />
      <div className="field">
        <label htmlFor="trk-next-label">What is due then</label>
        <input id="trk-next-label" value={nextDateLabel} maxLength={120} placeholder="e.g. Application deadline, bank interview" disabled={!canEdit} onChange={(e) => setNextDateLabel(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="trk-notes">Notes</label>
        <textarea id="trk-notes" rows={3} value={notes} maxLength={2000} disabled={!canEdit} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <p className="sch-muted sch-small">BizGuard reminds you 7 days and 1 day before the next date, and shows it on the calendar.</p>
      {canEdit && (
        <div className="sch-tracker-actions">
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}><Trash2 size={15} /> Remove</button>
        </div>
      )}
    </form>
  )
}

function AdminVerify({ code, verification, onDone }: { code: string; verification: 'VERIFIED' | 'NEEDS_VERIFICATION'; onDone: () => void }) {
  const [value, setValue] = useState<string>(verification)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form className="card sch-block" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      try {
        await api(`/schemes/admin/${code}/verify`, { method: 'PUT', body: JSON.stringify({ verification: value, note: note.trim() || null }) })
        toast.success('Source check saved')
        onDone()
      } catch (err) {
        toast.fromError(err, { what: 'save the source check' })
      } finally {
        setBusy(false)
      }
    }}>
      <h2><ShieldCheck size={18} aria-hidden="true" /> Source check (admin)</h2>
      <Dropdown id="adm-ver" label="Result" value={value} onChange={setValue}
        options={[{ value: 'VERIFIED', label: 'Checked against the official source' }, { value: 'NEEDS_VERIFICATION', label: 'Needs verification' }]} />
      <div className="field">
        <label htmlFor="adm-note">What you checked</label>
        <textarea id="adm-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-secondary btn-sm" disabled={busy}>Save check</button>
    </form>
  )
}
