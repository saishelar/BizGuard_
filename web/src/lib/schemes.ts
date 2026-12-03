/** Government scheme types and labels shared by the scheme pages. */

export type SchemeResult = 'MAY_BE_ELIGIBLE' | 'NEEDS_INFO' | 'NOT_ELIGIBLE' | 'OTHER_STATE'
export type OpenStatus = 'OPEN' | 'ALWAYS_OPEN' | 'WINDOW' | 'CLOSED' | 'UNKNOWN'
export type TrackerStatus = 'INTERESTED' | 'PREPARING' | 'APPLIED' | 'SANCTIONED' | 'REJECTED' | 'WITHDRAWN'

export interface MissingField { field: string; label: string }

export interface SchemeListItem {
  code: string
  name: string
  shortName: string | null
  level: 'CENTRAL' | 'STATE' | 'UT'
  jurisdiction: string
  authority: string
  category: string
  targetGroups: string[]
  summary: string
  maxBenefit: string | null
  openStatus: OpenStatus
  period: string | null
  verification: 'VERIFIED' | 'NEEDS_VERIFICATION'
  closed: boolean
  result: SchemeResult
  plusPoints: number
  missing: MissingField[]
  tracked: { id: number; status: TrackerStatus } | null
}

export interface SchemeList {
  state: string | null
  stateName: string | null
  quizDone: boolean
  counts: Record<SchemeResult, number>
  items: SchemeListItem[]
  askNext: (MissingField & { count: number })[]
}

export interface SchemeState {
  code: string
  name: string
  kind: 'STATE' | 'UT'
  schemes: number
  coverage: 'SCHEMES_LISTED' | 'CENTRAL_ONLY'
  helpText: string | null
  helpUrl: string | null
}

export interface SchemeOptions { states: SchemeState[]; centralCount: number; categories: string[]; groups: string[] }

export interface CriterionResult { label: string; kind: 'REQUIRED' | 'PREFERRED'; met: boolean | null; failText: string | null; missing: MissingField[] }

export interface SchemeDetail {
  scheme: {
    code: string; name: string; shortName: string | null; level: string; jurisdiction: string; jurisdictionName: string
    authority: string; category: string; targetGroups: string[]; businessStage: 'NEW' | 'EXISTING' | 'ANY'
    summary: string; benefits: string; maxBenefit: string | null; eligibility: string; howToApply: string | null
    applicationUrl: string | null; sourceUrl: string | null; guidelineUrl: string | null; openStatus: OpenStatus; period: string | null
    validUntil: string | null; linkCheckedOn: string | null; verification: 'VERIFIED' | 'NEEDS_VERIFICATION'; verificationNote: string | null; closed: boolean
  }
  match: { result: SchemeResult; plusPoints: number; missing: MissingField[]; criteria: CriterionResult[] }
  documents: { id: number; name: string; need: 'MANDATORY' | 'CONDITIONAL'; note: string | null }[]
  tracker: {
    id: number; status: TrackerStatus; docsReady: number[]; applicationNo: string | null; appliedOn: string | null
    nextDate: string | null; nextDateLabel: string | null; notes: string | null; updatedAt: string
  } | null
}

export interface TrackerItem {
  id: number; schemeCode: string; name: string; shortName: string | null; level: string | null; jurisdiction: string | null
  applicationUrl: string | null; openStatus: OpenStatus; status: TrackerStatus; docsReady: number; docsTotal: number
  applicationNo: string | null; appliedOn: string | null; nextDate: string | null; nextDateLabel: string | null; notes: string | null; updatedAt: string
}

export const RESULT_META: Record<SchemeResult, { label: string; tone: 'ok' | 'info' | 'review' | 'risk' | 'neutral'; hint: string }> = {
  MAY_BE_ELIGIBLE: { label: 'May be eligible', tone: 'ok', hint: 'Your answers meet every check we can make. The official guidelines decide.' },
  NEEDS_INFO: { label: 'Needs more information', tone: 'info', hint: 'Some checks need an answer you have not given yet.' },
  NOT_ELIGIBLE: { label: 'Not eligible on current answers', tone: 'neutral', hint: 'At least one required check fails with your current answers.' },
  OTHER_STATE: { label: 'Other state', tone: 'neutral', hint: 'This scheme is for businesses in another state.' },
}

export const OPEN_LABEL: Record<OpenStatus, string> = {
  OPEN: 'Accepting applications', ALWAYS_OPEN: 'Open all year', WINDOW: 'Opens in windows', CLOSED: 'Closed', UNKNOWN: 'Status not confirmed',
}

export const CATEGORY_LABEL: Record<string, string> = {
  CREDIT: 'Loan / credit', SUBSIDY: 'Subsidy', GRANT: 'Grant', INTEREST_SUBVENTION: 'Interest support', GUARANTEE: 'Credit guarantee',
  INCENTIVE_PACKAGE: 'State incentives', CERTIFICATION_SUPPORT: 'Certification support', MARKET_SUPPORT: 'Market & procurement', SKILL_SUPPORT: 'Skills & incubation',
}

export const GROUP_LABEL: Record<string, string> = {
  women: 'Women', sc_st: 'SC / ST', youth: 'Youth', first_generation: 'First-generation', artisan: 'Artisans', startup: 'Startups',
  rural: 'Rural', food_processing: 'Food processing', street_vendor: 'Street vendors', exporters: 'Exporters', existing_msme: 'Existing MSMEs',
  new_enterprise: 'New enterprises', minority: 'Minorities', pwd: 'Persons with disability', ex_serviceman: 'Ex-servicemen',
}

export const LEVEL_LABEL: Record<string, string> = { CENTRAL: 'Central', STATE: 'State', UT: 'Union territory' }

export const TRACKER_LABEL: Record<TrackerStatus, string> = {
  INTERESTED: 'Interested', PREPARING: 'Preparing', APPLIED: 'Applied', SANCTIONED: 'Sanctioned', REJECTED: 'Rejected', WITHDRAWN: 'Withdrawn',
}
export const TRACKER_ORDER: TrackerStatus[] = ['INTERESTED', 'PREPARING', 'APPLIED', 'SANCTIONED', 'REJECTED', 'WITHDRAWN']
