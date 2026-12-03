import type { SupabaseClient } from '@supabase/supabase-js';
import {
  evaluateLicences, FIELD_LABELS, type Condition, type LicenceEvaluation, type LicenceReason, type LicenceResult, type LicenceRule,
} from '../../engine/licensing.js';
import { effectiveStatus, expiryState, type ExpiryState } from '../../engine/renewals.js';

/** Row shapes as selected from the database. */
export interface RequirementRow {
  requirement_id: number;
  code: string;
  version: number;
  name: string;
  kind: string;
  category: string;
  subcategory: string | null;
  level: string;
  jurisdiction: string;
  stage: string;
  obligation: string;
  sectors: string[];
  summary: string;
  source_url: string | null;
  application_url: string | null;
  renewal_url: string | null;
  verification: 'VERIFIED' | 'NEEDS_VERIFICATION';
  last_verified_on: string | null;
  status: string;
  authority: { code: string; name: string; level: string; website_url: string | null } | null;
}

export interface RuleRow {
  rule_code: string;
  requirement_code: string;
  condition: Condition;
  result: Exclude<LicenceResult, 'NOT_INDICATED'>;
  reason_text: string;
  next_step: string | null;
  active: boolean;
}

export interface InstanceRow {
  org_licence_id: number;
  requirement_code: string;
  status: string;
  licence_number: string | null;
  issued_on: string | null;
  expires_on: string | null;
  application_no: string | null;
  submitted_on: string | null;
  application_deadline: string | null;
  updated_at: string;
}

export interface DocReqRow { doc_req_id: number; requirement_code: string; need: 'MANDATORY' | 'CONDITIONAL' }
export interface LinkRow { org_licence_id: number; doc_req_id: number | null }
export interface JurisdictionRow { code: string; name: string; kind: string; coverage: string; note: string | null }

export interface InstanceSummary {
  id: number;
  status: string;
  storedStatus: string;
  licenceNumber: string | null;
  issuedOn: string | null;
  expiresOn: string | null;
  expiry: { state: ExpiryState; daysLeft: number | null };
  applicationNo: string | null;
  submittedOn: string | null;
  applicationDeadline: string | null;
  docsDone: number;
  docsRequired: number;
  docsLinked: number;
  updatedAt: string;
}

export interface LicenceItem {
  code: string;
  name: string;
  kind: string;
  category: string;
  level: string;
  jurisdiction: string;
  stage: string;
  obligation: string;
  summary: string;
  authority: { code: string; name: string } | null;
  verification: RequirementRow['verification'];
  lastVerifiedOn: string | null;
  recordStatus: string;
  sourceUrl: string | null;
  applicationUrl: string | null;
  result: LicenceResult;
  reasons: LicenceReason[];
  missing: string[];
  noRule: boolean;
  /** Tracked here but not in scope for the business's current state (e.g. after a move). */
  outOfArea: boolean;
  docReqCount: number;
  instance: InstanceSummary | null;
}

export const PENDING = ['DOCUMENTS_COLLECTED', 'SUBMITTED', 'UNDER_REVIEW'];
export const NOT_YET = ['NOT_STARTED', 'REQUIRED', 'POTENTIALLY_APPLICABLE'];

export function toRules(rows: readonly RuleRow[]): LicenceRule[] {
  return rows.map((r) => ({
    ruleCode: r.rule_code, requirementCode: r.requirement_code, condition: r.condition, result: r.result,
    reasonText: r.reason_text, nextStep: r.next_step, active: r.active,
  }));
}

export function stateCodeFor(stateName: unknown, jurisdictions: readonly JurisdictionRow[]): string | null {
  if (typeof stateName !== 'string' || !stateName.trim()) return null;
  const n = stateName.trim().toLowerCase();
  return jurisdictions.find((j) => j.kind !== 'COUNTRY' && j.name.toLowerCase() === n)?.code ?? null;
}

export function evaluateFor(profile: Record<string, unknown> | null, reqs: readonly RequirementRow[], rules: readonly RuleRow[], jurisdictions: readonly JurisdictionRow[]): LicenceEvaluation[] {
  if (!profile) return [];
  return evaluateLicences(profile, reqs.map((r) => ({ code: r.code, jurisdiction: r.jurisdiction })), toRules(rules), stateCodeFor(profile.state, jurisdictions));
}

/**
 * Joins the engine's verdicts with the master data and this business's licence records.
 * Pure, so it is unit tested without a database.
 */
export function buildItems(args: {
  profile: Record<string, unknown> | null;
  requirements: readonly RequirementRow[];
  rules: readonly RuleRow[];
  jurisdictions: readonly JurisdictionRow[];
  instances: readonly InstanceRow[];
  docReqs: readonly DocReqRow[];
  links: readonly LinkRow[];
  today: string;
}): LicenceItem[] {
  const { requirements, instances, docReqs, links, today } = args;
  const evals = new Map(evaluateFor(args.profile, requirements, args.rules, args.jurisdictions).map((e, i) => [e.code, { ...e, rank: i }]));
  const inst = new Map(instances.map((i) => [i.requirement_code, i]));
  const reqDocs = new Map<string, DocReqRow[]>();
  for (const d of docReqs) reqDocs.set(d.requirement_code, [...(reqDocs.get(d.requirement_code) ?? []), d]);

  const items: (LicenceItem & { rank: number })[] = [];
  for (const r of requirements) {
    const e = evals.get(r.code);
    const i = inst.get(r.code) ?? null;
    if (!e && !i) continue; // another state's requirement that this business does not track
    const docs = reqDocs.get(r.code) ?? [];
    let instance: InstanceSummary | null = null;
    if (i) {
      const mine = links.filter((l) => l.org_licence_id === i.org_licence_id);
      const linkedReqs = new Set(mine.map((l) => l.doc_req_id).filter((x): x is number => x !== null));
      const mandatory = docs.filter((d) => d.need === 'MANDATORY');
      instance = {
        id: i.org_licence_id,
        status: effectiveStatus(i.status, i.expires_on, today),
        storedStatus: i.status,
        licenceNumber: i.licence_number,
        issuedOn: i.issued_on,
        expiresOn: i.expires_on,
        expiry: expiryState(i.expires_on, today, i.status),
        applicationNo: i.application_no,
        submittedOn: i.submitted_on,
        applicationDeadline: i.application_deadline,
        docsDone: mandatory.filter((d) => linkedReqs.has(d.doc_req_id)).length,
        docsRequired: mandatory.length,
        docsLinked: mine.length,
        updatedAt: i.updated_at,
      };
    }
    items.push({
      rank: e?.rank ?? Number.MAX_SAFE_INTEGER,
      code: r.code, name: r.name, kind: r.kind, category: r.category, level: r.level, jurisdiction: r.jurisdiction,
      stage: r.stage, obligation: r.obligation, summary: r.summary,
      authority: r.authority ? { code: r.authority.code, name: r.authority.name } : null,
      verification: r.verification, lastVerifiedOn: r.last_verified_on, recordStatus: r.status,
      sourceUrl: r.source_url, applicationUrl: r.application_url,
      result: e?.result ?? 'NOT_INDICATED',
      reasons: e?.reasons ?? [],
      missing: (e?.missingFields ?? []).map((f) => FIELD_LABELS[f] ?? f.replace(/_/g, ' ')),
      noRule: e?.noRule ?? false,
      outOfArea: !e,
      docReqCount: docs.length,
      instance,
    });
  }
  return items.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)).map(({ rank: _r, ...x }) => x);
}

export interface LicenceSummary {
  identified: number;
  likely: number;
  potential: number;
  needsVerification: number;
  notIndicated: number;
  tracked: number;
  active: number;
  applicationPending: number;
  expiringSoon: number;
  expired: number;
  missing: number;
}

export function summarise(items: readonly LicenceItem[]): LicenceSummary {
  const n = (f: (i: LicenceItem) => boolean) => items.filter(f).length;
  const expiring: ExpiryState[] = ['CRITICAL', 'DUE_SOON', 'UPCOMING'];
  return {
    identified: n((i) => i.result !== 'NOT_INDICATED'),
    likely: n((i) => i.result === 'LIKELY_REQUIRED'),
    potential: n((i) => i.result === 'POTENTIALLY_APPLICABLE'),
    needsVerification: n((i) => i.result === 'NEEDS_VERIFICATION'),
    notIndicated: n((i) => i.result === 'NOT_INDICATED' && !i.outOfArea),
    tracked: n((i) => !!i.instance),
    active: n((i) => ['ACTIVE', 'APPROVED', 'RENEWAL_DUE'].includes(i.instance?.status ?? '')),
    applicationPending: n((i) => PENDING.includes(i.instance?.status ?? '')),
    expiringSoon: n((i) => !!i.instance && expiring.includes(i.instance.expiry.state) && i.instance.status !== 'EXPIRED'),
    expired: n((i) => i.instance?.status === 'EXPIRED' || i.instance?.expiry.state === 'EXPIRED'),
    missing: n((i) => i.result === 'LIKELY_REQUIRED' && (!i.instance || NOT_YET.includes(i.instance.status))),
  };
}

/** Requirements that a profile change newly brings in (were not indicated, now likely or potential). */
export function newlyTriggered(before: readonly LicenceEvaluation[], after: readonly LicenceEvaluation[]): string[] {
  const was = new Map(before.map((e) => [e.code, e.result]));
  const strong = (r: LicenceResult | undefined) => r === 'LIKELY_REQUIRED' || r === 'POTENTIALLY_APPLICABLE';
  return after.filter((e) => strong(e.result) && !strong(was.get(e.code))).map((e) => e.code);
}

export const REQ_SELECT = 'requirement_id, code, version, name, kind, category, subcategory, level, jurisdiction, stage, obligation, sectors, summary, source_url, application_url, renewal_url, verification, last_verified_on, status, authority(code, name, level, website_url)';

/** Everything the evaluation needs, loaded with the user's own client (RLS applies). */
export async function loadReference(db: SupabaseClient) {
  const [reqs, rules, juris, docReqs] = await Promise.all([
    db.from('licence_requirement').select(REQ_SELECT).in('status', ['ACTIVE', 'UNDER_REVIEW']).order('code'),
    db.from('licence_rule').select('rule_code, requirement_code, condition, result, reason_text, next_step, active').eq('active', true),
    db.from('jurisdiction').select('code, name, kind, coverage, note').order('name'),
    db.from('licence_document_requirement').select('doc_req_id, requirement_code, need'),
  ]);
  for (const r of [reqs, rules, juris, docReqs]) if (r.error) throw r.error;
  return {
    requirements: reqs.data as unknown as RequirementRow[],
    rules: rules.data as RuleRow[],
    jurisdictions: juris.data as JurisdictionRow[],
    docReqs: docReqs.data as DocReqRow[],
  };
}
