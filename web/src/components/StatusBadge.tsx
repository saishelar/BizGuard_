import { CheckCircle2, Circle, Clock, Eye, Info, Minus, ShieldCheck, Upload, CircleDashed } from 'lucide-react'
import type { ReactNode } from 'react'

type Tone = 'ok' | 'info' | 'review' | 'risk' | 'neutral'

const STATUS: Record<string, { label: string; tone: Tone; icon: ReactNode }> = {
  APPLICABLE: { label: 'Applicable', tone: 'ok', icon: <CheckCircle2 /> },
  POTENTIALLY_APPLICABLE: { label: 'Potentially applicable', tone: 'info', icon: <Info /> },
  NEEDS_REVIEW: { label: 'Needs review', tone: 'review', icon: <Eye /> },
  NOT_APPLICABLE: { label: 'Not applicable', tone: 'neutral', icon: <Minus /> },
  VERIFIED: { label: 'Verified', tone: 'ok', icon: <ShieldCheck /> },
  SUBMITTED: { label: 'Submitted', tone: 'info', icon: <Upload /> },
  PARTIAL: { label: 'Partial', tone: 'review', icon: <CircleDashed /> },
  MISSING: { label: 'Missing', tone: 'risk', icon: <Circle /> },
  EXPIRED: { label: 'Expired', tone: 'risk', icon: <Clock /> },
}

/** Status is never colour alone: every badge carries an icon and words (design guide section 7). */
export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: 'neutral' as Tone, icon: <Minus /> }
  return (
    <span className={`badge badge-${s.tone}`}>
      {s.icon}
      {s.label}
    </span>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}
