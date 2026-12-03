import { AlertTriangle, BadgeCheck, CheckCircle2, Circle, CircleDashed, Clock, ExternalLink, Eye, FileClock, Hourglass, Info, Link2Off, Minus, RefreshCw, Send, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Disclaimer } from './Disclaimer'
import { EXPIRY_LABEL, RESULT_META, STATUS_LABEL, type ExpiryState, type LicenceResult } from '../lib/licences'

/** Licence badges. Status is never colour alone: each carries an icon and words. */

const RESULT_ICON: Record<LicenceResult, ReactNode> = {
  LIKELY_REQUIRED: <CheckCircle2 />, POTENTIALLY_APPLICABLE: <Info />, NEEDS_VERIFICATION: <Eye />, NOT_INDICATED: <Minus />,
}

export function ResultBadge({ result }: { result: LicenceResult }) {
  const m = RESULT_META[result]
  return <span className={`badge badge-${m.tone}`}>{RESULT_ICON[result]}{m.label}</span>
}

const STATUS_TONE: Record<string, ['ok' | 'info' | 'review' | 'risk' | 'neutral', ReactNode]> = {
  ACTIVE: ['ok', <BadgeCheck />], APPROVED: ['ok', <CheckCircle2 />], SUBMITTED: ['info', <Send />], UNDER_REVIEW: ['info', <Hourglass />],
  DOCUMENTS_COLLECTED: ['info', <CircleDashed />], NOT_STARTED: ['neutral', <Circle />], REQUIRED: ['review', <AlertTriangle />],
  POTENTIALLY_APPLICABLE: ['neutral', <Info />], RENEWAL_DUE: ['review', <FileClock />], RENEWAL_IN_PROGRESS: ['info', <RefreshCw />],
  EXPIRED: ['risk', <Clock />], REJECTED: ['risk', <XCircle />], NOT_REQUIRED: ['neutral', <Minus />],
}

export function LifecycleBadge({ status }: { status: string }) {
  const [tone, icon] = STATUS_TONE[status] ?? ['neutral', <Minus />]
  return <span className={`badge badge-${tone}`}>{icon}{STATUS_LABEL[status] ?? status}</span>
}

const EXPIRY_TONE: Record<ExpiryState, 'ok' | 'info' | 'review' | 'risk' | 'neutral'> = {
  NO_DATE: 'neutral', ACTIVE: 'ok', UPCOMING: 'info', DUE_SOON: 'review', CRITICAL: 'risk', EXPIRED: 'risk', RENEWAL_IN_PROGRESS: 'info',
}

export function ExpiryBadge({ state, daysLeft }: { state: ExpiryState; daysLeft: number | null }) {
  const text = state === 'NO_DATE' ? EXPIRY_LABEL[state]
    : state === 'EXPIRED' ? `Expired ${Math.abs(daysLeft ?? 0)}d ago`
      : state === 'ACTIVE' || state === 'RENEWAL_IN_PROGRESS' ? EXPIRY_LABEL[state]
        : `${EXPIRY_LABEL[state]} · ${daysLeft}d`
  return <span className={`badge badge-${EXPIRY_TONE[state]}`}><Clock />{text}</span>
}

/** Whether the regulatory record itself was checked against an official source. */
export function VerificationBadge({ verification, date }: { verification: 'VERIFIED' | 'NEEDS_VERIFICATION'; date?: string | null }) {
  return verification === 'VERIFIED'
    ? <span className="badge badge-ok" title={date ? `Checked against the official source on ${date}` : undefined}><ShieldCheck />Source verified</span>
    : <span className="badge badge-review" title="The official source could not be confirmed yet"><ShieldAlert />Source needs verification</span>
}

/** An official link, or a clear "needs verification" note. Never a guessed URL. */
export function OfficialLink({ href, label }: { href: string | null; label: string }) {
  if (!href) return <span className="lic-nolink"><Link2Off size={14} aria-hidden="true" /> {label}: official link needs verification</span>
  return (
    <a className="lic-link" href={href} target="_blank" rel="noopener noreferrer">
      {label} <ExternalLink size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

/** Section 25 statement for every licence result screen, alongside the standard disclaimer. */
export function LicenceDisclaimer() {
  return (
    <p className="ap-foot lic-disclaimer">
      <Info size={15} aria-hidden="true" />
      <span>
        <strong>BizGuard helps identify and manage potentially applicable requirements.</strong> It gives regulatory information and applicability
        guidance based on your business details and official sources, and does not replace legal, tax or regulatory advice. Confirm final applicability
        with the relevant authority or a qualified professional. <Disclaimer />
      </span>
    </p>
  )
}
