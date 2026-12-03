import { Router, type Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Condition } from '../../engine/licensing.js';
import { todayIso } from '../../engine/renewals.js';
import {
  compareMatches, evaluateScheme, SCHEME_FIELD_LABELS, schemeProfile, type SchemeCriterion, type SchemeEvaluation,
} from '../../engine/schemes.js';
import { authOf, requireAal2, requireRole, type AuthUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { stateCodeFor } from '../licences/licences.service.js';
import {
  schemeCodeSchema, schemeListQuerySchema, schemeQuizSchema, schemeVerifySchema, trackSchema, updateTrackerSchema, type SchemeQuizInput,
} from './schemes.schemas.js';

type Row = Record<string, unknown>;
const WRITERS = ['OWNER', 'COMPLIANCE_MANAGER'] as const;

const SCHEME_LIST_SELECT = 'code, name, short_name, level, jurisdiction, authority, category, target_groups, sectors, business_stage, summary, max_benefit_text, open_status, period_text, valid_until, verification, sort, status';
const TRACKER_SELECT = 'org_scheme_id, scheme_code, status, docs_ready, application_no, applied_on, next_date, next_date_label, notes, updated_at';

/** business_profile column <-> quiz field. */
const QUIZ_FIELDS: Record<string, keyof SchemeQuizInput> = {
  founder_age: 'founderAge', founder_education: 'founderEducation', first_generation: 'firstGeneration', ex_serviceman: 'exServiceman',
  pwd_owner: 'pwdOwner', minority_owner: 'minorityOwner', area_type: 'areaType', project_cost_lakh: 'projectCostLakh',
  family_income_lakh: 'familyIncomeLakh', funding_purpose: 'fundingPurpose', traditional_artisan: 'traditionalArtisan',
  prior_govt_subsidy: 'priorGovtSubsidy', women_led: 'womenLed', social_category: 'socialCategory', setup_stage: 'setupStage',
};

interface Jurisdiction { code: string; name: string; kind: string; coverage: string; note: string | null }

async function audit(db: SupabaseClient, user: AuthUser, action: string, entityId: string | number, detail?: string) {
  const { error } = await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action, entity: 'org_scheme', entity_id: String(entityId), detail: detail ? detail.slice(0, 300) : null });
  if (error) console.warn('audit_log insert failed', error.message);
}

const idParam = (req: Request) => {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Not found');
  return n;
};

const toCriterion = (c: Row): SchemeCriterion => ({
  label: c.label as string, condition: c.condition as Condition, kind: c.kind as SchemeCriterion['kind'], failText: (c.fail_text as string | null) ?? null, sort: c.sort as number,
});

/** Loads everything the matcher needs for one organisation. */
async function loadContext(db: SupabaseClient, orgId: number) {
  const [profile, juris, criteria, tracker] = await Promise.all([
    db.from('business_profile').select('*').eq('org_id', orgId).maybeSingle(),
    db.from('jurisdiction').select('code, name, kind, coverage, note').order('name'),
    db.from('scheme_criterion').select('scheme_code, label, condition, kind, fail_text, sort'),
    db.from('org_scheme').select(TRACKER_SELECT).eq('org_id', orgId),
  ]);
  for (const r of [profile, juris, criteria, tracker]) if (r.error) throw r.error;
  const jurisdictions = juris.data as Jurisdiction[];
  const stateCode = stateCodeFor((profile.data as Row | null)?.state, jurisdictions);
  const byScheme = new Map<string, SchemeCriterion[]>();
  for (const c of criteria.data as Row[]) {
    const list = byScheme.get(c.scheme_code as string) ?? [];
    list.push(toCriterion(c));
    byScheme.set(c.scheme_code as string, list);
  }
  return {
    profileRow: (profile.data ?? null) as Row | null,
    profile: schemeProfile((profile.data ?? null) as Row | null, stateCode, todayIso()),
    stateCode,
    jurisdictions,
    criteria: byScheme,
    tracker: new Map((tracker.data as Row[]).map((t) => [t.scheme_code as string, t])),
  };
}

const fieldLabels = (fields: string[]) => fields.map((f) => ({ field: f, label: SCHEME_FIELD_LABELS[f] ?? f }));

function shapeEval(e: SchemeEvaluation) {
  return { result: e.result, plusPoints: e.plusPoints, missing: fieldLabels(e.missingFields) };
}

export function schemeRoutes() {
  const router = Router();

  // Filter choices: every state/UT with what BizGuard holds for it.
  router.get('/options', async (req, res) => {
    const { db } = authOf(req);
    const [juris, coverage, schemes] = await Promise.all([
      db.from('jurisdiction').select('code, name, kind').neq('kind', 'COUNTRY').order('name'),
      db.from('scheme_coverage').select('jurisdiction, coverage, help_text, help_url'),
      db.from('scheme').select('jurisdiction, category, target_groups').in('status', ['ACTIVE', 'CLOSED']),
    ]);
    for (const r of [juris, coverage, schemes]) if (r.error) throw r.error;
    const cov = new Map((coverage.data as Row[]).map((c) => [c.jurisdiction as string, c]));
    const counts = new Map<string, number>();
    for (const s of schemes.data as Row[]) counts.set(s.jurisdiction as string, (counts.get(s.jurisdiction as string) ?? 0) + 1);
    res.json({
      states: (juris.data as Row[]).map((j) => {
        const c = cov.get(j.code as string);
        return { code: j.code, name: j.name, kind: j.kind, schemes: counts.get(j.code as string) ?? 0, coverage: c?.coverage ?? 'CENTRAL_ONLY', helpText: c?.help_text ?? null, helpUrl: c?.help_url ?? null };
      }),
      centralCount: counts.get('IN') ?? 0,
      categories: [...new Set((schemes.data as Row[]).map((s) => s.category as string))].sort(),
      groups: [...new Set((schemes.data as Row[]).flatMap((s) => s.target_groups as string[]))].sort(),
    });
  });

  router.get('/quiz', async (req, res) => {
    const { user, db } = authOf(req);
    const { data, error } = await db.from('business_profile').select('*').eq('org_id', user.orgId).maybeSingle();
    if (error) throw error;
    const row = (data ?? {}) as Row;
    res.json({
      answers: Object.fromEntries(Object.entries(QUIZ_FIELDS).map(([col, api]) => [api, row[col] ?? (api === 'fundingPurpose' ? [] : null)])),
      state: row.state ?? null,
      completedAt: row.scheme_quiz_at ?? null,
    });
  });

  router.put('/quiz', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = schemeQuizSchema.parse(req.body);
    const patch: Row = Object.fromEntries(Object.entries(QUIZ_FIELDS).map(([col, api]) => [col, api === 'fundingPurpose' ? [...new Set(v.fundingPurpose)] : v[api]]));
    patch.scheme_quiz_at = new Date().toISOString();
    patch.updated_at = new Date().toISOString();
    const { data, error } = await db.from('business_profile').update(patch).eq('org_id', user.orgId).select('org_id');
    if (error) throw error;
    if (!data?.length) throw new HttpError(409, 'Finish your business profile first');
    await audit(db, user, 'SCHEME_QUIZ_SAVED', user.orgId);
    res.json({ saved: true });
  });

  /**
   * Scheme finder and catalog. With no state filter: central schemes plus the business's own state,
   * matched against its profile. With ?state=XX: that state's schemes (any of the 36), still showing
   * how the business compares; schemes of another state show as "Other state".
   */
  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const q = schemeListQuerySchema.parse(req.query);
    const ctx = await loadContext(db, user.orgId);
    let query = db.from('scheme').select(SCHEME_LIST_SELECT).in('status', ['ACTIVE', 'CLOSED']);
    if (q.state) query = query.eq('jurisdiction', q.state);
    else query = ctx.stateCode ? query.in('jurisdiction', ['IN', ctx.stateCode]) : query.eq('jurisdiction', 'IN');
    if (q.category) query = query.eq('category', q.category);
    if (q.group) query = query.contains('target_groups', [q.group]);
    const { data, error } = await query;
    if (error) throw error;
    const needle = q.q?.toLowerCase();
    const items = (data as Row[])
      .filter((s) => !needle || `${s.name} ${s.short_name ?? ''} ${s.summary} ${s.authority}`.toLowerCase().includes(needle))
      .map((s) => {
        const e = evaluateScheme({ jurisdiction: s.jurisdiction as string }, ctx.criteria.get(s.code as string) ?? [], ctx.profile);
        const t = ctx.tracker.get(s.code as string);
        return {
          code: s.code, name: s.name, shortName: s.short_name, level: s.level as string, jurisdiction: s.jurisdiction, authority: s.authority,
          category: s.category, targetGroups: s.target_groups, summary: s.summary, maxBenefit: s.max_benefit_text,
          openStatus: s.open_status, period: s.period_text, verification: s.verification, closed: s.status === 'CLOSED',
          sort: s.sort as number, ...shapeEval(e), tracked: t ? { id: t.org_scheme_id, status: t.status } : null,
        };
      })
      .sort((a, b) => compareMatches(a, b));
    const counts = { MAY_BE_ELIGIBLE: 0, NEEDS_INFO: 0, NOT_ELIGIBLE: 0, OTHER_STATE: 0 } as Record<string, number>;
    for (const i of items) counts[i.result] = (counts[i.result] ?? 0) + 1;
    const topMissing = new Map<string, { field: string; label: string; count: number }>();
    for (const i of items) for (const m of i.missing) {
      const cur = topMissing.get(m.field) ?? { ...m, count: 0 };
      cur.count++;
      topMissing.set(m.field, cur);
    }
    res.json({
      state: ctx.stateCode, stateName: ctx.jurisdictions.find((j) => j.code === ctx.stateCode)?.name ?? null,
      quizDone: Boolean(ctx.profileRow?.scheme_quiz_at), counts, items,
      askNext: [...topMissing.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    });
  });

  router.get('/tracker', async (req, res) => {
    const { user, db } = authOf(req);
    const [tracker, schemes, docs] = await Promise.all([
      db.from('org_scheme').select(TRACKER_SELECT).eq('org_id', user.orgId).order('updated_at', { ascending: false }),
      db.from('scheme').select('code, name, short_name, level, jurisdiction, application_url, open_status').in('status', ['ACTIVE', 'CLOSED']),
      db.from('scheme_document').select('scheme_code, scheme_doc_id'),
    ]);
    for (const r of [tracker, schemes, docs]) if (r.error) throw r.error;
    const byCode = new Map((schemes.data as Row[]).map((s) => [s.code as string, s]));
    const docCount = new Map<string, number>();
    for (const d of docs.data as Row[]) docCount.set(d.scheme_code as string, (docCount.get(d.scheme_code as string) ?? 0) + 1);
    res.json({
      items: (tracker.data as Row[]).map((t) => {
        const s = byCode.get(t.scheme_code as string);
        return {
          id: t.org_scheme_id, schemeCode: t.scheme_code, name: s?.name ?? t.scheme_code, shortName: s?.short_name ?? null, level: s?.level ?? null,
          jurisdiction: s?.jurisdiction ?? null, applicationUrl: s?.application_url ?? null, openStatus: s?.open_status ?? 'UNKNOWN',
          status: t.status, docsReady: (t.docs_ready as number[]).length, docsTotal: docCount.get(t.scheme_code as string) ?? 0,
          applicationNo: t.application_no, appliedOn: t.applied_on, nextDate: t.next_date, nextDateLabel: t.next_date_label, notes: t.notes, updatedAt: t.updated_at,
        };
      }),
    });
  });

  router.post('/tracker', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = trackSchema.parse(req.body);
    const { data: s, error: sErr } = await db.from('scheme').select('code, name').eq('code', v.schemeCode).in('status', ['ACTIVE', 'CLOSED']).maybeSingle();
    if (sErr) throw sErr;
    if (!s) throw new HttpError(404, 'Not found');
    const { data, error } = await db.from('org_scheme')
      .upsert({ org_id: user.orgId, scheme_code: v.schemeCode, created_by: user.userId }, { onConflict: 'org_id,scheme_code', ignoreDuplicates: true })
      .select('org_scheme_id');
    if (error) throw error;
    let id = data?.[0]?.org_scheme_id as number | undefined;
    if (!id) {
      const { data: existing, error: exErr } = await db.from('org_scheme').select('org_scheme_id').eq('org_id', user.orgId).eq('scheme_code', v.schemeCode).single();
      if (exErr) throw exErr;
      id = existing.org_scheme_id as number;
    } else {
      await audit(db, user, 'SCHEME_TRACKED', id, s.name as string);
    }
    res.status(201).json({ id });
  });

  router.put('/tracker/:id', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const v = updateTrackerSchema.parse(req.body);
    const { data: cur, error: curErr } = await db.from('org_scheme').select('org_scheme_id, scheme_code, status').eq('org_scheme_id', id).eq('org_id', user.orgId).maybeSingle();
    if (curErr) throw curErr;
    if (!cur) throw new HttpError(404, 'Not found');
    if (v.docsReady) {
      const { data: docs, error: dErr } = await db.from('scheme_document').select('scheme_doc_id').eq('scheme_code', cur.scheme_code as string);
      if (dErr) throw dErr;
      const valid = new Set((docs ?? []).map((d) => d.scheme_doc_id as number));
      if (v.docsReady.some((d) => !valid.has(d))) throw new HttpError(400, 'Choose documents from this scheme\'s list');
    }
    const patch: Row = { updated_at: new Date().toISOString() };
    if (v.status !== undefined) patch.status = v.status;
    if (v.docsReady !== undefined) patch.docs_ready = [...new Set(v.docsReady)];
    if (v.applicationNo !== undefined) patch.application_no = v.applicationNo;
    if (v.appliedOn !== undefined) patch.applied_on = v.appliedOn;
    if (v.nextDate !== undefined) patch.next_date = v.nextDate;
    if (v.nextDateLabel !== undefined) patch.next_date_label = v.nextDateLabel;
    if (v.notes !== undefined) patch.notes = v.notes;
    const { error } = await db.from('org_scheme').update(patch).eq('org_scheme_id', id).eq('org_id', user.orgId);
    if (error) throw error;
    if (v.status && v.status !== cur.status) await audit(db, user, 'SCHEME_STATUS', id, `${cur.status} -> ${v.status}`);
    res.json({ saved: true });
  });

  router.delete('/tracker/:id', requireRole(...WRITERS), requireAal2(), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const { data, error } = await db.from('org_scheme').delete().eq('org_scheme_id', id).eq('org_id', user.orgId).select('scheme_code');
    if (error) throw error;
    if (!data?.length) throw new HttpError(404, 'Not found');
    await audit(db, user, 'SCHEME_UNTRACKED', id, data[0]?.scheme_code as string);
    res.json({ deleted: true });
  });

  router.get('/:code', async (req, res) => {
    const { user, db } = authOf(req);
    const code = schemeCodeSchema.safeParse(req.params.code);
    if (!code.success) throw new HttpError(404, 'Not found');
    const [scheme, docs, ctx] = await Promise.all([
      db.from('scheme').select('*').eq('code', code.data).in('status', ['ACTIVE', 'CLOSED']).maybeSingle(),
      db.from('scheme_document').select('scheme_doc_id, name, need, note, sort').eq('scheme_code', code.data).order('sort'),
      loadContext(db, user.orgId),
    ]);
    if (scheme.error) throw scheme.error;
    if (docs.error) throw docs.error;
    const s = scheme.data as Row | null;
    if (!s) throw new HttpError(404, 'Not found');
    const e = evaluateScheme({ jurisdiction: s.jurisdiction as string }, ctx.criteria.get(code.data) ?? [], ctx.profile);
    const t = ctx.tracker.get(code.data);
    res.json({
      scheme: {
        code: s.code, name: s.name, shortName: s.short_name, level: s.level, jurisdiction: s.jurisdiction,
        jurisdictionName: ctx.jurisdictions.find((j) => j.code === s.jurisdiction)?.name ?? s.jurisdiction,
        authority: s.authority, category: s.category, targetGroups: s.target_groups, businessStage: s.business_stage,
        summary: s.summary, benefits: s.benefits, maxBenefit: s.max_benefit_text, eligibility: s.eligibility_text, howToApply: s.how_to_apply,
        applicationUrl: s.application_url, sourceUrl: s.source_url, guidelineUrl: s.guideline_url, openStatus: s.open_status, period: s.period_text,
        validUntil: s.valid_until, linkCheckedOn: s.link_checked_on, verification: s.verification, verificationNote: s.verification_note, closed: s.status === 'CLOSED',
      },
      match: { ...shapeEval(e), criteria: e.criteria.map((c) => ({ label: c.label, kind: c.kind, met: c.met, failText: c.failText, missing: fieldLabels(c.missing) })) },
      documents: (docs.data as Row[]).map((d) => ({ id: d.scheme_doc_id, name: d.name, need: d.need, note: d.note })),
      tracker: t ? {
        id: t.org_scheme_id, status: t.status, docsReady: t.docs_ready, applicationNo: t.application_no, appliedOn: t.applied_on,
        nextDate: t.next_date, nextDateLabel: t.next_date_label, notes: t.notes, updatedAt: t.updated_at,
      } : null,
    });
  });

  return router;
}

/** Platform admins mark a scheme as checked against its official source. */
export function schemeAdminRoutes() {
  const router = Router();
  // Same as the licence admin: role checked here, MFA enforced by the scheme tables' RLS policies.
  router.use(requireRole('ADMIN'));

  router.put('/:code/verify', async (req, res) => {
    const { user, db } = authOf(req);
    const code = schemeCodeSchema.safeParse(req.params.code);
    if (!code.success) throw new HttpError(404, 'Not found');
    const v = schemeVerifySchema.parse(req.body);
    const patch: Row = { verification: v.verification, verification_note: v.note, link_checked_on: todayIso() };
    if (v.openStatus) patch.open_status = v.openStatus;
    const { data, error } = await db.from('scheme').update(patch).eq('code', code.data).in('status', ['ACTIVE', 'CLOSED']).select('scheme_id');
    if (error) throw error;
    if (!data?.length) throw new HttpError(404, 'Not found');
    await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action: 'SCHEME_VERIFIED', entity: 'scheme', entity_id: code.data, detail: `${v.verification}${v.note ? `: ${v.note.slice(0, 200)}` : ''}` });
    res.json({ saved: true });
  });

  return router;
}
