import { z } from 'zod';

/**
 * Licence applicability engine.
 *
 * Rules are data (licence_rule rows): each holds a condition tree and the result to give when it
 * holds. No licence name or condition lives in this file. Pure functions, unit tested.
 *
 * Three-valued logic: a leaf on a profile answer that was never given is UNKNOWN (null), not false.
 * When no rule holds but some rule was unknown, the requirement is reported as NEEDS_VERIFICATION
 * with the questions that would settle it, instead of guessing either way.
 */

export const LICENCE_RESULTS = ['LIKELY_REQUIRED', 'POTENTIALLY_APPLICABLE', 'NEEDS_VERIFICATION', 'NOT_INDICATED'] as const;
export type LicenceResult = (typeof LICENCE_RESULTS)[number];
export type RuleResult = Exclude<LicenceResult, 'NOT_INDICATED'>;

export const LEAF_OPS = ['equals', 'in', 'gte', 'gt', 'lte', 'lt', 'contains', 'contains_any', 'exists'] as const;
export type LeafOp = (typeof LEAF_OPS)[number];

export type Leaf = { field: string; op: LeafOp; value?: unknown };
export type Condition = { all: Condition[] } | { any: Condition[] } | { not: Condition } | Leaf;

type Tri = boolean | null;

const scalar = z.union([z.string().max(100), z.number(), z.boolean()]);
const leafSchema = z.object({
  field: z.string().regex(/^[a-z_]{2,40}$/),
  op: z.enum(LEAF_OPS),
  value: z.union([scalar, z.array(scalar).max(50)]).optional(),
}).strict();

/** Validates an admin-supplied condition tree: closed operators, bounded depth and size. */
export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ all: z.array(conditionSchema).min(1).max(20) }).strict(),
    z.object({ any: z.array(conditionSchema).min(1).max(20) }).strict(),
    z.object({ not: conditionSchema }).strict(),
    leafSchema,
  ]),
) as z.ZodType<Condition>;

export function conditionDepth(c: Condition): number {
  if ('all' in c) return 1 + Math.max(...c.all.map(conditionDepth));
  if ('any' in c) return 1 + Math.max(...c.any.map(conditionDepth));
  if ('not' in c) return 1 + conditionDepth(c.not);
  return 1;
}

const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : v);
const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};
const missing = (v: unknown) => v === undefined || v === null || v === '';

function leaf(l: Leaf, profile: Record<string, unknown>): Tri {
  const actual = profile[l.field];
  if (l.op === 'exists') return !missing(actual) && !(Array.isArray(actual) && actual.length === 0);
  if (missing(actual)) return null;
  switch (l.op) {
    case 'equals': return norm(actual) === norm(l.value);
    case 'in': return Array.isArray(l.value) && l.value.map(norm).includes(norm(actual));
    case 'contains':
      return Array.isArray(actual) ? actual.map(norm).includes(norm(l.value)) : null;
    case 'contains_any': {
      if (!Array.isArray(actual) || !Array.isArray(l.value)) return null;
      const have = new Set(actual.map(norm));
      return l.value.some((v) => have.has(norm(v)));
    }
    default: {
      const a = num(actual); const b = num(l.value);
      if (a === null || b === null) return null;
      return l.op === 'gte' ? a >= b : l.op === 'gt' ? a > b : l.op === 'lte' ? a <= b : a < b;
    }
  }
}

/**
 * Evaluates a condition. `unknown` lists the profile fields whose missing answers left the
 * result undecided (only filled when the value is null).
 */
export function evaluateCondition(c: Condition, profile: Record<string, unknown>): { value: Tri; unknown: string[] } {
  const unknown = new Set<string>();
  const walk = (n: Condition): Tri => {
    if ('all' in n) {
      let sawNull = false;
      for (const k of n.all) { const v = walk(k); if (v === false) return false; if (v === null) sawNull = true; }
      return sawNull ? null : true;
    }
    if ('any' in n) {
      let sawNull = false;
      for (const k of n.any) { const v = walk(k); if (v === true) return true; if (v === null) sawNull = true; }
      return sawNull ? null : false;
    }
    if ('not' in n) { const v = walk(n.not); return v === null ? null : !v; }
    const v = leaf(n, profile);
    if (v === null) unknown.add(n.field);
    return v;
  };
  const value = walk(c);
  return { value, unknown: value === null ? [...unknown] : [] };
}

export interface LicenceRule {
  ruleCode: string;
  requirementCode: string;
  condition: Condition;
  result: RuleResult;
  reasonText: string;
  nextStep: string | null;
  active: boolean;
}

export interface RequirementScope {
  code: string;
  /** IN for all of India, otherwise a state/UT code. */
  jurisdiction: string;
}

export interface LicenceReason { ruleCode: string; reason: string; nextStep: string | null }

export interface LicenceEvaluation {
  code: string;
  result: LicenceResult;
  reasons: LicenceReason[];
  /** Profile fields that would settle a NEEDS_VERIFICATION caused by missing answers. */
  missingFields: string[];
  /** True when no active rule exists for this requirement yet. */
  noRule: boolean;
}

const STRENGTH: Record<LicenceResult, number> = { LIKELY_REQUIRED: 4, POTENTIALLY_APPLICABLE: 3, NEEDS_VERIFICATION: 2, NOT_INDICATED: 1 };

/** Requirements that apply where the business is: all-India ones, plus its own state's. */
export function inScope(req: RequirementScope, stateCode: string | null): boolean {
  return req.jurisdiction === 'IN' || (stateCode !== null && req.jurisdiction === stateCode);
}

/**
 * Evaluates every in-scope requirement. The strongest matching rule wins and all matching reasons
 * are kept. Results are sorted strongest first, then by code, so output is stable.
 */
export function evaluateLicences(
  profile: Record<string, unknown>,
  requirements: readonly RequirementScope[],
  rules: readonly LicenceRule[],
  stateCode: string | null,
): LicenceEvaluation[] {
  const byReq = new Map<string, LicenceRule[]>();
  for (const r of rules) if (r.active) byReq.set(r.requirementCode, [...(byReq.get(r.requirementCode) ?? []), r]);

  const out: LicenceEvaluation[] = [];
  for (const req of requirements) {
    if (!inScope(req, stateCode)) continue;
    const own = byReq.get(req.code) ?? [];
    let result: LicenceResult = 'NOT_INDICATED';
    const reasons: LicenceReason[] = [];
    const missingFields = new Set<string>();
    for (const rule of own) {
      const { value, unknown } = evaluateCondition(rule.condition, profile);
      if (value === true) {
        reasons.push({ ruleCode: rule.ruleCode, reason: rule.reasonText, nextStep: rule.nextStep });
        if (STRENGTH[rule.result] > STRENGTH[result]) result = rule.result;
      } else if (value === null) {
        unknown.forEach((f) => missingFields.add(f));
      }
    }
    if (result === 'NOT_INDICATED' && missingFields.size > 0) result = 'NEEDS_VERIFICATION';
    out.push({
      code: req.code,
      result,
      reasons,
      // Only report missing answers when they are what is holding the result back.
      missingFields: result === 'NEEDS_VERIFICATION' || result === 'NOT_INDICATED' ? [...missingFields] : [],
      noRule: own.length === 0,
    });
  }
  return out.sort((a, b) => STRENGTH[b.result] - STRENGTH[a.result] || a.code.localeCompare(b.code));
}

/** Plain words for profile fields, used in "we need to know…" prompts. Not rule content. */
export const FIELD_LABELS: Record<string, string> = {
  legal_structure: 'your business structure',
  employees: 'how many people you employ',
  annual_turnover_lakh: 'your annual turnover',
  gst_registered: 'whether you are GST registered',
  ecommerce_sales: 'whether you sell online',
  imports: 'whether you import',
  exports: 'whether you export',
  msme_class: 'your investment and turnover range',
  udyam_registered: 'whether you have Udyam registration',
  activities: 'your business activities',
  dpiit_startup: 'whether you want startup recognition',
  setup_stage: 'whether you are starting or already running',
  business_type: 'whether you manufacture, trade or provide services',
  hazardous_materials: 'whether you handle hazardous materials',
  foreign_investment: 'whether you have foreign investment',
  fleet: 'whether you run vehicles for the business',
  high_power_load: 'your electricity needs',
  premises_type: 'your premises type',
  pollution_impact: 'whether your operations cause pollution',
  alcohol: 'whether you deal in alcohol',
  city: 'your city',
  state: 'your state',
  district: 'your district',
};
