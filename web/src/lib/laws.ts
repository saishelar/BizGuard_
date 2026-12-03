import { api } from './api'

/** Law library, as returned by GET /api/laws/:code (public). */
export type InstrumentKind = 'ACT' | 'DRAFT_RULES' | 'RULES' | 'ORDER' | 'NOTIFICATION' | 'CORRIGENDUM'

/** Instruments that change another one's text (shown as "Amended" or "Corrected" on it). */
export const isAmending = (k: InstrumentKind) => k === 'ORDER' || k === 'CORRIGENDUM'
/** Supporting notifications: listed on /dpdp/notifications rather than as their own tab. */
export const isSupporting = (k: InstrumentKind) => k === 'NOTIFICATION' || k === 'CORRIGENDUM'
/** Slug of the page that lists the supporting notifications. */
export const NOTIFICATIONS_SLUG = 'notifications'
export type Starts = 'ON_ENACTMENT' | 'ON_NOTIFICATION' | 'AFTER_12_MONTHS' | 'AFTER_18_MONTHS' | 'NOT_ADOPTED' | 'ON_PUBLICATION'
export type ChangeType = 'NEW' | 'CHANGED' | 'UNCHANGED' | 'RENUMBERED' | 'SPLIT' | 'AMENDED' | 'DROPPED'

export interface Instrument {
  instrument_id: number
  slug: string
  kind: InstrumentKind
  title: string
  short_title: string
  gazette_ref: string | null
  issued_on: string
  status: 'IN_FORCE' | 'PHASED' | 'SUPERSEDED' | 'IN_EFFECT'
  is_current: boolean
  summary: string
  what_changed: string | null
  source_url: string | null
  replaces_slug: string | null
  sort: number
}

export interface Provision {
  provision_id: number
  instrument_id: number
  ref: string
  label: string
  title: string
  chapter: string | null
  topic: string
  applies_to: string
  summary: string
  msme_note: string | null
  starts: Starts
  effective_on: string | null
  change_type: ChangeType | null
  change_note: string | null
  previous_provision_id: number | null
  status: 'DRAFT_UNVERIFIED' | 'ACTIVE'
  last_verified: string | null
  sort: number
}

export interface LawEvent { event_id: number; happened_on: string; title: string; detail: string | null; instrument_slug: string | null; verified: boolean }

export interface LawLibrary { code: string; instruments: Instrument[]; provisions: Provision[]; events: LawEvent[] }

export const fetchLaw = (code: string) => api<LawLibrary>(`/laws/${encodeURIComponent(code)}`)

/** Indexes for walking a provision's history both ways. */
export function indexLaw(lib: LawLibrary) {
  const instrumentById = new Map(lib.instruments.map((i) => [i.instrument_id, i]))
  const bySlug = new Map(lib.instruments.map((i) => [i.slug, i]))
  const provisionById = new Map(lib.provisions.map((p) => [p.provision_id, p]))
  const successors = new Map<number, Provision[]>()
  for (const p of lib.provisions) {
    if (p.previous_provision_id == null) continue
    successors.set(p.previous_provision_id, [...(successors.get(p.previous_provision_id) ?? []), p])
  }
  return { instrumentById, bySlug, provisionById, successors }
}
export type LawIndex = ReturnType<typeof indexLaw>

/** Today as YYYY-MM-DD in the visitor's time zone (start dates are calendar dates in India). */
export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const daysUntil = (iso: string, from = todayIso()) =>
  Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5)

export const fmtDate = (iso: string, style: 'long' | 'short' = 'long') =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' })

export const isInForce = (p: Provision, today = todayIso()) => !!p.effective_on && p.effective_on <= today

export const STARTS_LABEL: Record<Starts, string> = {
  ON_ENACTMENT: 'On enactment',
  ON_NOTIFICATION: 'On notification',
  AFTER_12_MONTHS: 'Phase 2 · after 12 months',
  AFTER_18_MONTHS: 'Phase 3 · after 18 months',
  NOT_ADOPTED: 'Never in force',
  ON_PUBLICATION: 'On publication',
}

export const CHANGE_LABEL: Record<ChangeType, string> = {
  NEW: 'New',
  CHANGED: 'Changed',
  UNCHANGED: 'Unchanged',
  RENUMBERED: 'Renumbered',
  SPLIT: 'Split',
  AMENDED: 'Amended',
  DROPPED: 'Dropped',
}

export const KIND_LABEL: Record<InstrumentKind, string> = {
  ACT: 'Act', DRAFT_RULES: 'Draft rules', RULES: 'Rules', ORDER: 'Order', NOTIFICATION: 'Notification', CORRIGENDUM: 'Corrigendum',
}

export const STATUS_LABEL: Record<Instrument['status'], string> = {
  IN_FORCE: 'In force', PHASED: 'In force in phases', SUPERSEDED: 'Superseded', IN_EFFECT: 'In effect',
}

export const TOPICS: { id: string; label: string }[] = [
  { id: 'scope', label: 'Who it covers' },
  { id: 'notice-consent', label: 'Notice and consent' },
  { id: 'legitimate-uses', label: 'Uses without consent' },
  { id: 'security', label: 'Security safeguards' },
  { id: 'breach', label: 'Data breaches' },
  { id: 'retention', label: 'Retention and erasure' },
  { id: 'contact-grievance', label: 'Contact and grievances' },
  { id: 'rights', label: 'People’s rights' },
  { id: 'children', label: 'Children and guardians' },
  { id: 'cross-border', label: 'Transfers abroad' },
  { id: 'sdf', label: 'Significant Data Fiduciaries' },
  { id: 'consent-managers', label: 'Consent managers' },
  { id: 'exemptions', label: 'Exemptions' },
  { id: 'appeals-penalties', label: 'Penalties and appeals' },
  { id: 'board', label: 'Data Protection Board' },
  { id: 'government', label: 'Government powers' },
  { id: 'general', label: 'General' },
]

/** Who a provision is mainly for; "business" ones are shown by default on the latest page. */
export const BUSINESS_AUDIENCE = ['ALL_FIDUCIARIES', 'SDF', 'LARGE_PLATFORMS', 'CONSENT_MANAGERS']
export const AUDIENCE_LABEL: Record<string, string> = {
  ALL_FIDUCIARIES: 'Every business',
  SDF: 'Significant Data Fiduciaries',
  LARGE_PLATFORMS: 'Large platforms',
  CONSENT_MANAGERS: 'Consent managers',
  STATE: 'Government bodies',
  BOARD: 'The Board',
  GOVERNMENT: 'Central Government',
  INDIVIDUALS: 'Individuals',
  GENERAL: 'General',
}

/** Splits a summary into an intro line and "- " bullet points. */
export function splitBullets(text: string): { intro: string; bullets: string[] } {
  const lines = text.split('\n')
  const bullets = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
  const intro = lines.filter((l) => !l.startsWith('- ')).join(' ').trim()
  return { intro, bullets }
}
