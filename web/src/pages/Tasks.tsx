import { ArrowRight, CheckCircle2, Circle, ClipboardList, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { Disclaimer } from '../components/Disclaimer'
import { ErrorScreen, fullPageError } from '../components/ErrorScreen'
import { LoadError } from '../components/Feedback'
import { HexPattern } from '../components/Honeycomb'
import { DatePicker } from '../components/form/DatePicker'
import { useTitle } from '../components/hooks'
import { CountUp, useReveal } from '../components/motion'
import { api, ApiError } from '../lib/api'
import { confirmDialog, toast } from '../lib/feedback'
import { daysText, fmtDate } from '../lib/licences'

interface Task {
  id: number; title: string; priority: 'HIGH' | 'MEDIUM' | 'LOW'; status: 'OPEN' | 'IN_PROGRESS' | 'DONE'; dueDate: string | null; createdAt: string
  assigneeId: string | null; assignee: string | null; source: { kind: 'licence' | 'requirement'; label: string; link: string } | null
}
interface Data { tasks: Task[]; people: { id: string; name: string }[] }

const STATUS_LABEL = { OPEN: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' } as const
const PRIORITY_LABEL = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' } as const
const today = () => new Date().toISOString().slice(0, 10)
const daysTo = (d: string) => Math.round((new Date(d).getTime() - new Date(today()).getTime()) / 86400000)

/** Shared task list: compliance gaps, licence renewals and anything added by hand, in one place. */
export function Tasks() {
  useTitle('Tasks')
  const { me } = useAuth()
  const manager = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const canWork = manager || me?.user.role === 'EMPLOYEE'
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [filter, setFilter] = useState<'open' | 'mine' | 'done' | 'all'>('open')
  const [form, setForm] = useState({ title: '', priority: 'MEDIUM', dueDate: '', assigneeId: '' })
  const [formErr, setFormErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  const load = useCallback(() => { setError(null); api<Data>('/tasks').then(setD, setError) }, [])
  useEffect(load, [load])
  useReveal(root, [d, filter])

  const shown = useMemo(() => (d?.tasks ?? []).filter((t) =>
    filter === 'all' ? true : filter === 'done' ? t.status === 'DONE' : filter === 'mine' ? t.assigneeId === me?.user.userId && t.status !== 'DONE' : t.status !== 'DONE'), [d, filter, me])
  const groups = useMemo(() => {
    const g: { key: string; title: string; items: Task[] }[] = [
      { key: 'overdue', title: 'Overdue', items: [] }, { key: 'week', title: 'Due in the next 7 days', items: [] },
      { key: 'later', title: 'Later', items: [] }, { key: 'nodate', title: 'No due date', items: [] }, { key: 'done', title: 'Done', items: [] },
    ]
    for (const t of shown) {
      if (t.status === 'DONE') g[4].items.push(t)
      else if (!t.dueDate) g[3].items.push(t)
      else if (daysTo(t.dueDate) < 0) g[0].items.push(t)
      else if (daysTo(t.dueDate) <= 7) g[1].items.push(t)
      else g[2].items.push(t)
    }
    return g.filter((x) => x.items.length)
  }, [shown])

  const open = (d?.tasks ?? []).filter((t) => t.status !== 'DONE')
  const overdue = open.filter((t) => t.dueDate && daysTo(t.dueDate) < 0).length
  const done = (d?.tasks ?? []).filter((t) => t.status === 'DONE').length

  async function update(t: Task, patch: Partial<Pick<Task, 'status' | 'priority' | 'assigneeId'>>) {
    const prev = d
    setD((x) => x && { ...x, tasks: x.tasks.map((y) => (y.id === t.id ? { ...y, ...patch, assignee: patch.assigneeId !== undefined ? x.people.find((p) => p.id === patch.assigneeId)?.name ?? null : y.assignee } : y)) })
    try {
      await api(`/tasks/${t.id}`, { method: 'PUT', body: JSON.stringify(patch) })
      if (patch.status === 'DONE') toast.success('Task done', t.title)
    } catch (err) { setD(prev); toast.fromError(err, { what: 'update the task' }) }
  }

  async function remove(t: Task) {
    const ok = await confirmDialog({ title: `Delete "${t.title}"?`, message: 'The task is removed for everyone. This cannot be undone. Deleting needs two-step verification.', confirmLabel: 'Delete', tone: 'danger' })
    if (!ok) return
    try { await api(`/tasks/${t.id}`, { method: 'DELETE' }); toast.info('Task deleted'); load() } catch (err) { toast.fromError(err, { what: 'delete the task' }) }
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    if (form.title.trim().length < 3) { setFormErr({ title: 'Give the task a short title' }); return }
    setBusy(true); setFormErr({})
    try {
      await api('/tasks', { method: 'POST', body: JSON.stringify({ title: form.title.trim(), priority: form.priority, dueDate: form.dueDate || null, assigneeId: form.assigneeId || null }) })
      toast.success('Task added', form.title.trim())
      setForm({ title: '', priority: 'MEDIUM', dueDate: '', assigneeId: '' })
      load()
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setFormErr(Object.fromEntries(err.fields.map((f) => [f.field, f.message])))
      toast.fromError(err, { what: 'add the task' })
    } finally { setBusy(false) }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>Tasks</h1>
          <p>Work that closes gaps: compliance proof, licence applications and renewals, and anything your team adds.</p>
        </div>
      </div>
      {!!error && <LoadError error={error} what="your tasks" onRetry={load} />}
      {!d && !error && <div className="skeleton ap-skel" />}

      {d && (
        <>
          <div className="lic-kpis lic-kpis-4">
            <div className="card lic-kpi" data-reveal><CountUp value={open.length} className="lic-kpi-n" /><span className="lic-kpi-l">Open</span></div>
            <div className="card lic-kpi" data-reveal><CountUp value={overdue} className="lic-kpi-n" /><span className="lic-kpi-l">Overdue</span></div>
            <div className="card lic-kpi" data-reveal><CountUp value={open.filter((t) => t.assigneeId === me?.user.userId).length} className="lic-kpi-n" /><span className="lic-kpi-l">Assigned to you</span></div>
            <div className="card lic-kpi" data-reveal><CountUp value={done} className="lic-kpi-n" /><span className="lic-kpi-l">Done</span></div>
          </div>

          {manager && (
            <form className="card tk-new" onSubmit={create} noValidate data-reveal>
              <div className="field tk-new-title">
                <label htmlFor="tk-title">New task</label>
                <input id="tk-title" placeholder="For example: collect rent agreement for shop licence" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} aria-invalid={!!formErr.title} aria-describedby={formErr.title ? 'tk-title-err' : undefined} />
                {formErr.title && <p className="field-error" id="tk-title-err">{formErr.title}</p>}
              </div>
              <div className="field"><label htmlFor="tk-pri">Priority</label>
                <select id="tk-pri" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <DatePicker id="tk-due" label="Due date" value={form.dueDate} onChange={(v) => setForm({ ...form, dueDate: v })} min={today()} />
              <div className="field"><label htmlFor="tk-who">Assign to</label>
                <select id="tk-who" value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}><option value="">Nobody yet</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                {formErr.assigneeId && <p className="field-error">{formErr.assigneeId}</p>}</div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}><Plus size={15} /> {busy ? 'Adding…' : 'Add task'}</button>
            </form>
          )}

          <div className="lic-toolbar">
            <div className="lic-chips" role="group" aria-label="Show tasks">
              {(['open', 'mine', 'done', 'all'] as const).map((f) => <button key={f} type="button" className={`lic-chip${filter === f ? ' on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{{ open: 'Open', mine: 'Mine', done: 'Done', all: 'All' }[f]}</button>)}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="card empty"><HexPattern /><div className="icon-tile"><ClipboardList size={20} /></div>
              <p>{filter === 'done' ? 'No finished tasks yet.' : 'Nothing to do here. Renewal tasks from your licences and tasks your team adds show up in this list.'}</p>
              <Link className="btn btn-secondary btn-sm" to="/app/licences/register">Licence register <ArrowRight size={15} /></Link></div>
          ) : groups.map((g) => (
            <section key={g.key} className={`tk-group g-${g.key}`} aria-labelledby={`tg-${g.key}`}>
              <h2 id={`tg-${g.key}`}>{g.title} <span className="lic-stage-n">{g.items.length}</span></h2>
              <ul className="tk-list">
                {g.items.map((t) => {
                  const mine = t.assigneeId === me?.user.userId
                  const can = manager || (canWork && mine)
                  return (
                    <li key={t.id} className={`card tk-row p-${t.priority.toLowerCase()}${t.status === 'DONE' ? ' done' : ''}`} data-reveal>
                      <button type="button" className="tk-check" disabled={!can} aria-label={t.status === 'DONE' ? `Reopen ${t.title}` : `Mark ${t.title} done`} onClick={() => void update(t, { status: t.status === 'DONE' ? 'OPEN' : 'DONE' })}>
                        {t.status === 'DONE' ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                      </button>
                      <div className="tk-main">
                        <b>{t.title}</b>
                        <small>
                          {t.source && <><Link to={t.source.link}>{t.source.label}</Link> · </>}
                          {t.dueDate ? <span className={t.status !== 'DONE' && daysTo(t.dueDate) < 0 ? 'tk-late' : undefined}>Due {fmtDate(t.dueDate)} ({daysText(daysTo(t.dueDate))})</span> : 'No due date'}
                          {' · '}{t.assignee ?? 'Unassigned'}
                        </small>
                      </div>
                      <span className={`badge badge-${t.priority === 'HIGH' ? 'risk' : t.priority === 'MEDIUM' ? 'review' : 'neutral'}`}>{PRIORITY_LABEL[t.priority]}</span>
                      <label className="lic-select"><span className="sr-only">Status of {t.title}</span>
                        <select value={t.status} disabled={!can} onChange={(e) => void update(t, { status: e.target.value as Task['status'] })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                      {manager && (
                        <label className="lic-select hide-sm"><span className="sr-only">Assignee of {t.title}</span>
                          <select value={t.assigneeId ?? ''} onChange={(e) => void update(t, { assigneeId: e.target.value || null })}><option value="">Unassigned</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                      )}
                      {manager && <button type="button" className="btn btn-ghost btn-sm" aria-label={`Delete ${t.title}`} onClick={() => void remove(t)}><Trash2 size={15} /></button>}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          <Disclaimer />
        </>
      )}
    </div>
  )
}
