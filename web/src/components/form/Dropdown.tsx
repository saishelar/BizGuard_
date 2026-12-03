import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { FieldError } from '../AuthBits'

export interface Option { value: string; label: string; hint?: string; icon?: ReactNode }

/**
 * Themed single-select (replaces the native <select> on the light pages).
 * Accessible combobox pattern: the trigger is a button with aria-haspopup="listbox";
 * the list supports arrow keys, Home/End, Enter/Space, Escape and type-ahead.
 * Long lists (more than 8 options) get a search box at the top.
 * `compact` is the small inline version for filters, table rows and cards: no field spacing,
 * and `hideLabel` keeps the label for screen readers only.
 */
export function Dropdown({
  id, label, value, onChange, options, error, placeholder = 'Choose…', clearable, disabled, help, compact, hideLabel, className,
}: {
  id: string
  label: ReactNode
  value: string
  onChange: (v: string) => void
  options: Option[]
  error?: string
  placeholder?: string
  /** Shows the placeholder as a choosable first row (for optional "Prefer not to say" fields). */
  clearable?: boolean
  disabled?: boolean
  help?: string
  compact?: boolean
  hideLabel?: boolean
  className?: string
}) {
  const listId = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const typed = useRef({ text: '', at: 0 })

  const searchable = options.length > 8
  const rows = useMemo(() => {
    const all = clearable ? [{ value: '', label: placeholder }, ...options] : options
    const q = query.trim().toLowerCase()
    return q ? all.filter((o) => o.label.toLowerCase().includes(q)) : all
  }, [options, clearable, placeholder, query])
  const selected = options.find((o) => o.value === value)

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  // On open: highlight the current value and focus the search box (or the list).
  useEffect(() => {
    if (!open) return
    setQuery('')
    const i = Math.max(0, (clearable ? [{ value: '' }, ...options] : options).findIndex((o) => o.value === value))
    setActive(i)
    requestAnimationFrame(() => (searchable ? searchRef.current : listRef.current)?.focus())
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function choose(v: string) {
    onChange(v)
    setOpen(false)
    trigger.current?.focus()
  }

  function onListKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(rows.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(rows.length - 1) }
    else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) { e.preventDefault(); const r = rows[active]; if (r) choose(r.value) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); trigger.current?.focus() }
    else if (e.key === 'Tab') setOpen(false)
    else if (!searchable && e.key.length === 1) {
      // Type-ahead: jump to the first option starting with what was typed.
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now }
      const i = rows.findIndex((r) => r.label.toLowerCase().startsWith(typed.current.text))
      if (i >= 0) setActive(i)
    }
  }

  function onTriggerKey(e: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true) }
  }

  const errId = `${id}-error`
  return (
    <div className={`${compact ? 'dd dd-compact' : 'field dd'}${open ? ' open' : ''}${className ? ` ${className}` : ''}`} ref={root}>
      <label id={`${id}-label`} htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>{label}</label>
      {help && <p className="help">{help}</p>}
      <button
        id={id} ref={trigger} type="button" className={`dd-trigger${selected ? ' has-value' : ''}`} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-labelledby={`${id}-label ${id}`} aria-invalid={Boolean(error)} aria-describedby={error ? errId : undefined}
        onClick={() => setOpen(!open)} onKeyDown={onTriggerKey}
      >
        {selected?.icon && <span className="dd-icon" aria-hidden="true">{selected.icon}</span>}
        <span className="dd-value">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={18} className="dd-chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="dd-pop">
          {searchable && (
            <div className="dd-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchRef} value={query} placeholder="Type to search" aria-label={`Search ${typeof label === 'string' ? label : 'options'}`}
                aria-controls={listId} aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
                onChange={(e) => { setQuery(e.target.value); setActive(0) }} onKeyDown={onListKey}
              />
            </div>
          )}
          <ul
            id={listId} ref={listRef} role="listbox" tabIndex={-1} aria-labelledby={`${id}-label`}
            aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined} onKeyDown={onListKey}
          >
            {rows.length === 0 && <li className="dd-empty">No matches</li>}
            {rows.map((o, i) => (
              <li
                key={o.value || '__none'} id={`${listId}-${i}`} data-i={i} role="option" aria-selected={o.value === value}
                className={`${i === active ? 'active' : ''}${o.value === value ? ' sel' : ''}${o.value === '' ? ' none' : ''}`}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(o.value)}
              >
                {o.icon && <span className="dd-icon" aria-hidden="true">{o.icon}</span>}
                <span className="dd-text">{o.label}{o.hint && <small>{o.hint}</small>}</span>
                {o.value === value && <Check size={16} className="dd-check" aria-hidden="true" />}
              </li>
            ))}
          </ul>
        </div>
      )}
      <FieldError id={errId} msg={error} />
    </div>
  )
}
