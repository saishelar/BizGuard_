import { api } from './api'

/** Law library, as returned by GET /api/laws/:code (public). */
export type InstrumentKind = 'ACT' | 'DRAFT_RULES' | 'RULES' | 'ORDER' | 'NOTIFICATION' | 'CORRIGENDUM' | 'DIRECTIONS' | 'GUIDELINES' | 'FAQ' | 'FORM'

/** Instruments that change another one's text (shown as "Amended" or "Corrected" on it). */
export const isAmending = (k: InstrumentKind) => k === 'ORDER' || k === 'CORRIGENDUM'
/** Instruments whose items build on another instrument's (chips and link labels on the earlier item). */
export const updatesOthers = (k: InstrumentKind) => isAmending(k) || k === 'DIRECTIONS'
/** Link label on an earlier item that a later one builds on. */
export const SUCCESSOR_LABEL: Partial<Record<InstrumentKind, string>> = { ORDER: 'Amended by', CORRIGENDUM: 'Corrected by', DIRECTIONS: 'Updated by' }
/** Chip on an earlier item that a later one builds on. */
export const UPDATE_CHIP: Partial<Record<InstrumentKind, string>> = { ORDER: 'Amended', CORRIGENDUM: 'Corrected', DIRECTIONS: 'Updated' }
/** Supporting notifications: listed on /dpdp/notifications rather than as their own tab. */
export const isSupporting = (k: InstrumentKind) => k === 'NOTIFICATION' || k === 'CORRIGENDUM'
/** Slug of the page that lists the supporting notifications. */
export const NOTIFICATIONS_SLUG = 'notifications'
export type Starts = 'ON_ENACTMENT' | 'ON_NOTIFICATION' | 'AFTER_12_MONTHS' | 'AFTER_18_MONTHS' | 'NOT_ADOPTED' | 'ON_PUBLICATION' | 'ON_ISSUE' | 'AFTER_60_DAYS'
export type ChangeType = 'NEW' | 'CHANGED' | 'UNCHANGED' | 'RENUMBERED' | 'SPLIT' | 'AMENDED' | 'DROPPED'

export interface Instrument {
  instrument_id: number
  slug: string
  kind: InstrumentKind
  title: string
  short_title: string
  gazette_ref: string | null
  issued_on: string
  status: 'IN_FORCE' | 'PHASED' | 'SUPERSEDED' | 'IN_EFFECT' | 'ARCHIVED'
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
  ON_ISSUE: 'On issue',
  AFTER_60_DAYS: '60 days after issue',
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
  DIRECTIONS: 'Directions', GUIDELINES: 'Guidelines', FAQ: 'FAQs', FORM: 'Form',
}

export const STATUS_LABEL: Record<Instrument['status'], string> = {
  IN_FORCE: 'In force', PHASED: 'In force in phases', SUPERSEDED: 'Superseded', IN_EFFECT: 'In effect', ARCHIVED: 'Archived',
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
  ALL_ENTITIES: 'Every business',
  MSME: 'MSMEs',
  CLOUD_VPN_DC: 'Cloud, VPN, VPS and data centres',
  VIRTUAL_ASSET: 'Virtual asset businesses',
  GOVT_ENTITIES: 'Government entities',
  AUDITORS: 'Empanelled auditors',
  AUDITEES: 'Organisations being audited',
  TECH_SUPPLIERS: 'Software and technology suppliers',
  CERT_IN: 'CERT-In',
}

export const CERTIN_TOPICS: { id: string; label: string }[] = [
  { id: 'incident-reporting', label: 'Reporting incidents' },
  { id: 'logs-records', label: 'Logs and monitoring' },
  { id: 'clock-sync', label: 'Clock synchronisation' },
  { id: 'contact-point', label: 'Point of contact and governance' },
  { id: 'provider-records', label: 'Customer records (cloud, VPN, crypto)' },
  { id: 'baseline-controls', label: 'Baseline security controls' },
  { id: 'access-passwords', label: 'Access and passwords' },
  { id: 'patching', label: 'Patching and vulnerabilities' },
  { id: 'backup-continuity', label: 'Backup and continuity' },
  { id: 'audit', label: 'Security audits' },
  { id: 'app-security', label: 'Secure applications' },
  { id: 'supply-chain', label: 'Supply chain and bills of materials' },
  { id: 'ai-security', label: 'AI security' },
  { id: 'awareness', label: 'Awareness and training' },
  { id: 'sector-guidance', label: 'Sector guidance' },
  { id: 'info-requests', label: 'Information requests and directions' },
  { id: 'penalties', label: 'Non-compliance and penalties' },
  { id: 'certin-role', label: 'CERT-In and its powers' },
  { id: 'definitions', label: 'Definitions' },
  { id: 'general', label: 'General' },
]

/** A page listing smaller documents (notifications, guidelines) instead of giving each its own tab. */
export interface LawListing { slug: string; label: string; cardTitle: string; cardSub: string; eyebrow: string; ghost: string; title: string; titleEm: string; lede: string; kinds: InstrumentKind[] }

/** Everything that differs between the law library sites (/dpdp, /cert-in). The data itself comes from the API. */
export interface LawSite {
  code: string
  base: string
  short: string
  ghost: string
  heroTitle: string
  heroEm: string
  lede: string
  loading: string
  loadingSub: string
  searchHint: string
  /** Kinds whose current items make up "the law today". */
  latestKinds: InstrumentKind[]
  /** Order of kinds inside a topic on the latest page. */
  kindOrder: InstrumentKind[]
  /** Kind whose what_changed is the headline on the latest page. */
  headlineKind: InstrumentKind
  changedLabel: string
  topics: { id: string; label: string }[]
  businessAudience: string[]
  listings: LawListing[]
}

export const DPDP_SITE: LawSite = {
  code: 'dpdp', base: '/dpdp', short: 'DPDP', ghost: 'DP',
  heroTitle: 'The DPDP law, ', heroEm: 'as it stands today',
  lede: "India's Digital Personal Data Protection Act, 2023 and its Rules, 2025 in plain language. Each section and rule shows when it starts, what it means for a small business, and what it said before it changed.",
  loading: 'Opening the DPDP library', loadingSub: 'Loading the Act, the Rules and what changed',
  searchHint: 'Search: breach, consent, 72 hours…',
  latestKinds: ['ACT', 'RULES'], kindOrder: ['RULES', 'ACT'], headlineKind: 'RULES',
  changedLabel: 'Changed from the draft',
  topics: TOPICS, businessAudience: BUSINESS_AUDIENCE,
  listings: [{
    slug: NOTIFICATIONS_SLUG, label: 'Notifications', cardTitle: 'Notifications and corrigendum', cardSub: 'Start dates, the Board, corrections',
    eyebrow: 'Supporting documents', ghost: 'GS', title: 'Notifications ', titleEm: 'and corrections',
    lede: 'The shorter official documents issued alongside the Act and Rules: when each part starts, how the Data Protection Board is set up, and printing corrections. Each links to its Gazette copy.',
    kinds: ['NOTIFICATION', 'CORRIGENDUM'],
  }],
}

export const CERTIN_SITE: LawSite = {
  code: 'certin', base: '/cert-in', short: 'CERT-In', ghost: 'CI',
  heroTitle: 'CERT-In rules, ', heroEm: 'as they stand today',
  lede: "India's cyber security rules from CERT-In in plain language: the IT Act sections behind it, the 2013 Rules, the 2022 Cyber Security Directions (6-hour incident reporting, 180-day logs) and every guideline it has issued, with what each means for a small business.",
  loading: 'Opening the CERT-In library', loadingSub: 'Loading the Act, the Rules, the Directions and guidelines',
  searchHint: 'Search: 6 hours, logs, NTP, audit…',
  latestKinds: ['ACT', 'RULES', 'DIRECTIONS', 'GUIDELINES'], kindOrder: ['DIRECTIONS', 'RULES', 'ACT', 'GUIDELINES'], headlineKind: 'DIRECTIONS',
  changedLabel: 'New or changed items',
  topics: CERTIN_TOPICS,
  businessAudience: ['ALL_ENTITIES', 'MSME', 'CLOUD_VPN_DC', 'VIRTUAL_ASSET', 'AUDITEES', 'TECH_SUPPLIERS'],
  listings: [
    {
      slug: 'guidelines', label: 'Guidelines', cardTitle: 'Guidelines', cardSub: 'MSME controls, audits, SBOM, AI and more',
      eyebrow: 'Guidelines', ghost: 'GL', title: 'Guidelines ', titleEm: 'from CERT-In',
      lede: "Every guideline on CERT-In's Guidelines page, newest first: the 15 controls for MSMEs, the audit policy, secure development, bills of materials, AI security, and the older technical notes from 2003 to 2011. Each links to CERT-In's copy.",
      kinds: ['GUIDELINES'],
    },
    {
      slug: 'documents', label: 'Documents', cardTitle: 'Notifications, FAQs and forms', cardSub: 'Appointment, FAQs, reporting forms',
      eyebrow: 'Supporting documents', ghost: 'SD', title: 'Notifications, FAQs ', titleEm: 'and forms',
      lede: "The smaller official documents around the law: the 2009 notifications that set CERT-In up, the 2016 traffic-data authorisation, CERT-In's FAQs on the 2022 Directions, and the incident and vulnerability reporting forms.",
      kinds: ['NOTIFICATION', 'CORRIGENDUM', 'FAQ', 'FORM'],
    },
  ],
}

/** The listing page a kind belongs to on a site, if it is not a tab of its own. */
export const listingFor = (site: LawSite, k: InstrumentKind) => site.listings.find((l) => l.kinds.includes(k))

/** Splits a summary into an intro line and "- " bullet points. */
export function splitBullets(text: string): { intro: string; bullets: string[] } {
  const lines = text.split('\n')
  const bullets = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
  const intro = lines.filter((l) => !l.startsWith('- ')).join(' ').trim()
  return { intro, bullets }
}
