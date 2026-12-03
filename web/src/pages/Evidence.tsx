import { ArrowRight, ClipboardCheck, ClipboardPlus, Download, FileCheck2, FileText, Info, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { Disclaimer } from '../components/Disclaimer'
import { ErrorScreen, fullPageError } from '../components/ErrorScreen'
import { LoadError } from '../components/Feedback'
import { HexPattern } from '../components/Honeycomb'
import { useTitle } from '../components/hooks'
import { CountUp, useReveal } from '../components/motion'
import { api, ApiError } from '../lib/api'
import { toast } from '../lib/feedback'
import { fmtDate } from '../lib/licences'
import { supabase } from '../lib/supabase'
import { LoadingScreen } from '../components/LoadingScreen'
import { Dropdown } from '../components/form/Dropdown'

type Status = 'MISSING' | 'PARTIAL' | 'SUBMITTED' | 'VERIFIED' | 'EXPIRED'
interface Item {
  requirementId: number; code: string; title: string; summary: string | null; weight: number; draft: boolean; sourceUrl: string | null
  storedStatus: Status; status: Status; updatedAt: string | null
  document: { document_id: number; title: string; expiry_date: string | null; review_date: string | null; uploaded_at: string } | null
}
interface Readiness { score: number | null; achieved: number; totalWeight: number }
interface Data {
  profileComplete: boolean
  frameworks: { code: string; name: string; label: string; readiness: Readiness; items: Item[] }[]
  overall: Readiness
  gaps: { requirementId: number; title: string; weight: number; status: Status; shortfall: number }[]
}

const STATUS_META: Record<Status, { label: string; badge: string }> = {
  MISSING: { label: 'Missing', badge: 'neutral' }, PARTIAL: { label: 'Partial', badge: 'review' }, SUBMITTED: { label: 'Submitted', badge: 'info' },
  VERIFIED: { label: 'Verified', badge: 'ok' }, EXPIRED: { label: 'Expired', badge: 'risk' },
}
const WEIGHT = { 3: 'Critical', 2: 'High', 1: 'Medium' } as Record<number, string>
const ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp'
/** Proof still to collect: these are the gaps a task can close. */
const isGap = (s: Status) => s === 'MISSING' || s === 'PARTIAL' || s === 'EXPIRED'
const PRIORITY_FOR = { 3: 'HIGH', 2: 'MEDIUM', 1: 'LOW' } as Record<number, string>
const inTwoWeeks = () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
interface OpenTask { id: number; requirementId: number | null; status: string }

function Ring({ score, size = 132 }: { score: number | null; size?: number }) {
  const r = 52; const len = 2 * Math.PI * r; const pct = (score ?? 0) / 100
  return (
    <div className="lic-ring" style={{ width: size, height: size }} role="img" aria-label={score === null ? 'No readiness score yet' : `Readiness ${score}%`}>
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={r} className="lic-ring-track" />
        <circle cx="64" cy="64" r={r} className="lic-ring-fill" style={{ strokeDasharray: len, '--ring-off': len * (1 - pct), '--ring-len': len } as CSSProperties} />
      </svg>
      <div className="lic-ring-c">{score === null ? <span className="lic-ring-n">–</span> : <span className="lic-ring-n"><CountUp value={Math.round(score)} />%</span>}<span>readiness</span></div>
    </div>
  )
}

/**
 * Evidence: the proof behind each requirement of the frameworks that may apply, and the readiness
 * score (weights 3/2/1, evidence 1.0/0.7/0.4/0/0). Readiness is not compliance.
 */
export function Evidence() {
  useTitle('Evidence')
  const { me } = useAuth()
  const manager = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const canWork = manager || me?.user.role === 'EMPLOYEE'
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [tasks, setTasks] = useState<Map<number, OpenTask>>(new Map())
  const [making, setMaking] = useState<number | 'all' | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const target = useRef<Item | null>(null)
  const root = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    setError(null)
    api<Data>('/evidence').then(setD, setError)
    api<{ tasks: OpenTask[] }>('/tasks').then((r) => setTasks(new Map(r.tasks.filter((t) => t.requirementId && t.status !== 'DONE').map((t) => [t.requirementId as number, t])))).catch(() => setTasks(new Map()))
  }, [])
  useEffect(load, [load])
  useReveal(root, [d])

  async function setStatus(i: Item, status: Status) {
    try { await api(`/evidence/${i.requirementId}`, { method: 'PUT', body: JSON.stringify({ status }) }); load() }
    catch (err) { toast.fromError(err, { what: 'update the status' }) }
  }

  async function makeTask(i: Pick<Item, 'requirementId' | 'title' | 'weight'>) {
    await api('/tasks', { method: 'POST', body: JSON.stringify({ title: `Add proof: ${i.title}`.slice(0, 200), priority: PRIORITY_FOR[i.weight] ?? 'MEDIUM', dueDate: inTwoWeeks(), requirementId: i.requirementId }) })
  }

  async function createTask(i: Item) {
    setMaking(i.requirementId)
    try { await makeTask(i); toast.success('Task created', 'Due in two weeks. Assign it on the Tasks page.'); load() }
    catch (err) { toast.fromError(err, { what: 'create the task' }) }
    finally { setMaking(null) }
  }

  async function createAllTasks(items: Item[]) {
    setMaking('all')
    let made = 0
    try {
      for (const i of items) { await makeTask(i); made++ }
      toast.success(`${made} task${made === 1 ? '' : 's'} created`, 'Each is due in two weeks. Assign owners on the Tasks page.')
    } catch (err) { toast.fromError(err, { what: 'create the tasks' }) }
    finally { setMaking(null); load() }
  }

  async function upload(file: File) {
    const i = target.current
    if (!i) return
    if (!ACCEPT.split(',').includes(file.type)) { toast.kind('validation', 'Upload a PDF, PNG, JPG or WebP file.'); return }
    if (file.size > 10 * 1024 * 1024) { toast.kind('validation', 'Files can be up to 10 MB.'); return }
    setBusy(i.requirementId)
    try {
      const { path, token } = await api<{ path: string; token: string }>('/evidence/upload-url', { method: 'POST', body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }) })
      const up = await supabase.storage.from('evidence').uploadToSignedUrl(path, token, file, { contentType: file.type })
      if (up.error) throw new ApiError(0, 'Upload failed')
      await api(`/evidence/${i.requirementId}/document`, { method: 'POST', body: JSON.stringify({ path, title: file.name.slice(0, 200), contentType: file.type, sizeBytes: file.size, expiryDate: null, reviewDate: null }) })
      toast.success('Proof uploaded', i.title)
      load()
    } catch (err) { toast.fromError(err, { what: 'upload the file' }) }
    finally { setBusy(null); if (input.current) input.current.value = '' }
  }

  async function download(id: number) {
    try { const r = await api<{ url: string }>(`/licences/documents/${id}/url`); window.open(r.url, '_blank', 'noopener') }
    catch (err) { toast.fromError(err, { what: 'open the file' }) }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  const allItems = d?.frameworks.flatMap((f) => f.items) ?? []
  const untasked = allItems.filter((i) => isGap(i.status) && !tasks.has(i.requirementId))

  return (
    <div ref={root} className="lic-page">
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f) }} />
      <div className="page-head">
        <div>
          <h1>Evidence</h1>
          <p>The proof behind each requirement of the frameworks that may apply to you. Better proof raises your readiness score.</p>
        </div>
        <Link className="btn btn-secondary btn-sm" to="/app/tasks">Tasks <ArrowRight size={16} /></Link>
      </div>
      {!!error && <LoadError error={error} what="your evidence" onRetry={load} />}
      {!d && !error && <LoadingScreen inline label="Loading your evidence" sub="Working out your readiness score" />}

      {d && d.frameworks.length === 0 && (
        <div className="card empty"><HexPattern /><div className="icon-tile"><FileCheck2 size={20} /></div>
          <p>{d.profileComplete ? 'No framework is flagged for your business yet, so there is no proof to collect.' : 'Finish your business profile first, so BizGuard knows which frameworks may apply.'}</p>
          <Link className="btn btn-primary btn-sm" to="/app/applicability">See what may apply <ArrowRight size={16} /></Link></div>
      )}

      {d && d.frameworks.length > 0 && (
        <>
          <section className="card ev-hero" data-reveal>
            <Ring score={d.overall.score} />
            <div className="ev-hero-text">
              <p className="lic-kicker">Overall readiness</p>
              <h2>{d.overall.score === null ? 'Not scored yet' : `${d.overall.score}% ready`}</h2>
              <p className="muted">Weighted: Critical counts 3, High 2, Medium 1. Verified proof scores 1.0, Submitted 0.7, Partial 0.4, Missing or Expired 0. This is a readiness estimate, not a compliance certificate.</p>
            </div>
            {d.gaps.length > 0 && (
              <div className="ev-gaps">
                <p className="lic-hero-k">Biggest gaps</p>
                <ol>{d.gaps.slice(0, 4).map((g) => <li key={g.requirementId}><a href={`#ev-${g.requirementId}`}>{g.title}</a><small>{WEIGHT[g.weight]} · {STATUS_META[g.status].label}</small></li>)}</ol>
                {manager && untasked.length > 0 && (
                  <button type="button" className="btn btn-primary btn-sm ev-all" disabled={making !== null} onClick={() => void createAllTasks(untasked)}>
                    <ClipboardPlus size={15} /> {making === 'all' ? 'Creating tasks…' : `Turn ${untasked.length} gap${untasked.length === 1 ? '' : 's'} into tasks`}
                  </button>
                )}
                {manager && untasked.length === 0 && tasks.size > 0 && <Link className="ev-all-done" to="/app/tasks"><ClipboardCheck size={15} aria-hidden="true" /> Every gap has a task</Link>}
              </div>
            )}
          </section>

          {d.frameworks.map((f) => (
            <section key={f.code} className="ap-group" aria-labelledby={`fw-${f.code}`} data-reveal>
              <div className="ev-fw-head">
                <h2 id={`fw-${f.code}`}>{f.name}</h2>
                <span className="ev-fw-score">{f.readiness.score === null ? '–' : `${f.readiness.score}%`}</span>
                <span className="ev-fw-bar" aria-hidden="true"><i style={{ width: `${f.readiness.score ?? 0}%` }} /></span>
              </div>
              <ul className="ev-list">
                {f.items.map((i) => (
                  <li key={i.requirementId} id={`ev-${i.requirementId}`} className={`card ev-row s-${i.status.toLowerCase()}`} data-reveal>
                    <div className="ev-main">
                      <p><b>{i.title}</b> <span className="badge badge-neutral">{WEIGHT[i.weight]}</span>{i.draft && <span className="badge badge-review">Draft wording</span>}</p>
                      {i.summary && <small>{i.summary}</small>}
                      {i.document
                        ? <span className="lic-file ev-file"><FileText size={15} aria-hidden="true" /><span className="lic-file-name">{i.document.title}<small>Uploaded {fmtDate(i.document.uploaded_at)}{i.document.expiry_date && ` · expires ${fmtDate(i.document.expiry_date)}`}</small></span>
                          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Open ${i.document.title}`} onClick={() => void download(i.document!.document_id)}><Download size={15} /></button></span>
                        : <small className="muted">No file yet.</small>}
                    </div>
                    <div className="ev-side">
                      <span className={`badge badge-${STATUS_META[i.status].badge}`}>{STATUS_META[i.status].label}</span>
                      {canWork && (
                        <>
                          <Dropdown compact hideLabel className="dd-end" id={`ev-st-${i.requirementId}`} label={`Status for ${i.title}`}
                            value={i.status === 'EXPIRED' ? i.storedStatus : i.status} onChange={(v) => void setStatus(i, v as Status)}
                            options={[{ value: 'MISSING', label: 'Missing' }, { value: 'PARTIAL', label: 'Partial' }, { value: 'SUBMITTED', label: 'Submitted' },
                              ...(manager ? [{ value: 'VERIFIED', label: 'Verified (reviewed)' }] : [])]} />
                          <button type="button" className="btn btn-secondary btn-sm" disabled={busy === i.requirementId} onClick={() => { target.current = i; input.current?.click() }}><Upload size={15} /> {busy === i.requirementId ? 'Uploading…' : i.document ? 'Replace' : 'Upload'}</button>
                        </>
                      )}
                      {tasks.has(i.requirementId)
                        ? <Link className="ev-task-link" to="/app/tasks"><ClipboardCheck size={15} aria-hidden="true" /> Task open</Link>
                        : manager && isGap(i.status) && (
                          <button type="button" className="btn btn-ghost btn-sm" disabled={making !== null} onClick={() => void createTask(i)}>
                            <ClipboardPlus size={15} /> {making === i.requirementId ? 'Creating…' : 'Create task'}
                          </button>
                        )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="ap-foot"><Info size={16} aria-hidden="true" /> <span>Requirement wording marked Draft has not been verified against the official source yet. <strong>Verified</strong> here means someone in your team reviewed the proof, not that an authority accepted it.</span></p>
          <Disclaimer />
        </>
      )}
    </div>
  )
}
