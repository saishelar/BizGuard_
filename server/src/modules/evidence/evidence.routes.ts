import { randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { computeReadiness, effectiveStatus, findGaps, type EvidenceStatus } from '../../engine/readiness.js';
import { todayIso } from '../../engine/renewals.js';
import { authOf, requireRole, type AuthUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { buildResults, type FrameworkRow, type RuleRow } from '../applicability/applicability.routes.js';
import { ALLOWED_TYPES, uploadUrlSchema } from '../licences/licences.schemas.js';

const WRITERS = ['OWNER', 'COMPLIANCE_MANAGER', 'EMPLOYEE'] as const;
const MANAGERS = ['OWNER', 'COMPLIANCE_MANAGER'];

export const attachEvidenceSchema = z.object({
  path: z.string().max(400).regex(/^\d+\/[A-Za-z0-9._-]+$/, 'Invalid file path'),
  title: z.string().trim().min(1).max(200),
  contentType: z.enum(ALLOWED_TYPES),
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
  expiryDate: z.iso.date().nullable().default(null),
  reviewDate: z.iso.date().nullable().default(null),
}).strict();

/** Users set Missing, Partial or Submitted. Verified means a manager reviewed the proof. Expired comes from dates. */
export const evidenceStatusSchema = z.object({ status: z.enum(['MISSING', 'PARTIAL', 'SUBMITTED', 'VERIFIED']) }).strict();

async function audit(db: SupabaseClient, user: AuthUser, action: string, id: number, detail?: string) {
  const { error } = await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action, entity: 'requirement', entity_id: String(id), detail: detail?.slice(0, 300) ?? null });
  if (error) console.warn('audit_log insert failed', error.message);
}

const reqParam = (req: Request) => {
  const n = Number(req.params.requirementId);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Not found');
  return n;
};

/** Requirement ids that belong to a framework currently flagged for this business. */
async function applicableRequirementIds(db: SupabaseClient, orgId: number) {
  const [profile, frameworks, rules] = await Promise.all([
    db.from('business_profile').select('*').eq('org_id', orgId).maybeSingle(),
    db.from('framework').select('framework_id, code, name, category, type, description, placeholder, requirement(count)').order('framework_id'),
    db.from('applicability_rule').select('rule_code, framework_id, field, operator, value, result, reason_text, source_url, active').eq('active', true),
  ]);
  for (const r of [profile, frameworks, rules]) if (r.error) throw r.error;
  const results = profile.data ? buildResults(frameworks.data as FrameworkRow[], rules.data as RuleRow[], profile.data, new Set()) : [];
  const flagged = results.filter((r) => r.label !== 'NOT_APPLICABLE');
  const byCode = new Map((frameworks.data as FrameworkRow[]).map((f) => [f.code, f.framework_id]));
  return { flagged, frameworkIds: flagged.map((f) => byCode.get(f.code)!).filter(Boolean), profileComplete: Boolean(profile.data?.completed_at) };
}

/** Evidence for the frameworks that may apply: what proof exists, its status, and the readiness score. */
export function evidenceRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const { flagged, frameworkIds, profileComplete } = await applicableRequirementIds(db, user.orgId);
    if (!frameworkIds.length) return res.json({ profileComplete, frameworks: [], overall: { score: null, achieved: 0, totalWeight: 0 }, gaps: [] });

    const [reqs, ev] = await Promise.all([
      db.from('requirement').select('requirement_id, framework_id, code, title, summary, weight, status, source_url').in('framework_id', frameworkIds).neq('status', 'RETIRED').order('code'),
      db.from('evidence').select('requirement_id, status, document_id, updated_at, document(document_id, title, expiry_date, review_date, uploaded_at, content_type, size_bytes)').eq('org_id', user.orgId),
    ]);
    if (reqs.error) throw reqs.error;
    if (ev.error) throw ev.error;
    const today = todayIso();
    const evBy = new Map((ev.data ?? []).map((e) => [e.requirement_id as number, e]));
    const scored = (reqs.data ?? []).map((r) => {
      const e = evBy.get(r.requirement_id as number);
      const doc = (e?.document ?? null) as unknown as { document_id: number; title: string; expiry_date: string | null; review_date: string | null; uploaded_at: string; content_type: string | null; size_bytes: number | null } | null;
      const stored = (e?.status ?? 'MISSING') as EvidenceStatus;
      return {
        requirementId: r.requirement_id as number, frameworkId: r.framework_id as number, code: r.code as string, title: r.title as string,
        summary: r.summary as string | null, weight: r.weight as number, draft: r.status === 'DRAFT_UNVERIFIED', sourceUrl: r.source_url as string | null,
        storedStatus: stored, status: effectiveStatus(stored, doc?.expiry_date, today), document: doc, updatedAt: (e?.updated_at as string | undefined) ?? null,
      };
    });
    const idToCode = new Map<number, string>();
    const fwRows = await db.from('framework').select('framework_id, code').in('framework_id', frameworkIds);
    for (const f of fwRows.data ?? []) idToCode.set(f.framework_id as number, f.code as string);
    const frameworks = flagged.map((f) => {
      const items = scored.filter((s) => idToCode.get(s.frameworkId) === f.code);
      return { code: f.code, name: f.name, label: f.label, readiness: computeReadiness(items), items };
    }).filter((f) => f.items.length);
    res.json({
      profileComplete, frameworks, overall: computeReadiness(scored),
      gaps: findGaps(scored).slice(0, 8).map((g) => ({ requirementId: g.requirementId, title: g.title, weight: g.weight, status: g.status, shortfall: g.shortfall })),
    });
  });

  router.post('/upload-url', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = uploadUrlSchema.parse(req.body);
    const safe = v.fileName.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(-80) || 'document';
    const { data, error } = await db.storage.from('evidence').createSignedUploadUrl(`${user.orgId}/${randomUUID()}-${safe}`);
    if (error || !data) throw new HttpError(403, 'You cannot upload files here.');
    res.json({ path: data.path, token: data.token });
  });

  // Attach an uploaded file as the proof for one requirement (replaces the previous file link).
  router.post('/:requirementId/document', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const requirementId = reqParam(req);
    const v = attachEvidenceSchema.parse(req.body);
    if (!v.path.startsWith(`${user.orgId}/`)) throw new HttpError(400, 'Invalid file path');
    const { frameworkIds } = await applicableRequirementIds(db, user.orgId);
    const { data: r } = await db.from('requirement').select('requirement_id, framework_id').eq('requirement_id', requirementId).maybeSingle();
    if (!r || !frameworkIds.includes(r.framework_id as number)) throw new HttpError(404, 'Not found');
    const probe = await db.storage.from('evidence').createSignedUrl(v.path, 10);
    if (probe.error) throw new HttpError(400, 'The upload did not finish. Try again.');
    const { data: doc, error: docErr } = await db.from('document').insert({
      org_id: user.orgId, uploaded_by: user.userId, title: v.title, doc_type: 'EVIDENCE', file_path: v.path,
      content_type: v.contentType, size_bytes: v.sizeBytes, expiry_date: v.expiryDate, review_date: v.reviewDate,
    }).select('document_id').single();
    if (docErr) throw docErr;
    const { data: existing } = await db.from('evidence').select('status').eq('org_id', user.orgId).eq('requirement_id', requirementId).maybeSingle();
    const status = !existing || existing.status === 'MISSING' || existing.status === 'EXPIRED' ? 'SUBMITTED' : existing.status;
    const { error } = await db.from('evidence').upsert({ org_id: user.orgId, requirement_id: requirementId, document_id: doc.document_id, status, updated_at: new Date().toISOString() }, { onConflict: 'org_id,requirement_id' });
    if (error) throw error;
    await audit(db, user, 'EVIDENCE_UPLOADED', requirementId, v.title);
    res.status(201).json({ documentId: doc.document_id, status });
  });

  router.put('/:requirementId', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const requirementId = reqParam(req);
    const { status } = evidenceStatusSchema.parse(req.body);
    if (status === 'VERIFIED' && !MANAGERS.includes(user.role)) throw new HttpError(403, 'Only an owner or compliance manager can mark proof as verified');
    const { frameworkIds } = await applicableRequirementIds(db, user.orgId);
    const { data: r } = await db.from('requirement').select('framework_id').eq('requirement_id', requirementId).maybeSingle();
    if (!r || !frameworkIds.includes(r.framework_id as number)) throw new HttpError(404, 'Not found');
    const { error } = await db.from('evidence').upsert({
      org_id: user.orgId, requirement_id: requirementId, status, updated_at: new Date().toISOString(),
      verified_by: status === 'VERIFIED' ? user.userId : null,
    }, { onConflict: 'org_id,requirement_id' });
    if (error) throw error;
    await audit(db, user, 'EVIDENCE_STATUS', requirementId, `Status: ${status}`);
    res.json({ status });
  });

  return router;
}
