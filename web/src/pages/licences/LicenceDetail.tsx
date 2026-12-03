import { Activity, Archive, ArrowLeft, ScanText, X as XIcon, BellRing, Building2, CalendarDays, CalendarPlus, Check, CheckCircle2, Circle, Download, FileText, History, Landmark, ListChecks, Plus, Save, Scale, Trash2, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { scrollToId, useReveal, useScrollSpy } from '../../components/motion'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { DatePicker } from '../../components/form/DatePicker'
import { Meter } from '../../components/charts'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { ExpiryBadge, LicenceDisclaimer, LifecycleBadge, OfficialLink, ResultBadge, VerificationBadge } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { api, ApiError } from '../../lib/api'
import { confirmDialog, toast } from '../../lib/feedback'
import { supabase } from '../../lib/supabase'
import { scanCertificate, type CertSuggestion } from '../../lib/certScan'
import { daysText, fmtDate, LEVEL_LABEL, LIFECYCLE, STATUS_LABEL, type Instance, type LicenceResult, type Reason } from '../../lib/licences'
import { LoadingScreen } from '../../components/LoadingScreen'
import { Dropdown } from '../../components/form/Dropdown'

interface Requirement {
  code: string; version: number; name: string; kind: string; category: string; subcategory: string | null; level: keyof typeof LEVEL_LABEL
  jurisdiction: string; stage: string; obligation: string; summary: string; application_process: string | null; fees_text: string | null
  validity_text: string | null; renewal_text: string | null; renewal_window_days: number | null; source_url: string | null; application_url: string | null
  renewal_url: string | null; legal_source: string | null; legal_ref: string | null; effective_from: string | null; last_verified_on: string | null
  verification: 'VERIFIED' | 'NEEDS_VERIFICATION'; verification_note: string | null; status: string; notes: string | null
  authority: { code: string; name: string; level: string; kind: string; website_url: string | null; note: string | null } | null
}
interface DocReq { doc_req_id: number; name: string; need: 'MANDATORY' | 'CONDITIONAL'; description: string | null; accepted_format: string | null; source_url: string | null; verified_on: string | null }
interface LinkedDoc {
  licence_document_id: number; doc_req_id: number | null; role: string; verification: string; created_at: string
  document: { document_id: number; title: string; content_type: string | null; size_bytes: number | null; uploaded_at: string; expiry_date: string | null } | null
}
interface Detail {
  requirement: Requirement
  versions: { id: number; version: number; status: string; effectiveFrom: string | null; effectiveUntil: string | null; changeReason: string | null; lastVerifiedOn: string | null; verification: string }[]
  docReqs: DocReq[]
  evaluation: { result: LicenceResult; reasons: Reason[]; missing: string[]; noRule: boolean; outOfArea: boolean } | null
  instance: Instance | null
  record: Record<string, string | null> | null
  documents: LinkedDoc[]
  tasks: { task_id: number; title: string; due_date: string | null; status: string; priority: string }[]
  history: { org_licence_id: number; status: string; jurisdiction: string | null; licence_number: string | null; expires_on: string | null; archived_at: string; archived_reason: string | null }[]
  today: string
}

const STAGE_LABEL: Record<string, string> = { PRE_ESTABLISHMENT: 'Before you start', PRE_OPERATION: 'Before you operate', OPERATIONAL: 'Ongoing', RENEWAL: 'Renewal', EVENT: 'When something happens' }
const RAIL = ['NOT_STARTED', 'DOCUMENTS_COLLECTED', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ACTIVE']
const ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp'
const SECTIONS = [
  { id: 'sec-why', label: 'Why it applies', tracked: false },
  { id: 'sec-record', label: 'Your record', tracked: true },
  { id: 'sec-docs', label: 'Documents', tracked: true },
  { id: 'sec-renewal', label: 'Renewal', tracked: true },
  { id: 'sec-official', label: 'Official info', tracked: false },
]
const kb = (n: number | null) => (n ? (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`) : '')

/** One licence or registration in full: why it applies, your record, documents, renewal and official sources. */
export function LicenceDetail() {
  const { code = '' } = useParams()
  const { me } = useAuth()
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState<unknown>(null)
  useTitle(d?.requirement.name ?? 'Licence')
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'

  const load = useCallback(() => {
    setError(null)
    api<Detail>(`/licences/requirements/${encodeURIComponent(code)}`).then(setD, setError)
  }, [code])
  useEffect(load, [load])
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [d])
  const sections = d ? SECTIONS.filter((s) => d.instance || !s.tracked) : []
  const active = useScrollSpy(sections.map((s) => s.id))

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  if (error) return <LoadError error={error} what="this licence" onRetry={load} />
  if (!d) return <LoadingScreen inline label="Opening this licence" sub="Loading the record, documents and dates" />

  const r = d.requirement
  const inst = d.instance

  async function track(status: 'NOT_STARTED' | 'ACTIVE') {
    try {
      await api('/licences/track', { method: 'POST', body: JSON.stringify({ requirementCode: r.code, status }) })
      toast.success('Added to your licence register', status === 'ACTIVE' ? 'Add the number and expiry date below.' : undefined)
      load()
    } catch (err) { toast.fromError(err, { what: 'add it to your register' }) }
  }

  async function archive() {
    if (!inst) return
    const ok = await confirmDialog({ title: `Stop tracking ${r.name}?`, message: 'The record and its documents are archived, not deleted. You can track it again later.', confirmLabel: 'Archive', tone: 'danger' })
    if (!ok) return
    try {
      await api(`/licences/${inst.id}/archive`, { method: 'POST', body: JSON.stringify({ reason: 'No longer tracked (archived by user)' }) })
      toast.info('Archived', `${r.name} was moved to history.`)
      load()
    } catch (err) { toast.fromError(err, { what: 'archive it' }) }
  }

  return (
    <div ref={root} className="lic-page">
      <Link to="/app/licences/needs" className="small-link lic-back"><ArrowLeft size={15} /> What do I need?</Link>
      <div className="page-head lic-detail-head">
        <div>
          <p className="lic-kicker">{r.kind.toLowerCase().replace(/^./, (c) => c.toUpperCase())} · {r.category}{r.subcategory && ` · ${r.subcategory}`}</p>
          <h1>{r.name}</h1>
          <p className="lic-detail-meta">
            <span><Landmark size={15} aria-hidden="true" /> {r.authority?.name ?? 'Authority not set'}</span>
            <span><Building2 size={15} aria-hidden="true" /> {LEVEL_LABEL[r.level]}{r.jurisdiction !== 'IN' && ` · ${r.jurisdiction}`}</span>
            <span>{STAGE_LABEL[r.stage]}</span>
            <span>{r.obligation === 'MANDATORY' ? 'Mandatory' : r.obligation === 'OPTIONAL' ? 'Optional' : 'Conditional'}</span>
          </p>
          <div className="lic-badges">
            {d.evaluation && <ResultBadge result={d.evaluation.result} />}
            <VerificationBadge verification={r.verification} date={r.last_verified_on ? fmtDate(r.last_verified_on) : null} />
            {inst && <LifecycleBadge status={inst.status} />}
            {inst && <ExpiryBadge state={inst.expiry.state} daysLeft={inst.expiry.daysLeft} />}
          </div>
        </div>
        {canEdit && inst && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void archive()}><Archive size={16} /> Stop tracking</button>}
      </div>

      {r.status === 'UNDER_REVIEW' && <Notice tone="warning" title="This requirement is under review">{r.notes ?? 'The rules behind it may be changing. Check the official source before acting.'}</Notice>}
      {r.verification === 'NEEDS_VERIFICATION' && <Notice tone="info" title="Source needs verification">{r.verification_note ?? 'BizGuard could not confirm this record against an official source yet.'} Treat the details below as a starting point.</Notice>}

      <nav className="lic-secnav" aria-label="Sections on this page">
        {sections.map((s) => (
          <button key={s.id} type="button" className={active === s.id ? 'on' : undefined} aria-current={active === s.id ? 'true' : undefined} onClick={() => scrollToId(s.id)}>{s.label}</button>
        ))}
      </nav>

      <div className="lic-detail">
        <div className="lic-detail-main">
          <section className="card lic-panel" aria-labelledby="why-h" id="sec-why" data-reveal>
            <h2 id="why-h" className="lic-side-h">Why BizGuard flagged this</h2>
            <p className="lic-summary">{r.summary}</p>
            {d.evaluation?.outOfArea && <p className="muted">This requirement is for another state than the one in your current business profile.</p>}
            {d.evaluation && d.evaluation.reasons.length > 0 && (
              <ul className="lic-reasons">
                {d.evaluation.reasons.map((x) => (
                  <li key={x.ruleCode}>
                    <span className="code">{x.ruleCode}</span>
                    <div><p>{x.reason}</p>{x.nextStep && <p className="lic-next"><b>Next step:</b> {x.nextStep}</p>}</div>
                  </li>
                ))}
              </ul>
            )}
            {d.evaluation && d.evaluation.missing.length > 0 && (
              <p className="lic-missing">To decide, we need to know {d.evaluation.missing.join(', ')}. {canEdit && <Link to="/app/licences/setup">Answer in Set up my business</Link>}</p>
            )}
            {d.evaluation?.result === 'NOT_INDICATED' && !d.evaluation.missing.length && <p className="muted">Nothing in your current answers points to this. If your business changes, update your answers.</p>}
          </section>

          {!inst && canEdit && (
            <section className="card lic-panel lic-track" data-reveal>
              <h2 className="lic-side-h">Track this in your licence register</h2>
              <p className="muted">Tracking gives you a document checklist, status updates and renewal reminders.</p>
              <div className="lic-track-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void track('NOT_STARTED')}><Plus size={15} /> I need to apply</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void track('ACTIVE')}><CheckCircle2 size={15} /> I already have it</button>
              </div>
            </section>
          )}

          {inst && d.record && <RecordPanel inst={inst} record={d.record} canEdit={canEdit} onSaved={load} />}
          {inst && <DocumentsPanel d={d} inst={inst} canEdit={canEdit} onChanged={load} />}
          {inst && <RenewalPanel d={d} inst={inst} canEdit={canEdit} onChanged={load} />}
        </div>

        <aside className="lic-detail-side">
          <section className="card lic-panel" aria-labelledby="off-h" id="sec-official" data-reveal>
            <h2 id="off-h" className="lic-side-h"><Scale size={17} aria-hidden="true" /> Official information</h2>
            <dl className="lic-facts">
              <div><dt>Authority</dt><dd>{r.authority?.name ?? '–'}{r.authority?.note && <small>{r.authority.note}</small>}</dd></div>
              <div><dt>Authority website</dt><dd><OfficialLink href={r.authority?.website_url ?? null} label="Website" /></dd></div>
              <div><dt>Information source</dt><dd><OfficialLink href={r.source_url} label="Official source" /></dd></div>
              <div><dt>Apply</dt><dd><OfficialLink href={r.application_url} label="Application portal" /></dd></div>
              <div><dt>Renew</dt><dd><OfficialLink href={r.renewal_url} label="Renewal page" /></dd></div>
              <div><dt>Legal source</dt><dd>{r.legal_source ?? <span className="muted">Needs verification</span>}{r.legal_ref && <small>{r.legal_ref}</small>}</dd></div>
              <div><dt>How to apply</dt><dd>{r.application_process ?? <span className="muted">Not yet verified</span>}</dd></div>
              <div><dt>Fees</dt><dd>{r.fees_text ?? <span className="muted">Not stated by a verified source</span>}</dd></div>
              <div><dt>Validity</dt><dd>{r.validity_text ?? <span className="muted">Not stated by a verified source</span>}</dd></div>
              <div><dt>Renewal rule</dt><dd>{r.renewal_text ?? <span className="muted">Not stated by a verified source</span>}{r.renewal_window_days && <small>Legal renewal window: {r.renewal_window_days} days</small>}</dd></div>
              <div><dt>Last verified</dt><dd>{r.last_verified_on ? fmtDate(r.last_verified_on) : <span className="muted">Never</span>}</dd></div>
              <div><dt>Version</dt><dd>v{r.version}{r.effective_from && <small>Effective {fmtDate(r.effective_from)}</small>}</dd></div>
            </dl>
            {r.notes && r.status !== 'UNDER_REVIEW' && <p className="lic-note">{r.notes}</p>}
          </section>

          <section className="card lic-panel" aria-labelledby="ver-h" data-reveal>
            <h2 id="ver-h" className="lic-side-h"><History size={17} aria-hidden="true" /> Version history</h2>
            <ol className="lic-versions">
              {d.versions.map((v) => (
                <li key={v.id} className={v.status === 'ACTIVE' || v.status === 'UNDER_REVIEW' ? 'now' : undefined}>
                  <b>v{v.version}</b> <span className="muted">{v.status.toLowerCase().replace('_', ' ')}</span>
                  <small>{v.effectiveFrom ? `From ${fmtDate(v.effectiveFrom)}` : 'Effective date not recorded'}{v.effectiveUntil && ` until ${fmtDate(v.effectiveUntil)}`}{v.changeReason && ` · ${v.changeReason}`}</small>
                </li>
              ))}
            </ol>
          </section>

          {inst && <ActivityPanel id={inst.id} refreshKey={d} />}

          {d.history.length > 0 && (
            <section className="card lic-panel">
              <h2 className="lic-side-h"><Archive size={17} aria-hidden="true" /> Your archived records</h2>
              <ul className="lic-side-list">
                {d.history.map((h) => <li key={h.org_licence_id}><span>{STATUS_LABEL[h.status] ?? h.status}{h.licence_number && ` · ${h.licence_number}`}</span><small>{h.archived_reason} · {fmtDate(h.archived_at)}</small></li>)}
              </ul>
            </section>
          )}
        </aside>
      </div>
      <LicenceDisclaimer />
    </div>
  )
}

const ACTION_LABEL: Record<string, string> = {
  LICENCE_TRACKED: 'Added to the register', LICENCE_UPDATED: 'Record updated', LICENCE_ARCHIVED: 'Stopped tracking',
  LICENCE_DOCUMENT_ADDED: 'Document added', LICENCE_DOCUMENT_REMOVED: 'Document removed', RENEWAL_TASK_CREATED: 'Renewal task created', RENEWAL_TASK_DONE: 'Renewal task done',
}

/** Who changed what on this licence, newest first. */
function ActivityPanel({ id, refreshKey }: { id: number; refreshKey: unknown }) {
  const [items, setItems] = useState<{ id: number; action: string; detail: string | null; at: string; by: string }[] | null>(null)
  useEffect(() => { api<{ items: NonNullable<typeof items> }>(`/licences/${id}/activity`).then((r) => setItems(r.items), () => setItems([])) }, [id, refreshKey])
  return (
    <section className="card lic-panel" aria-labelledby="act-h" data-reveal>
      <h2 id="act-h" className="lic-side-h"><Activity size={17} aria-hidden="true" /> Activity</h2>
      {items === null ? <div className="skeleton" /> : items.length === 0 ? <p className="muted">No changes recorded yet.</p> : (
        <ol className="lic-activity">
          {items.slice(0, 12).map((a) => (
            <li key={a.id}>
              <b>{ACTION_LABEL[a.action] ?? a.action.toLowerCase().replace(/_/g, ' ')}</b>
              {a.detail && <span>{a.detail}</span>}
              <small>{a.by} · {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function RecordPanel({ inst, record, canEdit, onSaved }: { inst: Instance; record: Record<string, string | null>; canEdit: boolean; onSaved: () => void }) {
  const [f, setF] = useState(() => ({
    status: inst.storedStatus, licenceNumber: record.licence_number ?? '', issuedOn: record.issued_on ?? '', effectiveOn: record.effective_on ?? '',
    expiresOn: record.expires_on ?? '', applicationNo: record.application_no ?? '', submittedOn: record.submitted_on ?? '',
    applicationDeadline: record.application_deadline ?? '', remarks: record.remarks ?? '',
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (v: string) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })) }
  const railAt = RAIL.indexOf(inst.status === 'RENEWAL_DUE' ? 'ACTIVE' : inst.status)
  const scanInput = useRef<HTMLInputElement>(null)
  const [scan, setScan] = useState<CertSuggestion | null>(null)
  const [scanning, setScanning] = useState(false)

  async function readCertificate(file: File) {
    if (file.type !== 'application/pdf') { toast.warning('PDF only', 'The reader works on PDF certificates with real text. Enter the details by hand for photos.'); return }
    setScanning(true)
    try {
      const s = await scanCertificate(file)
      if (!s.textFound) toast.info('No text found', 'This PDF looks like a scanned image, so there is nothing to read. Enter the details by hand.')
      else if (!s.licenceNumber && !s.expiresOn && !s.issuedOn) toast.info('Nothing recognised', 'BizGuard could not find a number or dates it is confident about. Enter them by hand.')
      else setScan(s)
    } catch {
      toast.error('Could not read the PDF', 'The file may be protected or damaged. Enter the details by hand.')
    } finally { setScanning(false) }
  }

  function useScan() {
    if (!scan) return
    setF((s) => ({ ...s, licenceNumber: scan.licenceNumber ?? s.licenceNumber, issuedOn: scan.issuedOn ?? s.issuedOn, expiresOn: scan.expiresOn ?? s.expiresOn }))
    setScan(null)
    toast.info('Details filled in', 'Check them against the certificate, then press Save record.')
  }

  async function save(ev: FormEvent) {
    ev.preventDefault()
    if (f.issuedOn && f.expiresOn && f.expiresOn < f.issuedOn) { setErrors({ expiresOn: 'Expiry must be on or after the issue date' }); return }
    setBusy(true)
    const n = (v: string) => (v.trim() ? v.trim() : null)
    try {
      await api(`/licences/${inst.id}`, { method: 'PUT', body: JSON.stringify({
        status: f.status, licenceNumber: n(f.licenceNumber), issuedOn: n(f.issuedOn), effectiveOn: n(f.effectiveOn), expiresOn: n(f.expiresOn),
        applicationNo: n(f.applicationNo), submittedOn: n(f.submittedOn), applicationDeadline: n(f.applicationDeadline), remarks: n(f.remarks),
      }) })
      toast.success('Licence record saved')
      onSaved()
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setErrors(Object.fromEntries(err.fields.map((x) => [x.field, x.message])))
      toast.fromError(err, { what: 'save the licence record' })
    } finally { setBusy(false) }
  }

  return (
    <section className="card lic-panel" aria-labelledby="rec-h" id="sec-record" data-reveal>
      <h2 id="rec-h" className="lic-side-h"><ListChecks size={17} aria-hidden="true" /> Your record</h2>
      <ol className="lic-rail" aria-label="Application progress">
        {RAIL.map((s, i) => (
          <li key={s} className={railAt >= 0 && i < railAt ? 'done' : i === railAt ? 'now' : undefined} aria-current={i === railAt ? 'step' : undefined}>
            <span className="lic-rail-dot" aria-hidden="true">{railAt >= 0 && i < railAt ? <Check size={12} /> : <Circle size={8} />}</span>
            <span>{STATUS_LABEL[s]}</span>
          </li>
        ))}
      </ol>
      {railAt < 0 && <p className="muted">Current status: {STATUS_LABEL[inst.status] ?? inst.status}</p>}
      {canEdit && (
        <div className="lic-scan">
          <input ref={scanInput} type="file" accept="application/pdf" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void readCertificate(file) }} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => scanInput.current?.click()} disabled={scanning}><ScanText size={15} /> {scanning ? 'Reading…' : 'Read details from a certificate PDF'}</button>
          <small className="muted">The PDF is read on your device and not uploaded. You confirm every value before saving.</small>
        </div>
      )}
      {scan && (
        <div className="lic-scan-result" role="status">
          <div className="lic-scan-head"><b>BizGuard found these in the certificate</b><button type="button" className="btn btn-ghost btn-sm" onClick={() => setScan(null)} aria-label="Dismiss suggestions"><XIcon size={15} /></button></div>
          <dl>
            <div><dt>{scan.numberLabel ?? 'Number'}</dt><dd>{scan.licenceNumber ?? <span className="muted">Not found</span>}</dd></div>
            <div><dt>Issue date</dt><dd>{scan.issuedOn ? fmtDate(scan.issuedOn) : <span className="muted">Not found</span>}</dd></div>
            <div><dt>Expiry date</dt><dd>{scan.expiresOn ? fmtDate(scan.expiresOn) : <span className="muted">Not found</span>}</dd></div>
          </dl>
          {scan.evidence.length > 0 && <ul className="lic-scan-quotes">{scan.evidence.map((e) => <li key={e.field}><small>{e.field}:</small> “…{e.snippet}…”</li>)}</ul>}
          <div className="lic-track-actions"><button type="button" className="btn btn-primary btn-sm" onClick={useScan}>Fill these in</button><span className="muted lic-small">Nothing is saved until you press Save record.</span></div>
        </div>
      )}
      <form className="form-grid lic-form" onSubmit={save} noValidate>
        <Dropdown id="lic-status" label="Status" value={f.status} onChange={(v) => set('status')(v)} disabled={!canEdit}
          options={LIFECYCLE.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
        <div className="field">
          <label htmlFor="lic-number">Licence / registration number</label>
          <input id="lic-number" value={f.licenceNumber} onChange={(e) => set('licenceNumber')(e.target.value)} maxLength={80} disabled={!canEdit} />
        </div>
        <DatePicker id="lic-issued" label="Issue date" value={f.issuedOn} onChange={set('issuedOn')} max={new Date().toISOString().slice(0, 10)} />
        <DatePicker id="lic-effective" label="Effective from" value={f.effectiveOn} onChange={set('effectiveOn')} />
        <DatePicker id="lic-expires" label="Expiry date" value={f.expiresOn} onChange={set('expiresOn')} error={errors.expiresOn} min="2000-01-01" max="2100-12-31" />
        <div className="field">
          <label htmlFor="lic-appno">Application number</label>
          <input id="lic-appno" value={f.applicationNo} onChange={(e) => set('applicationNo')(e.target.value)} maxLength={80} disabled={!canEdit} />
        </div>
        <DatePicker id="lic-submitted" label="Submission date" value={f.submittedOn} onChange={set('submittedOn')} max={new Date().toISOString().slice(0, 10)} />
        <DatePicker id="lic-deadline" label="Application deadline" value={f.applicationDeadline} onChange={set('applicationDeadline')} min="2000-01-01" max="2100-12-31" />
        <div className="field span-2">
          <label htmlFor="lic-remarks">Remarks</label>
          <textarea id="lic-remarks" rows={3} value={f.remarks} onChange={(e) => set('remarks')(e.target.value)} maxLength={2000} disabled={!canEdit} />
        </div>
        {canEdit && <div className="span-2 lic-form-actions"><button type="submit" className="btn btn-primary btn-sm" disabled={busy}><Save size={15} /> {busy ? 'Saving…' : 'Save record'}</button></div>}
      </form>
    </section>
  )
}

function DocumentsPanel({ d, inst, canEdit, onChanged }: { d: Detail; inst: Instance; canEdit: boolean; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<{ docReqId: number | null; role: string; label: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const byReq = new Map<number, LinkedDoc[]>()
  for (const x of d.documents) if (x.doc_req_id !== null) byReq.set(x.doc_req_id, [...(byReq.get(x.doc_req_id) ?? []), x])
  const others = d.documents.filter((x) => x.doc_req_id === null)
  const mandatory = d.docReqs.filter((x) => x.need === 'MANDATORY')

  function pick(t: { docReqId: number | null; role: string; label: string }) {
    setTarget(t)
    input.current?.click()
  }

  async function upload(file: File) {
    if (!target) return
    if (!ACCEPT.split(',').includes(file.type)) { toast.kind('validation', 'Upload a PDF, PNG, JPG or WebP file.'); return }
    if (file.size > 10 * 1024 * 1024) { toast.kind('validation', 'Files can be up to 10 MB.'); return }
    setBusy(target.label)
    try {
      const { path, token } = await api<{ path: string; token: string }>(`/licences/${inst.id}/upload-url`, { method: 'POST', body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }) })
      const up = await supabase.storage.from('evidence').uploadToSignedUrl(path, token, file, { contentType: file.type })
      if (up.error) throw new ApiError(0, 'Upload failed')
      await api(`/licences/${inst.id}/documents`, { method: 'POST', body: JSON.stringify({ path, title: target.docReqId ? target.label : file.name.slice(0, 200), contentType: file.type, sizeBytes: file.size, docReqId: target.docReqId, role: target.role, expiryDate: null }) })
      toast.success('Document uploaded', target.label)
      onChanged()
    } catch (err) {
      toast.fromError(err, { what: 'upload the document' })
    } finally {
      setBusy(null)
      if (input.current) input.current.value = ''
    }
  }

  async function download(documentId: number) {
    try {
      const { url } = await api<{ url: string }>(`/licences/documents/${documentId}/url`)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) { toast.fromError(err) }
  }

  async function remove(x: LinkedDoc) {
    const ok = await confirmDialog({ title: 'Remove this document from the licence?', message: 'The file stays in your documents; only the link to this licence is removed. This needs two-step verification.', confirmLabel: 'Remove', tone: 'danger' })
    if (!ok) return
    try {
      await api(`/licences/${inst.id}/documents/${x.licence_document_id}`, { method: 'DELETE' })
      toast.info('Document removed from this licence')
      onChanged()
    } catch (err) { toast.fromError(err, { what: 'remove the document' }) }
  }

  const DocRow = ({ x }: { x: LinkedDoc }) => (
    <li className="lic-file">
      <FileText size={16} aria-hidden="true" />
      <span className="lic-file-name">{x.document?.title ?? 'Document'}<small>{fmtDate(x.document?.uploaded_at ?? x.created_at)} {kb(x.document?.size_bytes ?? null)}</small></span>
      {x.document && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void download(x.document!.document_id)} aria-label={`Download ${x.document.title}`}><Download size={15} /></button>}
      {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void remove(x)} aria-label={`Remove ${x.document?.title ?? 'document'}`}><Trash2 size={15} /></button>}
    </li>
  )

  return (
    <section className="card lic-panel" aria-labelledby="docs-h" id="sec-docs" data-reveal>
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file) }} />
      <h2 id="docs-h" className="lic-side-h"><FileText size={17} aria-hidden="true" /> Document checklist</h2>
      {d.docReqs.length > 0 ? (
        <>
          <Meter value={inst.docsDone} max={Math.max(1, mandatory.length)} label="Application readiness" note={`${inst.docsDone} of ${mandatory.length} required documents added. Based on the official checklist below.`} />
          <ul className="lic-checklist">
            {d.docReqs.map((q) => {
              const files = byReq.get(q.doc_req_id) ?? []
              const done = files.length > 0
              return (
                <li key={q.doc_req_id} className={done ? 'done' : undefined}>
                  <span className="lic-check" aria-hidden="true">{done ? <Check size={13} /> : null}</span>
                  <div className="lic-check-body">
                    <p><b>{q.name}</b> <span className={`badge badge-${q.need === 'MANDATORY' ? 'info' : 'neutral'}`}>{q.need === 'MANDATORY' ? 'Required' : 'Conditional'}</span><span className="sr-only">{done ? ' (added)' : ' (missing)'}</span></p>
                    {q.description && <small>{q.description}</small>}
                    <small>{q.accepted_format && `Format: ${q.accepted_format} · `}Source: {q.source_url ? <a href={q.source_url} target="_blank" rel="noopener noreferrer">official page</a> : 'needs verification'}{q.verified_on && `, checked ${fmtDate(q.verified_on)}`}</small>
                    {files.length > 0 && <ul className="lic-files">{files.map((x) => <DocRow key={x.licence_document_id} x={x} />)}</ul>}
                  </div>
                  {canEdit && <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => pick({ docReqId: q.doc_req_id, role: 'SUPPORTING', label: q.name })}><Upload size={15} /> {busy === q.name ? 'Uploading…' : 'Upload'}</button>}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="lic-missing">The official document list for this approval has not been verified yet, so BizGuard does not list required documents. Check the official source, and upload what you have below.</p>
      )}

      <div className="lic-other">
        <div className="lic-other-head">
          <h3>Certificate and other files</h3>
          {canEdit && (
            <div className="lic-track-actions">
              <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => pick({ docReqId: null, role: 'CERTIFICATE', label: 'Certificate' })}><Upload size={15} /> {busy === 'Certificate' ? 'Uploading…' : 'Upload certificate'}</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => pick({ docReqId: null, role: 'SUPPORTING', label: 'Supporting document' })}><Plus size={15} /> Other file</button>
            </div>
          )}
        </div>
        {others.length ? <ul className="lic-files">{others.map((x) => <DocRow key={x.licence_document_id} x={x} />)}</ul> : <p className="muted">No other files yet. PDF, PNG, JPG or WebP, up to 10 MB, stored privately.</p>}
      </div>
    </section>
  )
}

function RenewalPanel({ d, inst, canEdit, onChanged }: { d: Detail; inst: Instance; canEdit: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const reminders = inst.expiresOn ? [90, 60, 30, 7].map((n) => {
    const dt = new Date(`${inst.expiresOn}T00:00:00`); dt.setDate(dt.getDate() - n)
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    return { n, iso, past: iso < d.today }
  }) : []

  async function task() {
    setBusy(true)
    try {
      await api(`/licences/${inst.id}/renewal-task`, { method: 'POST' })
      toast.success('Renewal task created', 'It is in your task list with a due date.')
      onChanged()
    } catch (err) { toast.fromError(err, { what: 'create the renewal task' }) } finally { setBusy(false) }
  }

  return (
    <section className="card lic-panel" aria-labelledby="ren-h" id="sec-renewal" data-reveal>
      <h2 id="ren-h" className="lic-side-h"><BellRing size={17} aria-hidden="true" /> Expiry and renewal</h2>
      {!inst.expiresOn ? (
        <p className="muted">No expiry date recorded. {d.requirement.validity_text ? `Validity: ${d.requirement.validity_text}` : 'Add the expiry date from your certificate in Your record to get reminders.'}</p>
      ) : (
        <>
          {(inst.expiry.state === 'CRITICAL' || inst.expiry.state === 'DUE_SOON' || inst.expiry.state === 'EXPIRED') && (
            <Notice tone="warning" title={inst.expiry.state === 'EXPIRED' ? `${d.requirement.name} expired ${daysText(inst.expiry.daysLeft)}` : `${d.requirement.name} expires ${daysText(inst.expiry.daysLeft)}`}>
              Recommended action: begin the renewal process.{d.requirement.renewal_url ? '' : ' The official renewal link is not verified yet; check the authority’s site.'}
            </Notice>
          )}
          <p className="lic-expiry-line">Expires <b>{fmtDate(inst.expiresOn)}</b> <ExpiryBadge state={inst.expiry.state} daysLeft={inst.expiry.daysLeft} /></p>
          <p className="muted lic-small">BizGuard reminds you {reminders.map((x) => `${x.n}`).join(', ')} days before (our reminder policy).{d.requirement.renewal_window_days ? ` The authority's own renewal window is ${d.requirement.renewal_window_days} days.` : ' No legal renewal window is recorded for this approval.'}</p>
          <ul className="lic-reminders">
            {reminders.map((x) => <li key={x.n} className={x.past ? 'past' : undefined}><CalendarPlus size={14} aria-hidden="true" /> {fmtDate(x.iso)} <small>{x.n} days before</small></li>)}
          </ul>
        </>
      )}
      <div className="lic-track-actions">
        {canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={() => void task()} disabled={busy}><CalendarPlus size={15} /> {busy ? 'Creating…' : 'Create renewal task'}</button>}
        <Link className="btn btn-ghost btn-sm" to="/app/licences/calendar"><CalendarDays size={15} /> View calendar</Link>
      </div>
      {d.tasks.length > 0 && (
        <ul className="lic-side-list lic-tasks">
          {d.tasks.map((t) => <li key={t.task_id}><span>{t.title}</span><small>{t.status === 'DONE' ? 'Done' : `Due ${fmtDate(t.due_date)}`} · {t.priority.toLowerCase()} priority</small></li>)}
        </ul>
      )}
    </section>
  )
}
