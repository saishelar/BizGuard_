/**
 * Applicability rules engine (documentation pack, section 9).
 *
 * Rules are data: each one says "if profile.field <operator> value, flag this framework with this
 * result and reason". No framework name appears in this file, so new rules need no redeploy.
 * Pure function: the same profile and rules always give the same output (NFR4).
 */

export const LABELS = ['APPLICABLE', 'POTENTIALLY_APPLICABLE', 'NEEDS_REVIEW', 'NOT_APPLICABLE'] as const;
export type ApplicabilityLabel = (typeof LABELS)[number];

export type RuleOperator = 'equals' | 'in' | 'gte' | 'lte';

/** Higher number wins when several rules flag the same framework. */
const STRENGTH: Record<ApplicabilityLabel, number> = {
  APPLICABLE: 4,
  POTENTIALLY_APPLICABLE: 3,
  NEEDS_REVIEW: 2,
  NOT_APPLICABLE: 1,
};

export interface ApplicabilityRule {
  ruleCode: string;
  frameworkId: number;
  field: string;
  operator: RuleOperator;
  value: unknown;
  result: ApplicabilityLabel;
  reasonText: string;
  sourceUrl?: string | null;
  active: boolean;
}

export interface RuleReason {
  ruleCode: string;
  reason: string;
  sourceUrl: string | null;
}

export interface FrameworkApplicability {
  frameworkId: number;
  label: ApplicabilityLabel;
  reasons: RuleReason[];
}

/** Profile values keyed by business_profile column name, e.g. { handles_personal_data: true }. */
export type ProfileFields = Record<string, unknown>;

function normalise(v: unknown): unknown {
  return typeof v === 'string' ? v.trim().toLowerCase() : v;
}

function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** Does one rule's condition hold for this profile? Missing or null profile values never match. */
export function ruleMatches(rule: ApplicabilityRule, profile: ProfileFields): boolean {
  const actual = profile[rule.field];
  if (actual === undefined || actual === null) return false;

  switch (rule.operator) {
    case 'equals':
      return normalise(actual) === normalise(rule.value);
    case 'in':
      return Array.isArray(rule.value) && rule.value.map(normalise).includes(normalise(actual));
    case 'gte':
    case 'lte': {
      const a = toNumber(actual);
      const b = toNumber(rule.value);
      if (a === null || b === null) return false;
      return rule.operator === 'gte' ? a >= b : a <= b;
    }
    default:
      return false;
  }
}

/**
 * Evaluate all active rules. Returns one entry per framework that at least one rule flagged:
 * the strongest label wins and every matching reason is listed. Sorted strongest first.
 * Frameworks no rule flagged are left out; the caller can show them as Not Applicable.
 */
export function evaluateApplicability(
  profile: ProfileFields,
  rules: readonly ApplicabilityRule[],
): FrameworkApplicability[] {
  const byFramework = new Map<number, FrameworkApplicability>();

  for (const rule of rules) {
    if (!rule.active || !ruleMatches(rule, profile)) continue;

    const reason: RuleReason = {
      ruleCode: rule.ruleCode,
      reason: rule.reasonText,
      sourceUrl: rule.sourceUrl ?? null,
    };
    const existing = byFramework.get(rule.frameworkId);
    if (!existing) {
      byFramework.set(rule.frameworkId, { frameworkId: rule.frameworkId, label: rule.result, reasons: [reason] });
    } else {
      existing.reasons.push(reason);
      if (STRENGTH[rule.result] > STRENGTH[existing.label]) existing.label = rule.result;
    }
  }

  return [...byFramework.values()].sort(
    (a, b) => STRENGTH[b.label] - STRENGTH[a.label] || a.frameworkId - b.frameworkId,
  );
}
