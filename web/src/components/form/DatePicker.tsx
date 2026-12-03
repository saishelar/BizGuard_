import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { FieldError } from '../AuthBits'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/** 'YYYY-MM-DD' <-> local Date, without time-zone drift. */
const parse = (s: string | undefined) => {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && iso(a) === iso(b)
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const addMonths = (d: Date, n: number) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1)
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()))
}

type View = 'days' | 'months' | 'years'

/**
 * Themed date picker: a button that opens a paper calendar. Click the month title to jump to
 * months, then years, so an establishment date decades back is three clicks away.
 * Keyboard: arrows move by day/week, PageUp/PageDown by month, Home/End to week start/end,
 * Enter picks, Escape closes. Dates after `max` (or before `min`) cannot be picked.
 */
export function DatePicker({ id, label, value, onChange, error, max, min, placeholder = 'Pick a date' }: {
  id: string; label: ReactNode; value: string; onChange: (v: string) => void; error?: string; max?: string; min?: string; placeholder?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const selected = parse(value)
  const maxD = parse(max)
  const minD = parse(min)
  const today = new Date()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('days')
  const [focus, setFocus] = useState<Date>(selected ?? (maxD && maxD < today ? maxD : today))

  const allowed = (d: Date) => (!maxD || iso(d) <= iso(maxD)) && (!minD || iso(d) >= iso(minD))

  useEffect(() => {
    if (!open) return
    setView('days')
    setFocus(selected ?? (maxD && maxD < today ? maxD : today))
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep keyboard focus on the focused day while navigating.
  useEffect(() => {
    if (open && view === 'days') grid.current?.querySelector<HTMLElement>('[data-focus="true"]')?.focus()
  }, [focus, open, view])

  function pick(d: Date) {
    if (!allowed(d)) return
    onChange(iso(d))
    setOpen(false)
    trigger.current?.focus()
  }

  function onGridKey(e: KeyboardEvent) {
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focus, -1), ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7), ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1), PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
      Home: () => addDays(focus, -((focus.getDay() + 6) % 7)), End: () => addDays(focus, 6 - ((focus.getDay() + 6) % 7)),
    }
    if (moves[e.key]) { e.preventDefault(); setFocus(moves[e.key]!()) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(focus) }
  }

  function onPopKey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); trigger.current?.focus() }
  }

  // Day cells: Monday-first, padded with the neighbouring months.
  const first = new Date(focus.getFullYear(), focus.getMonth(), 1)
  const start = addDays(first, -((first.getDay() + 6) % 7))
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const decade = Math.floor(focus.getFullYear() / 12) * 12

  const shown = selected ? selected.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : placeholder
  const years = selected ? Math.floor((today.getTime() - selected.getTime()) / (365.25 * 864e5)) : null
  const errId = `${id}-error`

  return (
    <div className={`field dp${open ? ' open' : ''}`} ref={root}>
      <label htmlFor={id}>{label}</label>
      <button
        id={id} ref={trigger} type="button" className={`dd-trigger dp-trigger${selected ? ' has-value' : ''}`}
        aria-haspopup="dialog" aria-expanded={open} aria-invalid={Boolean(error)} aria-describedby={error ? errId : undefined}
        onClick={() => setOpen(!open)}
      >
        <CalendarDays size={18} className="dd-icon" aria-hidden="true" />
        <span className="dd-value">{shown}</span>
        {years !== null && years >= 0 && <span className="dp-age">{years < 1 ? 'new' : `${years} yr${years === 1 ? '' : 's'}`}</span>}
      </button>

      {open && (
        <div className="dd-pop dp-pop" role="dialog" aria-modal="false" aria-label="Choose a date" onKeyDown={onPopKey}>
          <div className="dp-head">
            <button type="button" className="dp-nav" aria-label={view === 'years' ? 'Earlier years' : view === 'months' ? 'Previous year' : 'Previous month'}
              onClick={() => setFocus(view === 'years' ? addMonths(focus, -144) : view === 'months' ? addMonths(focus, -12) : addMonths(focus, -1))}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="dp-title" aria-live="polite" onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : 'days')}>
              {view === 'days' && <>{MONTHS[focus.getMonth()]} <em>{focus.getFullYear()}</em></>}
              {view === 'months' && <em>{focus.getFullYear()}</em>}
              {view === 'years' && <em>{decade} – {decade + 11}</em>}
            </button>
            <button type="button" className="dp-nav" aria-label={view === 'years' ? 'Later years' : view === 'months' ? 'Next year' : 'Next month'}
              onClick={() => setFocus(view === 'years' ? addMonths(focus, 144) : view === 'months' ? addMonths(focus, 12) : addMonths(focus, 1))}>
              <ChevronRight size={18} />
            </button>
          </div>

          {view === 'days' && (
            <div className="dp-grid" role="grid" aria-label={`${MONTHS[focus.getMonth()]} ${focus.getFullYear()}`} ref={grid} onKeyDown={onGridKey}>
              <div className="dp-row dp-dow" role="row">{DAYS.map((d) => <span key={d} role="columnheader" aria-label={d}>{d}</span>)}</div>
              {Array.from({ length: 6 }, (_, w) => (
                <div className="dp-row" role="row" key={w}>
                  {cells.slice(w * 7, w * 7 + 7).map((d) => {
                    const out = d.getMonth() !== focus.getMonth()
                    const isFocus = sameDay(d, focus)
                    return (
                      <button
                        key={iso(d)} type="button" role="gridcell" tabIndex={isFocus ? 0 : -1} data-focus={isFocus}
                        className={`dp-day${out ? ' out' : ''}${sameDay(d, selected) ? ' sel' : ''}${sameDay(d, today) ? ' today' : ''}`}
                        aria-selected={sameDay(d, selected)} aria-label={d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        disabled={!allowed(d)} onClick={() => pick(d)}
                      >
                        {d.getDate()}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          )}

          {view === 'months' && (
            <div className="dp-cells">
              {MONTHS.map((m, i) => (
                <button key={m} type="button" className={`dp-cell${selected && selected.getFullYear() === focus.getFullYear() && selected.getMonth() === i ? ' sel' : ''}`}
                  onClick={() => { setFocus(new Date(focus.getFullYear(), i, 1)); setView('days') }}>
                  {m.slice(0, 3)}
                </button>
              ))}
            </div>
          )}

          {view === 'years' && (
            <div className="dp-cells">
              {Array.from({ length: 12 }, (_, i) => decade + i).map((y) => (
                <button key={y} type="button" className={`dp-cell${selected?.getFullYear() === y ? ' sel' : ''}`}
                  disabled={(!!maxD && y > maxD.getFullYear()) || (!!minD && y < minD.getFullYear())}
                  onClick={() => { setFocus(new Date(y, focus.getMonth(), 1)); setView('months') }}>
                  {y}
                </button>
              ))}
            </div>
          )}

          <div className="dp-foot">
            <button type="button" className="link-btn" onClick={() => { onChange(''); setOpen(false); trigger.current?.focus() }}>Clear</button>
            {allowed(today) && <button type="button" className="link-btn" onClick={() => pick(today)}>Today</button>}
          </div>
        </div>
      )}
      <FieldError id={errId} msg={error} />
    </div>
  )
}
