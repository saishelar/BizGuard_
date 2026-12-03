import { evaluateCondition, type Condition } from './licensing.js';

/**
 * Scheme eligibility engine.
 *
 * Criteria are data (scheme_criterion rows) using the same condition trees and three-valued logic as
 * licence rules: an answer that was never given is unknown, shown as "Needs info", never as a fail.
 * No scheme name or condition lives in this file. Pure functions, unit tested.
 *
 * Wording rule: BizGuard never says a business IS eligible. The best result is "May be eligible",
 * because criteria only cover what the profile can answer; the official guidelines decide.
 */

export const SCHEME_RESULTS = ['MAY_BE_ELIGIBLE', 'NEEDS_INFO', 'NOT_ELIGIBLE', 'OTHER_STATE'] as const;
export type SchemeResult = (typeof SCHEME_RESULTS)[number];

export interface SchemeCriterion {
  label: string;
  condition: Condition;
  kind: 'REQUIRED' | 'PREFERRED';
  failText: string | null;
  sort: number;
}

export interface CriterionOutcome {
  label: string;
  kind: 'REQUIRED' | 'PREFERRED';
  /** true = met, false = not met, null = needs an answer. */
  met: boolean | null;
  failText: string | null;
  /** Profile fields that would settle an unknown criterion. */
  missing: string[];
}

export interface SchemeEvaluation {
  result: SchemeResult;
  criteria: CriterionOutcome[];
  /** Unique fields that would settle the NEEDS_INFO criteria, in order of first appearance. */
  missingFields: string[];
  /** Count of PREFERRED criteria met (higher rates, priority groups). */
  plusPoints: number;
}

/** Quiz education answers as years of schooling, so criteria can say "at least Class 8". */
export const EDUCATION_YEARS: Record<string, number> = {
  none: 0, below_8: 5, class_8: 8, class_10: 10, class_12: 12, iti_diploma: 12, graduate: 15, postgraduate: 17,
};

/** Whole years between two ISO dates (floor). */
export function yearsBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`);
  let y = b.getUTCFullYear() - a.getUTCFullYear();
  if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) y--;
  return y;
}

/**
 * Adds the derived fields criteria use: state_code, business_age_years, founder_education_years.
 * "Prefer not to say" for social category is treated as not answered, so it never fails a criterion.
 */
export function schemeProfile(profile: Record<string, unknown> | null, stateCode: string | null, today: string): Record<string, unknown> {
  const p: Record<string, unknown> = { ...(profile ?? {}) };
  p.state_code = stateCode;
  const est = typeof p.established_on === 'string' ? p.established_on : null;
  p.business_age_years = est ? Math.max(0, yearsBetween(est, today)) : null;
  const edu = typeof p.founder_education === 'string' ? EDUCATION_YEARS[p.founder_education] : undefined;
  p.founder_education_years = edu ?? null;
  if (p.social_category === 'prefer_not') p.social_category = null;
  return p;
}

export function evaluateScheme(
  scheme: { jurisdiction: string },
  criteria: readonly SchemeCriterion[],
  profile: Record<string, unknown>,
): SchemeEvaluation {
  const ordered = [...criteria].sort((a, b) => a.sort - b.sort);
  const outcomes: CriterionOutcome[] = ordered.map((c) => {
    const r = evaluateCondition(c.condition, profile);
    return { label: c.label, kind: c.kind, met: r.value, failText: c.failText, missing: r.unknown };
  });
  const required = outcomes.filter((o) => o.kind === 'REQUIRED');
  const missingFields = [...new Set(outcomes.filter((o) => o.met === null).flatMap((o) => o.missing))];
  const plusPoints = outcomes.filter((o) => o.kind === 'PREFERRED' && o.met === true).length;

  const stateCode = typeof profile.state_code === 'string' ? profile.state_code : null;
  if (scheme.jurisdiction !== 'IN' && stateCode && scheme.jurisdiction !== stateCode) {
    return { result: 'OTHER_STATE', criteria: outcomes, missingFields, plusPoints };
  }
  let result: SchemeResult;
  if (required.some((o) => o.met === false)) result = 'NOT_ELIGIBLE';
  else if (required.some((o) => o.met === null)) result = 'NEEDS_INFO';
  // A scheme with no checkable criteria can't be matched: ask the user to read its eligibility.
  else if (required.length === 0 && scheme.jurisdiction === 'IN') result = 'NEEDS_INFO';
  else result = 'MAY_BE_ELIGIBLE';
  return { result, criteria: outcomes, missingFields, plusPoints };
}

const RANK: Record<SchemeResult, number> = { MAY_BE_ELIGIBLE: 0, NEEDS_INFO: 1, NOT_ELIGIBLE: 2, OTHER_STATE: 3 };

/** Sort for the finder: best match first, then own-state schemes before central, then more plus points. */
export function compareMatches(
  a: { result: SchemeResult; plusPoints: number; level: string; sort: number },
  b: { result: SchemeResult; plusPoints: number; level: string; sort: number },
): number {
  return RANK[a.result] - RANK[b.result]
    || (a.level === 'CENTRAL' ? 1 : 0) - (b.level === 'CENTRAL' ? 1 : 0)
    || b.plusPoints - a.plusPoints
    || a.sort - b.sort;
}

/** Plain-language labels for the fields a criterion can ask about (used for "Needs info" prompts). */
export const SCHEME_FIELD_LABELS: Record<string, string> = {
  state_code: 'State', business_type: 'Business type', sector: 'Sector', activities: 'Activities', msme_class: 'MSME class',
  udyam_registered: 'Udyam registration', gst_registered: 'GST registration', dpiit_startup: 'DPIIT startup recognition',
  exports: 'Exports', women_led: 'Woman-led business', social_category: 'Social category', setup_stage: 'Planning or operating',
  legal_structure: 'Legal structure', employees: 'Employees', annual_turnover_lakh: 'Annual turnover',
  business_age_years: 'Date the business started', founder_age: "Founder's age", founder_education_years: "Founder's education",
  first_generation: 'First-generation entrepreneur', ex_serviceman: 'Ex-serviceman', pwd_owner: 'Person with disability',
  minority_owner: 'Minority community', area_type: 'Rural or urban', project_cost_lakh: 'Project cost / loan need',
  family_income_lakh: 'Family income', funding_purpose: 'What the money is for', traditional_artisan: 'Traditional artisan',
  prior_govt_subsidy: 'Earlier government subsidy',
};
