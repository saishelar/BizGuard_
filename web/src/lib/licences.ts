import { CHART, type Part } from '../components/charts'

/** Types for /api/licences. The server decides every result; these files only describe and label it. */

export type LicenceResult = 'LIKELY_REQUIRED' | 'POTENTIALLY_APPLICABLE' | 'NEEDS_VERIFICATION' | 'NOT_INDICATED'
export type ExpiryState = 'NO_DATE' | 'ACTIVE' | 'UPCOMING' | 'DUE_SOON' | 'CRITICAL' | 'EXPIRED' | 'RENEWAL_IN_PROGRESS'
export type Stage = 'PRE_ESTABLISHMENT' | 'PRE_OPERATION' | 'OPERATIONAL' | 'RENEWAL' | 'EVENT'

export interface Reason { ruleCode: string; reason: string; nextStep: string | null }

export interface Instance {
  id: number
  status: string
  storedStatus: string
  licenceNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  expiry: { state: ExpiryState; daysLeft: number | null }
  applicationNo: string | null
  submittedOn: string | null
  applicationDeadline: string | null
  docsDone: number
  docsRequired: number
  docsLinked: number
  updatedAt: string
}

export interface LicenceItem {
  code: string
  name: string
  kind: string
  category: string
  level: 'CENTRAL' | 'STATE' | 'UT' | 'LOCAL'
  jurisdiction: string
  stage: Stage
  obligation: 'MANDATORY' | 'CONDITIONAL' | 'OPTIONAL'
  summary: string
  authority: { code: string; name: string } | null
  verification: 'VERIFIED' | 'NEEDS_VERIFICATION'
  lastVerifiedOn: string | null
  recordStatus: string
  sourceUrl: string | null
  applicationUrl: string | null
  result: LicenceResult
  reasons: Reason[]
  missing: string[]
  noRule: boolean
  outOfArea: boolean
  docReqCount: number
  instance: Instance | null
}

export interface LicenceSummary {
  identified: number; likely: number; potential: number; needsVerification: number; notIndicated: number
  tracked: number; active: number; applicationPending: number; expiringSoon: number; expired: number; missing: number
}

export interface Overview {
  profileComplete: boolean
  business: { name: string | null; state: string | null; city: string | null; sector: string | null; businessType: string | null } | null
  coverage: {
    state: { code: string; name: string; coverage: 'COVERED' | 'PARTIAL' | 'NOT_COVERED'; note: string | null } | null
    central: string
    coveredStates: string[]
    totalStates: number
    records: number
    verified: number
  }
  evaluatedAt: string
  today: string
  reminderDays: number[]
  summary: LicenceSummary
  items: LicenceItem[]
}

export interface CalendarEvent {
  id: string
  date: string
  kind: 'LICENCE_EXPIRY' | 'RENEWAL_REMINDER' | 'APPLICATION_DEADLINE' | 'DOCUMENT_EXPIRY' | 'DOCUMENT_REVIEW' | 'TASK_DUE' | 'SCHEME_DATE'
  title: string
  detail: string | null
  link: string | null
  severity: 'info' | 'warning' | 'risk'
}

export const RESULT_META: Record<LicenceResult, { label: string; short: string; tone: 'ok' | 'info' | 'review' | 'neutral'; blurb: string }> = {
  LIKELY_REQUIRED: { label: 'Likely required', short: 'Likely', tone: 'ok', blurb: 'Your answers strongly point to these.' },
  POTENTIALLY_APPLICABLE: { label: 'Potentially applicable', short: 'Potential', tone: 'info', blurb: 'These depend on conditions worth checking.' },
  NEEDS_VERIFICATION: { label: 'Needs verification', short: 'Verify', tone: 'review', blurb: 'We do not have enough information to tell.' },
  NOT_INDICATED: { label: 'Not currently indicated', short: 'Not indicated', tone: 'neutral', blurb: 'Nothing in your profile points to these right now.' },
}

export const STAGES: { key: Stage[]; title: string; sub: string }[] = [
  { key: ['PRE_ESTABLISHMENT'], title: 'Before you start', sub: 'Registering the business and approvals needed before you set up.' },
  { key: ['PRE_OPERATION'], title: 'Before you operate', sub: 'Approvals to hold before you open or start production.' },
  { key: ['OPERATIONAL', 'EVENT'], title: 'Ongoing', sub: 'Registrations that come with running the business, or when something happens.' },
  { key: ['RENEWAL'], title: 'Renewals', sub: 'Approvals that must be renewed.' },
]

export const STATUS_LABEL: Record<string, string> = {
  NOT_REQUIRED: 'Not required', POTENTIALLY_APPLICABLE: 'Potentially applicable', REQUIRED: 'Required', NOT_STARTED: 'Not started',
  DOCUMENTS_COLLECTED: 'Documents collected', SUBMITTED: 'Application submitted', UNDER_REVIEW: 'Under review', APPROVED: 'Approved',
  ACTIVE: 'Active', RENEWAL_DUE: 'Renewal due', RENEWAL_IN_PROGRESS: 'Renewal in progress', EXPIRED: 'Expired', REJECTED: 'Rejected',
}

/** The lifecycle in order, for the status picker and the progress rail. */
export const LIFECYCLE = ['NOT_STARTED', 'DOCUMENTS_COLLECTED', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ACTIVE', 'RENEWAL_DUE', 'RENEWAL_IN_PROGRESS', 'EXPIRED', 'REJECTED', 'REQUIRED', 'POTENTIALLY_APPLICABLE', 'NOT_REQUIRED']

export const EXPIRY_LABEL: Record<ExpiryState, string> = {
  NO_DATE: 'No expiry date', ACTIVE: 'Active', UPCOMING: 'Upcoming', DUE_SOON: 'Due soon', CRITICAL: 'Critical', EXPIRED: 'Expired', RENEWAL_IN_PROGRESS: 'Renewal in progress',
}

export const LEVEL_LABEL: Record<LicenceItem['level'], string> = { CENTRAL: 'Central', STATE: 'State', UT: 'Union territory', LOCAL: 'Local / municipal' }

export const resultParts = (s: LicenceSummary): Part[] => [
  { label: 'Likely required', value: s.likely, color: CHART.purple },
  { label: 'Potentially applicable', value: s.potential, color: CHART.green },
  { label: 'Needs verification', value: s.needsVerification, color: CHART.amber },
]

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–'

export function daysText(d: number | null): string {
  if (d === null) return ''
  if (d < 0) return `${Math.abs(d)} day${d === -1 ? '' : 's'} ago`
  if (d === 0) return 'today'
  return `in ${d} day${d === 1 ? '' : 's'}`
}

export interface NextAction { key: string; tone: 'risk' | 'warning' | 'info'; title: string; detail: string; to: string }

/** The few things worth doing next, most urgent first. Derived from what the server returned. */
export function nextActions(items: LicenceItem[], limit = 6): NextAction[] {
  const out: (NextAction & { rank: number })[] = []
  for (const i of items) {
    const to = `/app/licences/r/${i.code}`
    const inst = i.instance
    if (inst?.expiry.state === 'EXPIRED' && inst.status !== 'RENEWAL_IN_PROGRESS') out.push({ key: `${i.code}-x`, rank: 0, tone: 'risk', title: `Renew ${i.name}`, detail: `Expired ${daysText(inst.expiry.daysLeft)}`, to })
    else if (inst && ['CRITICAL', 'DUE_SOON'].includes(inst.expiry.state)) out.push({ key: `${i.code}-r`, rank: 1, tone: 'warning', title: `Renew ${i.name}`, detail: `Expires ${daysText(inst.expiry.daysLeft)}`, to })
    else if (i.result === 'LIKELY_REQUIRED' && (!inst || ['NOT_STARTED', 'REQUIRED', 'POTENTIALLY_APPLICABLE'].includes(inst.status))) out.push({ key: `${i.code}-s`, rank: 2, tone: 'warning', title: `Start ${i.name}`, detail: i.authority?.name ?? 'Likely required', to })
    else if (inst && inst.docsRequired > inst.docsDone) out.push({ key: `${i.code}-d`, rank: 3, tone: 'info', title: `Add documents for ${i.name}`, detail: `${inst.docsDone} of ${inst.docsRequired} checklist documents`, to })
    else if (i.result === 'NEEDS_VERIFICATION') out.push({ key: `${i.code}-v`, rank: 4, tone: 'info', title: `Verify ${i.name}`, detail: i.missing.length ? `We need ${i.missing[0]}` : 'Check with the authority', to })
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ rank: _r, ...a }) => a)
}
