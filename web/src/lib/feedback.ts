import { ApiError } from './api'

/**
 * One feedback system for the whole app: toasts and the confirm dialog.
 * There are no per-feature error components. Call `toast.*` or `confirmDialog()` from anywhere,
 * including code outside React. <Feedback /> (mounted once in App) renders them.
 */

export type ToastTone = 'error' | 'warning' | 'success' | 'info'

export interface ToastInput {
  tone: ToastTone
  title: string
  message?: string
  action?: { label: string; onClick: () => void }
  /** Milliseconds before it closes on its own. 0 keeps it open until closed. */
  duration?: number
}
export interface Toast extends ToastInput { id: number }

export interface ConfirmInput {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` paints the confirm button red, for deletes and anything that cannot be undone. */
  tone?: 'danger' | 'default'
}
export interface ConfirmRequest extends ConfirmInput { id: number; resolve: (ok: boolean) => void; opener: HTMLElement | null }

interface State { toasts: Toast[]; confirm: ConfirmRequest | null }

let state: State = { toasts: [], confirm: null }
let nextId = 1
const listeners = new Set<() => void>()
const emit = (s: State) => { state = s; listeners.forEach((l) => l()) }

export const feedbackStore = {
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get: () => state,
}

const DEFAULT_MS: Record<ToastTone, number> = { success: 4000, info: 5000, warning: 6000, error: 7000 }
const MAX_TOASTS = 4

function push(t: ToastInput): number {
  // The same message twice in a row (a double click, a retry loop) shows once.
  const dup = state.toasts.find((x) => x.title === t.title && x.message === t.message)
  if (dup) return dup.id
  const id = nextId++
  emit({ ...state, toasts: [...state.toasts, { duration: DEFAULT_MS[t.tone], ...t, id }].slice(-MAX_TOASTS) })
  return id
}

export function dismissToast(id: number) {
  emit({ ...state, toasts: state.toasts.filter((t) => t.id !== id) })
}

type Opts = Omit<ToastInput, 'tone' | 'title' | 'message'>

/** The six error kinds, worded once so every screen says the same thing. */
export const ERROR_KINDS = {
  validation: { title: 'Check the highlighted fields', message: 'Some details are not in the right format.' },
  auth: { title: 'Sign-in failed', message: 'Your email or password is incorrect.' },
  permission: { title: 'Access restricted', message: 'You do not have permission to do this. Ask your business owner if you need it.' },
  network: { title: 'Connection lost', message: 'Check your internet connection and try again.' },
  save: { title: 'Could not save your changes', message: 'Please try again.' },
  session: { title: 'Session expired', message: 'Please sign in again to continue.' },
} as const
export type ErrorKind = keyof typeof ERROR_KINDS

/** Orange for problems the user can fix by waiting or asking; red for a failed action. */
const KIND_TONE: Record<ErrorKind, ToastTone> = {
  validation: 'error', auth: 'error', save: 'error', permission: 'warning', network: 'warning', session: 'warning',
}

/** Sorts any thrown value into one of the six kinds. */
export function errorKind(err: unknown): ErrorKind {
  if (err instanceof ApiError) {
    if (err.status === 0) return 'network'
    if (err.status === 401) return 'session'
    if (err.status === 403) return 'permission'
    if (err.status === 400 || err.status === 422 || err.fields.length) return 'validation'
    return 'save'
  }
  if (err instanceof TypeError) return 'network'
  return 'save'
}

export const toast = {
  success: (title: string, message?: string, o?: Opts) => push({ tone: 'success', title, message, ...o }),
  info: (title: string, message?: string, o?: Opts) => push({ tone: 'info', title, message, ...o }),
  warning: (title: string, message?: string, o?: Opts) => push({ tone: 'warning', title, message, ...o }),
  error: (title: string, message?: string, o?: Opts) => push({ tone: 'error', title, message, ...o }),
  /** One of the six standard errors. `message` replaces the standard second line when given. */
  kind: (kind: ErrorKind, message?: string, o?: Opts) =>
    push({ tone: KIND_TONE[kind], title: ERROR_KINDS[kind].title, message: message ?? ERROR_KINDS[kind].message, ...o }),
  /**
   * Shows a thrown error. `what` names the failed action ("save the licence") and is used for
   * save errors; validation errors keep the server's field message.
   */
  fromError(err: unknown, opts: { what?: string; retry?: () => void } = {}) {
    const kind = errorKind(err)
    const action = opts.retry ? { label: 'Try again', onClick: opts.retry } : undefined
    if (kind === 'validation' && err instanceof ApiError) {
      return toast.kind('validation', err.fields[0]?.message ?? err.message, { action })
    }
    if (kind === 'save') {
      return push({ tone: 'error', title: opts.what ? `Could not ${opts.what}` : ERROR_KINDS.save.title, message: 'Please try again.', action })
    }
    return toast.kind(kind, undefined, { action: kind === 'network' ? action : undefined })
  },
  dismiss: dismissToast,
}

/** Promise-based confirm: `if (await confirmDialog({ title: 'Delete this document?', tone: 'danger' })) ...` */
export function confirmDialog(input: ConfirmInput): Promise<boolean> {
  state.confirm?.resolve(false)
  return new Promise((resolve) => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    emit({ ...state, confirm: { ...input, id: nextId++, resolve, opener } })
  })
}

export function settleConfirm(ok: boolean) {
  const c = state.confirm
  if (!c) return
  emit({ ...state, confirm: null })
  // Give focus back to the control that opened the dialog once it has closed.
  requestAnimationFrame(() => c.opener?.isConnected && c.opener.focus())
  c.resolve(ok)
}
