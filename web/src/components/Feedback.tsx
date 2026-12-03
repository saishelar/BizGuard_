import { CircleAlert, CircleCheck, Info, RotateCw, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { dismissToast, ERROR_KINDS, errorKind, feedbackStore, settleConfirm, toast, type Toast, type ToastTone } from '../lib/feedback'

const ICON: Record<ToastTone, LucideIcon> = { error: CircleAlert, warning: TriangleAlert, success: CircleCheck, info: Info }
const TONE_LABEL: Record<ToastTone, string> = { error: 'Error', warning: 'Warning', success: 'Success', info: 'Information' }

/** Mount once, at the root. Renders every toast and the confirm dialog. */
export function Feedback() {
  const { toasts, confirm } = useSyncExternalStore(feedbackStore.subscribe, feedbackStore.get)

  // App-wide events: losing the connection, getting it back, and a session that ended.
  useEffect(() => {
    let offlineId = 0
    const offline = () => { offlineId = toast.kind('network', undefined, { duration: 0 }) }
    const online = () => { if (offlineId) toast.dismiss(offlineId); offlineId = 0; toast.success('Back online', 'Your connection is working again.') }
    const expired = () => toast.kind('session')
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    window.addEventListener('bizguard:session-expired', expired)
    return () => {
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
      window.removeEventListener('bizguard:session-expired', expired)
    }
  }, [])

  return (
    <>
      {/* Polite region for success/info; errors announce themselves with role="alert". */}
      <section className="toaster" aria-label="Notifications" aria-live="polite">
        {toasts.map((t) => <ToastCard key={t.id} t={t} />)}
      </section>
      {confirm && <ConfirmDialog key={confirm.id} />}
    </>
  )
}

function ToastCard({ t }: { t: Toast }) {
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const remaining = useRef(t.duration ?? 0)
  const started = useRef(Date.now())
  const Icon = ICON[t.tone]

  const close = () => {
    setLeaving(true)
    window.setTimeout(() => dismissToast(t.id), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160)
  }

  // Auto-close, paused while the pointer or keyboard focus is on the toast.
  useEffect(() => {
    if (!t.duration || paused || leaving) return
    started.current = Date.now()
    const id = window.setTimeout(close, remaining.current)
    return () => {
      window.clearTimeout(id)
      remaining.current -= Date.now() - started.current
    }
  }, [paused, leaving])

  return (
    <div
      className={`toast toast-${t.tone}${leaving ? ' leaving' : ''}${paused ? ' paused' : ''}`}
      role={t.tone === 'error' ? 'alert' : 'status'}
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
    >
      <span className="toast-icon" aria-hidden="true"><Icon size={18} /></span>
      <div className="toast-body">
        <strong><span className="sr-only">{TONE_LABEL[t.tone]}: </span>{t.title}</strong>
        {t.message && <p>{t.message}</p>}
        {t.action && (
          <button type="button" className="toast-action" onClick={() => { t.action!.onClick(); close() }}>
            {t.action.label === 'Try again' && <RotateCw size={14} aria-hidden="true" />} {t.action.label}
          </button>
        )}
      </div>
      <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={close}><X size={16} /></button>
      {!!t.duration && <span className="toast-timer" style={{ animationDuration: `${t.duration}ms` }} aria-hidden="true" />}
    </div>
  )
}

function ConfirmDialog() {
  const req = feedbackStore.get().confirm!
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    // Safe choice gets focus first, so Enter never deletes by accident.
    cancelRef.current?.focus()
  }, [])

  return (
    <dialog
      ref={ref} className={`confirm${req.tone === 'danger' ? ' danger' : ''}`}
      aria-labelledby="confirm-title" aria-describedby={req.message ? 'confirm-msg' : undefined}
      onCancel={(e) => { e.preventDefault(); settleConfirm(false) }}
      onClick={(e) => { if (e.target === ref.current) settleConfirm(false) }}
    >
      <div className="confirm-inner">
        <span className="confirm-icon" aria-hidden="true">{req.tone === 'danger' ? <TriangleAlert size={22} /> : <Info size={22} />}</span>
        <h2 id="confirm-title">{req.title}</h2>
        {req.message && <p id="confirm-msg">{req.message}</p>}
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => settleConfirm(false)}>{req.cancelLabel ?? 'Cancel'}</button>
          <button type="button" className={`btn ${req.tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}`} onClick={() => settleConfirm(true)}>
            {req.confirmLabel ?? 'Confirm'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

/**
 * The one inline error box, for a section that failed to load or save.
 * Use it everywhere instead of a per-feature error component.
 */
export function ErrorCard({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again', children }: {
  title?: string; message: ReactNode; onRetry?: () => void; retryLabel?: string; children?: ReactNode
}) {
  return (
    <div className="error-card" role="alert">
      <span className="error-card-icon" aria-hidden="true"><CircleAlert size={20} /></span>
      <div className="error-card-body">
        <strong>{title}</strong>
        <p>{message}</p>
        {children}
      </div>
      {onRetry && <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}><RotateCw size={15} aria-hidden="true" /> {retryLabel}</button>}
    </div>
  )
}

/** The inline notice for warnings and information inside a page (e.g. "This licence expires in 30 days"). */
export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'success'; title?: string; children: ReactNode }) {
  const Icon = ICON[tone]
  return (
    <div className={`fb-notice fb-notice-${tone}`} role={tone === 'warning' ? 'alert' : 'note'}>
      <Icon size={18} aria-hidden="true" />
      <div>{title && <strong>{title}</strong>}<span>{children}</span></div>
    </div>
  )
}

/** Inline message for a section that failed to load: network gets its own wording, anything else a plain retry. */
export function LoadError({ error, what, onRetry }: { error: unknown; what: string; onRetry: () => void }) {
  const kind = errorKind(error)
  const k = kind === 'network' || kind === 'permission' ? ERROR_KINDS[kind] : null
  return <ErrorCard title={k?.title ?? `Couldn't load ${what}`} message={k?.message ?? 'Please try again.'} onRetry={onRetry} />
}
