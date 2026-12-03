import { Router } from 'express';
import {
  evaluateApplicability, type ApplicabilityLabel, type ApplicabilityRule, type ProfileFields, type RuleReason,
} from '../../engine/applicability.js';
import { authOf } from '../../middleware/auth.js';

export interface FrameworkRow {
  framework_id: number;
  code: string;
  name: string;
  category: string;
  type: string;
  description: string | null;
  placeholder: boolean;
  requirement?: { count: number }[];
}

export interface RuleRow {
  rule_code: string;
  framework_id: number;
  field: string;
  operator: ApplicabilityRule['operator'];
  value: unknown;
  result: ApplicabilityLabel;
  reason_text: string;
  source_url: string | null;
  active: boolean;
}

export interface FrameworkResult {
  code: string;
  name: string;
  category: string;
  type: string;
  description: string | null;
  placeholder: boolean;
  requirementCount: number;
  label: ApplicabilityLabel;
  reasons: RuleReason[];
  /** Public plain-language law pages for this framework, when the law library has them. */
  lawPath: string | null;
}

/**
 * Joins the engine's output with the framework list. Frameworks no rule flagged are shown as
 * Not Applicable, except library placeholders, which are left out unless a rule flags them.
 * Pure, so it is unit tested without a database.
 */
export function buildResults(
  frameworks: readonly FrameworkRow[],
  rules: readonly RuleRow[],
  profile: ProfileFields,
  lawCodes: ReadonlySet<string>,
): FrameworkResult[] {
  const flagged = new Map(
    evaluateApplicability(profile, rules.map((r) => ({
      ruleCode: r.rule_code, frameworkId: r.framework_id, field: r.field, operator: r.operator, value: r.value,
      result: r.result, reasonText: r.reason_text, sourceUrl: r.source_url, active: r.active,
    }))).map((f, i) => [f.frameworkId, { ...f, rank: i }]),
  );

  return frameworks
    .filter((f) => flagged.has(f.framework_id) || !f.placeholder)
    .map((f) => {
      const hit = flagged.get(f.framework_id);
      return {
        rank: hit?.rank ?? Number.MAX_SAFE_INTEGER,
        result: {
          code: f.code, name: f.name, category: f.category, type: f.type, description: f.description,
          placeholder: f.placeholder, requirementCount: f.requirement?.[0]?.count ?? 0,
          label: hit?.label ?? 'NOT_APPLICABLE',
          reasons: hit?.reasons ?? [],
          lawPath: lawCodes.has(f.code) ? `/${f.code.toLowerCase()}` : null,
        } satisfies FrameworkResult,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.result.name.localeCompare(b.result.name))
    .map((x) => x.result);
}

/**
 * GET /api/applicability: runs the stored rules against this organisation's profile.
 * Computed on each request (the engine is a pure function, so the same profile and rules always
 * give the same answer); read-only, so every role, consultants included, can see it.
 */
export function applicabilityRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const [profile, frameworks, rules, laws] = await Promise.all([
      db.from('business_profile').select('*').eq('org_id', user.orgId).maybeSingle(),
      db.from('framework').select('framework_id, code, name, category, type, description, placeholder, requirement(count)').order('framework_id'),
      db.from('applicability_rule').select('rule_code, framework_id, field, operator, value, result, reason_text, source_url, active').eq('active', true),
      db.from('law_instrument').select('framework_code'),
    ]);
    for (const r of [profile, frameworks, rules, laws]) if (r.error) throw r.error;

    const row = (profile.data ?? null) as ProfileFields | null;
    const results = row
      ? buildResults(frameworks.data as FrameworkRow[], rules.data as RuleRow[], row, new Set((laws.data ?? []).map((l) => l.framework_code as string)))
      : [];

    res.json({
      profileComplete: !!row?.completed_at,
      profileUpdatedAt: (row?.updated_at as string | undefined) ?? null,
      evaluatedAt: new Date().toISOString(),
      results,
    });
  });

  return router;
}
