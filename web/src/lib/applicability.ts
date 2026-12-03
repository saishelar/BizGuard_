import { CHART, type Part, type Row } from '../components/charts'

export type Label = 'APPLICABLE' | 'POTENTIALLY_APPLICABLE' | 'NEEDS_REVIEW' | 'NOT_APPLICABLE'

export interface FrameworkResult {
  code: string
  name: string
  category: string
  type: 'LEGAL' | 'VOLUNTARY' | 'CHECKLIST'
  description: string | null
  placeholder: boolean
  requirementCount: number
  label: Label
  reasons: { ruleCode: string; reason: string; sourceUrl: string | null }[]
  lawPath: string | null
}

export interface ApplicabilityResponse {
  profileComplete: boolean
  profileUpdatedAt: string | null
  evaluatedAt: string
  results: FrameworkResult[]
}

export const LIKELY: Label[] = ['APPLICABLE', 'POTENTIALLY_APPLICABLE']

const LABEL_TEXT: Record<Label, string> = {
  APPLICABLE: 'Applicable', POTENTIALLY_APPLICABLE: 'Potentially applicable', NEEDS_REVIEW: 'Needs review', NOT_APPLICABLE: 'Not flagged',
}

/** How the frameworks split across results, for a segmented bar. Wording stays "may matter", never "compliant". */
export function resultParts(results: FrameworkResult[]): Part[] {
  const n = (l: Label[]) => results.filter((r) => l.includes(r.label)).length
  return [
    { label: 'Likely to matter', value: n(LIKELY), color: CHART.purple },
    { label: 'Needs review', value: n(['NEEDS_REVIEW']), color: CHART.amber },
    { label: 'Not flagged', value: n(['NOT_APPLICABLE']), color: CHART.neutral },
  ]
}

/** Requirements to check per flagged framework, largest first. */
export function requirementRows(results: FrameworkResult[]): Row[] {
  return results
    .filter((r) => r.label !== 'NOT_APPLICABLE')
    .sort((a, b) => b.requirementCount - a.requirementCount || a.name.localeCompare(b.name))
    .map((r) => ({ label: r.name, value: r.requirementCount, sub: LABEL_TEXT[r.label], to: r.lawPath ?? '/app/library', muted: r.label === 'NEEDS_REVIEW' }))
}
