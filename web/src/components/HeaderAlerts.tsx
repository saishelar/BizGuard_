import { Bell, BellRing, CalendarClock, CheckCheck, FileWarning, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { daysText, fmtDate, type CalendarEvent } from '../lib/licences'

interface Note { id: number; kind: string; title: string; body: string | null; link: string | null; severity: 'info' | 'warning' | 'risk'; createdAt: string; read: boolean }

const iso = (d: Date) => d.toISOString().slice(0, 10)
const add = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d) }
const ago = (t: string) => {
  const m = Math.round((Date.now() - new Date(t).getTime()) / 60000)
  if (m < 60) return `${Math.max(1, m)} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}

/**
 * Header extras for business users: the next licence or task deadline, always visible, and the
 * notification bell (renewal reminders, expiries and "what changed" alerts).
 */
export function HeaderAlerts() {
  const location = useLocation()
  const [next, setNext] = useState<(CalendarEvent & { days: number }) | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const load = useCallback(() => {
    const today = iso(new Date())
    api<{ events: CalendarEvent[] }>(`/licences/calendar?from=${add(-60)}&to=${add(120)}`).then((r) => {
      const hard = r.events.filter((e) => e.kind === 'LICENCE_EXPIRY' || e.kind === 'APPLICATION_DEADLINE' || e.kind === 'TASK_DUE' || e.kind === 'DOCUMENT_EXPIRY' || e.kind === 'SCHEME_DATE')
      const overdue = hard.filter((e) => e.date < today && e.kind !== 'DOCUMENT_EXPIRY').sort((a, b) => b.date.localeCompare(a.date))[0]
      const upcoming = hard.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
      const pick = overdue ?? upcoming
      setNext(pick ? { ...pick, days: Math.round((new Date(pick.date).getTime() - new Date(today).getTime()) / 86400000) } : null)
    }, () => setNext(null))
    api<{ items: Note[]; unread: number }>('/notifications').then((r) => { setNotes(r.items); setUnread(r.unread) }, () => undefined)
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [load])
  useEffect(() => setOpen(false), [location.pathname])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])

  async function markAll() {
    setNotes((n) => n.map((x) => ({ ...x, read: true })))
    setUnread(0)
    await api('/notifications/read', { method: 'POST', body: JSON.stringify({ all: true }) }).catch(() => undefined)
  }
  async function markOne(id: number) {
    setNotes((n) => n.map((x) => (x.id === id ? { ...x, read: true } : x)))
    setUnread((u) => Math.max(0, u - (notes.find((x) => x.id === id && !x.read) ? 1 : 0)))
    await api('/notifications/read', { method: 'POST', body: JSON.stringify({ ids: [id] }) }).catch(() => undefined)
  }

  const tone = next ? (next.days < 0 || next.days <= 7 ? 'risk' : next.days <= 30 ? 'warn' : 'ok') : 'ok'

  return (
    <div className="hdr-alerts">
      {next && (
        <Link to={next.link ?? '/app/licences/calendar'} className={`hdr-deadline ${tone}`} title={`${next.title} · ${fmtDate(next.date)}`}>
          <CalendarClock size={15} aria-hidden="true" />
          <span className="hdr-deadline-t">{next.title}</span>
          <b>{daysText(next.days)}</b>
        </Link>
      )}
      <div className="hdr-bell" ref={ref}>
        <button type="button" className={`hdr-bell-btn${unread ? ' has' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          {unread ? <BellRing size={18} /> : <Bell size={18} />}
          {unread > 0 && <span className="hdr-bell-n" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
        </button>
        {open && (
          <div className="hdr-pop" role="dialog" aria-label="Notifications">
            <div className="hdr-pop-head">
              <strong>Notifications</strong>
              <span className="grow" />
              <button type="button" className="link-btn" onClick={load} aria-label="Refresh notifications"><RefreshCw size={14} /></button>
              {unread > 0 && <button type="button" className="link-btn" onClick={() => void markAll()}><CheckCheck size={14} /> Mark all read</button>}
            </div>
            {notes.length === 0
              ? <p className="hdr-pop-empty">No notifications yet. Renewal reminders arrive 90, 60, 30 and 7 days before an expiry date in your licence register.</p>
              : (
                <ul className="hdr-pop-list">
                  {notes.map((n) => (
                    <li key={n.id} className={`${n.severity}${n.read ? '' : ' unread'}`}>
                      <Link to={n.link ?? '/app/licences'} onClick={() => void markOne(n.id)}>
                        <span className="hdr-pop-icon" aria-hidden="true">{n.kind === 'LICENCE_EXPIRED' ? <FileWarning size={15} /> : n.kind === 'REQUIREMENT_CHANGED' ? <RefreshCw size={15} /> : <BellRing size={15} />}</span>
                        <span className="hdr-pop-body"><b>{n.title}</b>{n.body && <small>{n.body}</small>}<em>{ago(n.createdAt)}</em></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}
      </div>
    </div>
  )
}
