import { BellRing, CalendarPlus, Landmark, CalendarClock, ChevronLeft, ChevronRight, ClipboardCheck, FileClock, FileText, Hourglass } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { LicenceDisclaimer } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { api } from '../../lib/api'
import { fmtDate, type CalendarEvent } from '../../lib/licences'
import { buildIcs, downloadIcs } from '../../lib/ics'
import { toast } from '../../lib/feedback'

type Kind = CalendarEvent['kind']
const KINDS: { kind: Kind; label: string; icon: ReactNode }[] = [
  { kind: 'LICENCE_EXPIRY', label: 'Licence expiry', icon: <FileClock size={14} /> },
  { kind: 'RENEWAL_REMINDER', label: 'Renewal reminder', icon: <BellRing size={14} /> },
  { kind: 'APPLICATION_DEADLINE', label: 'Application deadline', icon: <Hourglass size={14} /> },
  { kind: 'DOCUMENT_EXPIRY', label: 'Document expiry', icon: <FileText size={14} /> },
  { kind: 'DOCUMENT_REVIEW', label: 'Review date', icon: <CalendarClock size={14} /> },
  { kind: 'TASK_DUE', label: 'Task due', icon: <ClipboardCheck size={14} /> },
  { kind: 'SCHEME_DATE', label: 'Scheme date', icon: <Landmark size={14} /> },
]
const ICON = Object.fromEntries(KINDS.map((k) => [k.kind, k.icon])) as Record<Kind, ReactNode>
const LABEL = Object.fromEntries(KINDS.map((k) => [k.kind, k.label])) as Record<Kind, string>

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * Unified compliance and licence calendar. Events are derived on the server from licences,
 * documents, tasks and tracked schemes; nothing here stores its own dates.
 */
export function LicenceCalendar() {
  useTitle('Calendar')
  const now = new Date()
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const [events, setEvents] = useState<CalendarEvent[] | null>(null)
  const [today, setToday] = useState(iso(now))
  const [error, setError] = useState<unknown>(null)
  const [hidden, setHidden] = useState<Set<Kind>>(new Set())
  const [selected, setSelected] = useState<string | null>(null)
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')

  // Grid: Monday before the 1st through six weeks.
  const start = useMemo(() => { const d = new Date(month); d.setDate(1 - ((d.getDay() + 6) % 7)); return d }, [month])
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d }), [start])
  const from = iso(days[0]); const to = iso(days[41])

  const load = useCallback(() => {
    setError(null)
    setEvents(null)
    api<{ events: CalendarEvent[]; today: string }>(`/licences/calendar?from=${from}&to=${to}`).then((r) => { setEvents(r.events); setToday(r.today) }, setError)
  }, [from, to])
  useEffect(load, [load])

  const visible = (events ?? []).filter((e) => !hidden.has(e.kind))
  const byDay = new Map<string, CalendarEvent[]>()
  for (const e of visible) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e])
  const monthKey = iso(month).slice(0, 7)
  const agenda = visible.filter((e) => (selected ? e.date === selected : e.date.startsWith(monthKey)))
  const title = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  async function exportIcs() {
    const from = iso(new Date()); const end = new Date(); end.setDate(end.getDate() + 365)
    try {
      const r = await api<{ events: CalendarEvent[] }>(`/licences/calendar?from=${from}&to=${iso(end)}`)
      const count = r.events.filter((e) => e.kind !== 'RENEWAL_REMINDER').length
      if (!count) { toast.info('Nothing to export', 'There are no dates in the next 12 months yet.'); return }
      downloadIcs(buildIcs(r.events, window.location.origin))
      toast.success('Calendar file downloaded', `${count} date${count === 1 ? '' : 's'} for the next 12 months. Open it to add them to Google Calendar or Outlook.`)
    } catch (err) { toast.fromError(err, { what: 'export the calendar' }) }
  }

  const shift = (n: number) => { setDir(n > 0 ? 'fwd' : 'back'); setSelected(null); setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)) }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Compliance and licence calendar</h1>
          <p>Expiries, renewal reminders, deadlines, document dates and tasks in one place, taken straight from your records.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportIcs()}><CalendarPlus size={16} /> Add to my calendar (.ics)</button>
      </div>

      {!!error && <LoadError error={error} what="the calendar" onRetry={load} />}

      <div className="lic-cal-wrap">
        <section className="card lic-cal" aria-label={`Calendar for ${title}`}>
          <div className="lic-cal-head">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
            <h2 aria-live="polite">{title}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={18} /></button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSelected(null); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)) }}>Today</button>
          </div>
          <div key={monthKey} className={`lic-cal-grid lic-step-anim ${dir}`} role="grid" aria-busy={events === null}>
            <div className="lic-cal-row" role="row">{WEEK.map((w) => <div key={w} role="columnheader" className="lic-cal-dow">{w}</div>)}</div>
            {[0, 1, 2, 3, 4, 5].map((w) => (
              <div className="lic-cal-row" role="row" key={w}>
                {days.slice(w * 7, w * 7 + 7).map((d) => {
                  const key = iso(d)
                  const evs = byDay.get(key) ?? []
                  const out = key.slice(0, 7) !== monthKey
                  const worst = evs.some((e) => e.severity === 'risk') ? 'risk' : evs.some((e) => e.severity === 'warning') ? 'warning' : evs.length ? 'info' : ''
                  return (
                    <div role="gridcell" key={key} className="lic-cal-cell-wrap">
                      <button type="button"
                        className={`lic-cal-cell${out ? ' out' : ''}${key === today ? ' today' : ''}${selected === key ? ' sel' : ''}${worst ? ` has ${worst}` : ''}`}
                        onClick={() => setSelected(selected === key ? null : key)}
                        aria-pressed={selected === key}
                        aria-label={`${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}${evs.length ? `, ${evs.length} event${evs.length === 1 ? '' : 's'}` : ''}`}>
                        <span className="lic-cal-n">{d.getDate()}</span>
                        {evs.slice(0, 2).map((e) => <span key={e.id} className={`lic-cal-ev ${e.severity}`}>{ICON[e.kind]}<span>{e.title}</span></span>)}
                        {evs.length > 2 && <span className="lic-cal-more">+{evs.length - 2} more</span>}
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="lic-cal-legend" role="group" aria-label="Show event types">
            {KINDS.map((k) => (
              <button key={k.kind} type="button" className={`lic-chip${hidden.has(k.kind) ? '' : ' on'}`} aria-pressed={!hidden.has(k.kind)}
                onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(k.kind)) n.delete(k.kind); else n.add(k.kind); return n })}>
                {k.icon} {k.label}
              </button>
            ))}
          </div>
        </section>

        <section className="card lic-panel lic-agenda" aria-labelledby="agenda-h">
          <h2 id="agenda-h" className="lic-side-h">{selected ? fmtDate(selected) : `All of ${title}`}</h2>
          {selected && <button type="button" className="link-btn" onClick={() => setSelected(null)}>Show the whole month</button>}
          {events === null && !error && <div className="skeleton ap-skel" />}
          {events !== null && agenda.length === 0 && <p className="muted">Nothing scheduled. Dates appear here once you add expiry dates, deadlines or tasks to your licences.</p>}
          <ul className="lic-agenda-list">
            {agenda.map((e, idx) => (
              <li key={e.id} className={`${e.severity} lic-pop`} style={{ '--rv-i': Math.min(idx, 8) } as CSSProperties}>
                <span className="lic-agenda-icon" aria-hidden="true">{ICON[e.kind]}</span>
                <div>
                  {e.link ? <Link to={e.link}>{e.title}</Link> : <span>{e.title}</span>}
                  <small>{fmtDate(e.date)} · {LABEL[e.kind]}{e.detail && ` · ${e.detail}`}</small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <LicenceDisclaimer />
    </>
  )
}
