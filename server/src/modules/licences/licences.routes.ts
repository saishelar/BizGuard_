import { randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, calendarEvents, daysBetween, REMINDER_DAYS, todayIso } from '../../engine/renewals.js';
import { authOf, requireAal2, requireRole, type AuthUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import {
  archiveSchema, attachDocumentSchema, calendarQuerySchema, licencePreviewSchema, licenceProfileSchema, requirementSchema, ruleActiveSchema, ruleSchema,
  trackSchema, updateLicenceSchema, uploadUrlSchema, verifySchema, type LicenceProfileInput,
} from './licences.schemas.js';
import {
  buildItems, evaluateFor, loadReference, newlyTriggered, REQ_SELECT, stateCodeFor, summarise,
  type InstanceRow, type LinkRow,
} from './licences.service.js';

type Row = Record<string, unknown>;
const WRITERS = ['OWNER', 'COMPLIANCE_MANAGER'] as const;
const INSTANCE_SELECT = 'org_licence_id, requirement_code, status, licence_number, issued_on, expires_on, application_no, submitted_on, application_deadline, updated_at';

/** business_profile column <-> API field, for the "Set up my business" answers. */
const PROFILE_FIELDS: Record<string, keyof LicenceProfileInput> = {
  setup_stage: 'setupStage', legal_structure: 'legalStructure', state: 'state', district: 'district', city: 'city', pin_code: 'pinCode',
  premises_type: 'premisesType', sector: 'sector', business_type: 'businessType', activities: 'activities', products: 'products',
  employees: 'employees', annual_turnover_lakh: 'annualTurnoverLakh', imports: 'imports', exports: 'exports', ecommerce_sales: 'ecommerceSales',
  alcohol: 'alcohol', hazardous_materials: 'hazardousMaterials', fleet: 'fleet', high_power_load: 'highPowerLoad',
  pollution_impact: 'pollutionImpact', foreign_investment: 'foreignInvestment', gst_registered: 'gstRegistered',
};

async function audit(db: SupabaseClient, user: AuthUser, action: string, entity: string, entityId: string | number, detail?: string) {
  const { error } = await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action, entity, entity_id: String(entityId), detail: detail ? detail.slice(0, 300) : null });
  if (error) console.warn('audit_log insert failed', error.message);
}

const idParam = (req: Request, name = 'id') => {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Not found');
  return n;
};

async function loadOrgState(db: SupabaseClient, orgId: number) {
  const [profile, instances, links] = await Promise.all([
    db.from('business_profile').select('*').eq('org_id', orgId).maybeSingle(),
    db.from('org_licence').select(INSTANCE_SELECT).eq('org_id', orgId).is('archived_at', null),
    db.from('licence_document').select('org_licence_id, doc_req_id').eq('org_id', orgId),
  ]);
  for (const r of [profile, instances, links]) if (r.error) throw r.error;
  return { profile: (profile.data ?? null) as Row | null, instances: instances.data as InstanceRow[], links: links.data as LinkRow[] };
}

export function licenceRoutes() {
  const router = Router();

  // Choices for the setup questions and filters (sectors, activities, states and their coverage).
  router.get('/options', async (req, res) => {
    const { db } = authOf(req);
    const [sectors, activities, juris, authorities] = await Promise.all([
      db.from('sector').select('code, name').order('sort'),
      db.from('business_activity').select('code, sector_code, name, hint').order('sort'),
      db.from('jurisdiction').select('code, name, kind, coverage, note').order('name'),
      db.from('authority').select('code, name, level, jurisdiction, kind, website_url').order('name'),
    ]);
    for (const r of [sectors, activities, juris, authorities]) if (r.error) throw r.error;
    res.json({ sectors: sectors.data, activities: activities.data, jurisdictions: juris.data, authorities: authorities.data });
  });

  router.get('/profile', async (req, res) => {
    const { user, db } = authOf(req);
    const { data, error } = await db.from('business_profile').select('*').eq('org_id', user.orgId).maybeSingle();
    if (error) throw error;
    const row = (data ?? {}) as Row;
    res.json({
      answers: Object.fromEntries(Object.entries(PROFILE_FIELDS).map(([col, api]) => [api, row[col] ?? null])),
      businessName: row.business_name ?? null,
      completedAt: row.licence_profile_at ?? null,
    });
  });

  /**
   * Saves the setup answers and re-runs the rules. Returns what the change newly brought in
   * (business expansion) and, after a move to another state, archives the old state's licence
   * records instead of deleting them, so history is kept.
   */
  router.put('/profile', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = licenceProfileSchema.parse(req.body);
    const ref = await loadReference(db);
    const known = new Set((await db.from('business_activity').select('code')).data?.map((a) => a.code as string) ?? []);
    const unknownActivity = v.activities.find((a) => !known.has(a));
    if (unknownActivity) throw new HttpError(400, 'Choose activities from the list', { fields: [{ field: 'activities', message: 'Unknown activity' }] });
    const newState = stateCodeFor(v.state, ref.jurisdictions);
    if (!newState) throw new HttpError(400, 'Choose your state from the list', { fields: [{ field: 'state', message: 'Choose your state from the list' }] });

    const { data: before, error: beforeErr } = await db.from('business_profile').select('*').eq('org_id', user.orgId).maybeSingle();
    if (beforeErr) throw beforeErr;
    const row: Row = Object.fromEntries(Object.entries(PROFILE_FIELDS).map(([col, api]) => [col, api === 'activities' ? [...new Set(v.activities)] : v[api]]));
    row.org_id = user.orgId;
    row.updated_at = new Date().toISOString();
    row.licence_profile_at = new Date().toISOString();

    const { data: after, error } = await db.from('business_profile').upsert(row, { onConflict: 'org_id' }).select('*').single();
    if (error) throw error;

    const prevState = before ? stateCodeFor((before as Row).state, ref.jurisdictions) : null;
    let archived = 0;
    if (prevState && prevState !== newState) {
      const oldCodes = ref.requirements.filter((r) => r.jurisdiction === prevState).map((r) => r.code);
      if (oldCodes.length) {
        const { data: moved, error: moveErr } = await db.from('org_licence')
          .update({ archived_at: new Date().toISOString(), archived_reason: `Business moved from ${(before as Row).state} to ${v.state}`, updated_at: new Date().toISOString() })
          .eq('org_id', user.orgId).is('archived_at', null).in('requirement_code', oldCodes).select('org_licence_id');
        if (moveErr) throw moveErr;
        archived = moved?.length ?? 0;
      }
    }
    const added = before?.licence_profile_at
      ? newlyTriggered(evaluateFor(before as Row, ref.requirements, ref.rules, ref.jurisdictions), evaluateFor(after as Row, ref.requirements, ref.rules, ref.jurisdictions))
      : [];
    await audit(db, user, 'LICENCE_PROFILE_SAVED', 'business_profile', user.orgId);
    const names = new Map(ref.requirements.map((r) => [r.code, r.name]));
    res.json({ saved: true, archived, movedFrom: prevState !== newState ? (before as Row | null)?.state ?? null : null, newlyTriggered: added.map((code) => ({ code, name: names.get(code) ?? code })) });
  });

  /**
   * Live preview for the setup wizard: runs the same rules on unsaved, possibly partial answers.
   * Nothing is stored. A question not answered yet is unknown, so its rules show Needs verification.
   */
  router.post('/preview', requireRole(...WRITERS), async (req, res) => {
    const v = licencePreviewSchema.parse(req.body);
    const ref = await loadReference(authOf(req).db);
    const row: Row = Object.fromEntries(Object.entries(PROFILE_FIELDS).map(([col, api]) => [col, v[api] ?? null]));
    if (Array.isArray(row.activities)) row.activities = [...new Set(row.activities as string[])];
    const evals = evaluateFor(row, ref.requirements, ref.rules, ref.jurisdictions);
    const names = new Map(ref.requirements.map((r) => [r.code, r]));
    const counts = { LIKELY_REQUIRED: 0, POTENTIALLY_APPLICABLE: 0, NEEDS_VERIFICATION: 0 } as Record<string, number>;
    const found = evals.filter((e) => e.result !== 'NOT_INDICATED').map((e) => {
      counts[e.result] = (counts[e.result] ?? 0) + 1;
      const r = names.get(e.code);
      return { code: e.code, name: r?.name ?? e.code, level: r?.level ?? 'CENTRAL', result: e.result };
    });
    res.json({ counts, total: found.length, checked: evals.length, items: found, stateCovered: Boolean(stateCodeFor(row.state, ref.jurisdictions)) });
  });

  // Everything the dashboard, "What do I need" and register pages show, computed per request.
  router.get('/overview', async (req, res) => {
    const { user, db } = authOf(req);
    const [ref, org] = await Promise.all([loadReference(db), loadOrgState(db, user.orgId)]);
    const today = todayIso();
    const items = buildItems({ ...ref, ...org, today });
    const stateCode = stateCodeFor(org.profile?.state, ref.jurisdictions);
    const juris = ref.jurisdictions.find((j) => j.code === stateCode) ?? null;
    res.json({
      profileComplete: !!org.profile?.licence_profile_at,
      business: org.profile ? { name: org.profile.business_name ?? null, state: org.profile.state ?? null, city: org.profile.city ?? null, sector: org.profile.sector ?? null, businessType: org.profile.business_type ?? null } : null,
      coverage: {
        state: juris ? { code: juris.code, name: juris.name, coverage: juris.coverage, note: juris.note } : null,
        central: ref.jurisdictions.find((j) => j.code === 'IN')?.coverage ?? 'PARTIAL',
        coveredStates: ref.jurisdictions.filter((j) => j.kind !== 'COUNTRY' && j.coverage !== 'NOT_COVERED').map((j) => j.name),
        totalStates: ref.jurisdictions.filter((j) => j.kind !== 'COUNTRY').length,
        records: ref.requirements.length,
        verified: ref.requirements.filter((r) => r.verification === 'VERIFIED').length,
      },
      evaluatedAt: new Date().toISOString(),
      today,
      reminderDays: REMINDER_DAYS,
      summary: summarise(items),
      items,
    });
  });

  // One requirement in full: current version and its history, why it applies, this business's record.
  router.get('/requirements/:code', async (req, res) => {
    const { user, db } = authOf(req);
    const code = String(req.params.code);
    if (!/^[A-Z0-9_]{2,60}$/.test(code)) throw new HttpError(404, 'Not found');
    const [versions, docReqs, ref, org] = await Promise.all([
      db.from('licence_requirement').select('*, authority(code, name, level, kind, website_url, note)').eq('code', code).order('version', { ascending: false }),
      db.from('licence_document_requirement').select('*').eq('requirement_code', code).order('sort'),
      loadReference(db),
      loadOrgState(db, user.orgId),
    ]);
    for (const r of [versions, docReqs]) if (r.error) throw r.error;
    const all = (versions.data ?? []) as Row[];
    const current = all.find((v) => v.status === 'ACTIVE' || v.status === 'UNDER_REVIEW') ?? all[0];
    if (!current) throw new HttpError(404, 'Not found');

    const today = todayIso();
    const item = buildItems({ ...ref, ...org, requirements: ref.requirements.filter((r) => r.code === code), today })[0] ?? null;
    const live = org.instances.find((i) => i.requirement_code === code) ?? null;

    const [history, documents, tasks] = await Promise.all([
      db.from('org_licence').select('org_licence_id, status, jurisdiction, licence_number, issued_on, expires_on, archived_at, archived_reason').eq('org_id', user.orgId).eq('requirement_code', code).not('archived_at', 'is', null).order('archived_at', { ascending: false }),
      live
        ? db.from('licence_document').select('licence_document_id, doc_req_id, role, verification, created_at, document(document_id, title, content_type, size_bytes, uploaded_at, expiry_date)').eq('org_licence_id', live.org_licence_id).order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      live
        ? db.from('task').select('task_id, title, due_date, status, priority').eq('org_licence_id', live.org_licence_id).order('due_date')
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const r of [history, documents, tasks]) if (r.error) throw r.error;
    const { data: instanceFull } = live
      ? await db.from('org_licence').select('*').eq('org_licence_id', live.org_licence_id).maybeSingle()
      : { data: null };

    res.json({
      requirement: current,
      versions: all.map((v) => ({ id: v.requirement_id, version: v.version, status: v.status, effectiveFrom: v.effective_from, effectiveUntil: v.effective_until, changeReason: v.change_reason, lastVerifiedOn: v.last_verified_on, verification: v.verification })),
      docReqs: docReqs.data,
      evaluation: item ? { result: item.result, reasons: item.reasons, missing: item.missing, noRule: item.noRule, outOfArea: item.outOfArea } : null,
      instance: item?.instance ?? null,
      record: instanceFull,
      documents: documents.data,
      tasks: tasks.data,
      history: history.data,
      today,
    });
  });

  // Start tracking a requirement (creates this business's record for it).
  router.post('/track', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = trackSchema.parse(req.body);
    const ref = await loadReference(db);
    if (!ref.requirements.some((r) => r.code === v.requirementCode)) throw new HttpError(404, 'Not found');
    const { data: prof } = await db.from('business_profile').select('state').eq('org_id', user.orgId).maybeSingle();
    const { data, error } = await db.from('org_licence').insert({
      org_id: user.orgId, requirement_code: v.requirementCode, status: v.status, created_by: user.userId,
      jurisdiction: stateCodeFor(prof?.state, ref.jurisdictions),
    }).select('org_licence_id').single();
    if (error) {
      if (error.code === '23505') throw new HttpError(409, 'This is already in your licence register.');
      throw error;
    }
    await audit(db, user, 'LICENCE_TRACKED', 'org_licence', data.org_licence_id);
    res.status(201).json({ id: data.org_licence_id });
  });

  router.put('/:id', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const v = updateLicenceSchema.parse(req.body);
    const map: Record<string, string> = {
      status: 'status', licenceNumber: 'licence_number', issuedOn: 'issued_on', effectiveOn: 'effective_on', expiresOn: 'expires_on',
      applicationNo: 'application_no', submittedOn: 'submitted_on', applicationDeadline: 'application_deadline', remarks: 'remarks',
    };
    const patch: Row = { updated_at: new Date().toISOString() };
    for (const [k, col] of Object.entries(map)) if (k in v) patch[col] = (v as Row)[k];
    const { data, error } = await db.from('org_licence').update(patch).eq('org_licence_id', id).is('archived_at', null).select('org_licence_id').maybeSingle();
    if (error) {
      if (error.code === '23514') throw new HttpError(400, 'Expiry must be on or after the issue date', { fields: [{ field: 'expiresOn', message: 'Expiry must be on or after the issue date' }] });
      throw error;
    }
    if (!data) throw new HttpError(404, 'Not found');
    const LABELS: Record<string, string> = { licenceNumber: 'licence number', issuedOn: 'issue date', effectiveOn: 'effective date', expiresOn: 'expiry date', applicationNo: 'application number', submittedOn: 'submission date', applicationDeadline: 'application deadline', remarks: 'remarks' };
    const changed = Object.keys(v).filter((k) => k !== 'status').map((k) => LABELS[k] ?? k);
    await audit(db, user, 'LICENCE_UPDATED', 'org_licence', id, [v.status && `Status: ${v.status}`, changed.length && `Saved ${changed.join(', ')}`].filter(Boolean).join(' · '));
    res.json({ id });
  });

  // Stop tracking: the record is archived with a reason, never deleted.
  router.post('/:id/archive', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const { reason } = archiveSchema.parse(req.body);
    const { data, error } = await db.from('org_licence').update({ archived_at: new Date().toISOString(), archived_reason: reason, updated_at: new Date().toISOString() })
      .eq('org_licence_id', id).is('archived_at', null).select('org_licence_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    await audit(db, user, 'LICENCE_ARCHIVED', 'org_licence', id);
    res.json({ id });
  });

  /**
   * One-time upload link for a licence document. The server chooses the path inside this
   * organisation's folder of the private bucket; storage RLS also checks the folder.
   */
  router.post('/:id/upload-url', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const v = uploadUrlSchema.parse(req.body);
    const { data: lic } = await db.from('org_licence').select('org_licence_id').eq('org_licence_id', id).is('archived_at', null).maybeSingle();
    if (!lic) throw new HttpError(404, 'Not found');
    const safe = v.fileName.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(-80) || 'document';
    const path = `${user.orgId}/${randomUUID()}-${safe}`;
    const { data, error } = await db.storage.from('evidence').createSignedUploadUrl(path);
    if (error || !data) throw new HttpError(403, 'You cannot upload files here.');
    res.json({ path: data.path, token: data.token });
  });

  /**
   * Links a file the browser uploaded to the private evidence bucket (as <org_id>/<name>; storage
   * RLS already refuses other folders). The path must sit in this organisation's own folder.
   */
  router.post('/:id/documents', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const v = attachDocumentSchema.parse(req.body);
    if (!v.path.startsWith(`${user.orgId}/`)) throw new HttpError(400, 'Invalid file path');
    const { data: lic, error: licErr } = await db.from('org_licence').select('org_licence_id, requirement_code').eq('org_licence_id', id).is('archived_at', null).maybeSingle();
    if (licErr) throw licErr;
    if (!lic) throw new HttpError(404, 'Not found');
    // The file must really be there (uploaded through the link above).
    const probe = await db.storage.from('evidence').createSignedUrl(v.path, 10);
    if (probe.error) throw new HttpError(400, 'The upload did not finish. Try again.');
    if (v.docReqId !== null) {
      const { data: dr } = await db.from('licence_document_requirement').select('doc_req_id').eq('doc_req_id', v.docReqId).eq('requirement_code', lic.requirement_code).maybeSingle();
      if (!dr) throw new HttpError(400, 'That checklist item belongs to another licence');
    }
    const { data: doc, error: docErr } = await db.from('document').insert({
      org_id: user.orgId, uploaded_by: user.userId, title: v.title, doc_type: 'LICENCE', file_path: v.path,
      content_type: v.contentType, size_bytes: v.sizeBytes, expiry_date: v.expiryDate,
    }).select('document_id').single();
    if (docErr) throw docErr;
    const { data: link, error: linkErr } = await db.from('licence_document').insert({
      org_id: user.orgId, org_licence_id: id, doc_req_id: v.docReqId, document_id: doc.document_id, role: v.role,
    }).select('licence_document_id').single();
    if (linkErr) throw linkErr;
    await audit(db, user, 'LICENCE_DOCUMENT_ADDED', 'org_licence', id, v.title);
    res.status(201).json({ id: link.licence_document_id, documentId: doc.document_id });
  });

  // Unlinking a document is a delete, so it needs a 2FA-verified session (also enforced by RLS).
  router.delete('/:id/documents/:linkId', requireRole(...WRITERS), requireAal2(), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const linkId = idParam(req, 'linkId');
    const { data, error } = await db.from('licence_document').delete().eq('licence_document_id', linkId).eq('org_licence_id', id).select('licence_document_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    await audit(db, user, 'LICENCE_DOCUMENT_REMOVED', 'org_licence', id, `Document link ${linkId}`);
    res.status(204).end();
  });

  // A short-lived download link. Storage RLS limits it to this organisation's folder.
  router.get('/documents/:documentId/url', async (req, res) => {
    const { db } = authOf(req);
    const documentId = idParam(req, 'documentId');
    const { data, error } = await db.from('document').select('file_path').eq('document_id', documentId).maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    const signed = await db.storage.from('evidence').createSignedUrl(data.file_path as string, 60);
    if (signed.error || !signed.data) throw new HttpError(404, 'Not found');
    res.json({ url: signed.data.signedUrl, expiresIn: 60 });
  });

  // Renewal task in the shared task list, due 30 days before expiry (or today if that has passed).
  router.post('/:id/renewal-task', requireRole(...WRITERS), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const { data: lic, error } = await db.from('org_licence').select('org_licence_id, requirement_code, expires_on').eq('org_licence_id', id).is('archived_at', null).maybeSingle();
    if (error) throw error;
    if (!lic) throw new HttpError(404, 'Not found');
    const { data: reqRow } = await db.from('licence_requirement').select('name').eq('code', lic.requirement_code).in('status', ['ACTIVE', 'UNDER_REVIEW']).maybeSingle();
    const today = todayIso();
    const due = lic.expires_on ? (addDays(lic.expires_on as string, -30) < today ? today : addDays(lic.expires_on as string, -30)) : today;
    const urgent = lic.expires_on ? daysBetween(today, lic.expires_on as string) <= 30 : false;
    const { data: task, error: taskErr } = await db.from('task').insert({
      org_id: user.orgId, org_licence_id: id, title: `Renew ${reqRow?.name ?? lic.requirement_code}`, due_date: due,
      priority: urgent ? 'HIGH' : 'MEDIUM', assignee_id: user.userId,
    }).select('task_id, title, due_date, status, priority').single();
    if (taskErr) throw taskErr;
    await audit(db, user, 'RENEWAL_TASK_CREATED', 'org_licence', id, `Task ${task.task_id}`);
    res.status(201).json(task);
  });

  // Calendar events derived from licences, documents and tasks (no calendar table).
  // Who changed what on one tracked licence, newest first (from the audit log, RLS-scoped).
  router.get('/:id/activity', async (req, res) => {
    const { db } = authOf(req);
    const id = idParam(req);
    const { data, error } = await db.from('audit_log').select('log_id, user_id, action, detail, created_at')
      .eq('entity', 'org_licence').eq('entity_id', String(id)).order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    const ids = [...new Set((data ?? []).map((a) => a.user_id).filter(Boolean))] as string[];
    const { data: people } = ids.length ? await db.from('app_user').select('user_id, name').in('user_id', ids) : { data: [] };
    const names = new Map((people ?? []).map((p) => [p.user_id as string, p.name as string]));
    res.json({ items: (data ?? []).map((a) => ({ id: a.log_id, action: a.action, detail: a.detail, at: a.created_at, by: a.user_id ? names.get(a.user_id as string) ?? 'A team member' : 'BizGuard' })) });
  });

  router.get('/calendar', async (req, res) => {
    const { user, db } = authOf(req);
    const q = calendarQuerySchema.parse(req.query);
    if (daysBetween(q.from, q.to) > 400) throw new HttpError(400, 'Choose a range of at most 400 days');
    const [lics, reqs, docs, links, tasks, schemes, schemeNames] = await Promise.all([
      db.from('org_licence').select('org_licence_id, requirement_code, status, expires_on, application_deadline').eq('org_id', user.orgId).is('archived_at', null),
      db.from('licence_requirement').select('code, name').in('status', ['ACTIVE', 'UNDER_REVIEW']),
      db.from('document').select('document_id, title, expiry_date, review_date').eq('org_id', user.orgId).eq('status', 'ACTIVE'),
      db.from('licence_document').select('document_id, org_licence(requirement_code)').eq('org_id', user.orgId),
      db.from('task').select('task_id, title, due_date, status, org_licence(requirement_code)').eq('org_id', user.orgId),
      db.from('org_scheme').select('org_scheme_id, scheme_code, status, next_date, next_date_label').eq('org_id', user.orgId).not('next_date', 'is', null),
      db.from('scheme').select('code, name').in('status', ['ACTIVE', 'CLOSED']),
    ]);
    for (const r of [lics, reqs, docs, links, tasks, schemes, schemeNames]) if (r.error) throw r.error;
    const schemeName = new Map((schemeNames.data ?? []).map((r) => [r.code as string, r.name as string]));
    const names = new Map((reqs.data ?? []).map((r) => [r.code as string, r.name as string]));
    const codeOf = (x: unknown) => (x as { requirement_code?: string } | null)?.requirement_code ?? null;
    const docLink = new Map((links.data ?? []).map((l) => [l.document_id as number, codeOf(l.org_licence)]));
    const events = calendarEvents({
      licences: (lics.data ?? []).map((l) => ({
        orgLicenceId: l.org_licence_id as number, requirementCode: l.requirement_code as string, name: names.get(l.requirement_code as string) ?? (l.requirement_code as string),
        status: l.status as string, expiresOn: l.expires_on as string | null, applicationDeadline: l.application_deadline as string | null,
      })),
      documents: (docs.data ?? []).map((d) => {
        const code = docLink.get(d.document_id as number);
        return { documentId: d.document_id as number, title: d.title as string, expiryDate: d.expiry_date as string | null, reviewDate: d.review_date as string | null, link: code ? `/app/licences/r/${code}` : null };
      }),
      tasks: (tasks.data ?? []).map((t) => {
        const code = codeOf(t.org_licence);
        return { taskId: t.task_id as number, title: t.title as string, dueDate: t.due_date as string | null, status: t.status as string, link: code ? `/app/licences/r/${code}` : null };
      }),
      schemes: (schemes.data ?? []).map((s) => ({
        orgSchemeId: s.org_scheme_id as number, schemeCode: s.scheme_code as string, name: schemeName.get(s.scheme_code as string) ?? (s.scheme_code as string),
        status: s.status as string, nextDate: s.next_date as string | null, label: s.next_date_label as string | null,
      })),
    }, q.from, q.to, todayIso());
    res.json({ from: q.from, to: q.to, today: todayIso(), events });
  });

  return router;
}

/**
 * Admin: manage the regulatory dataset without code changes. ADMIN role here; the database also
 * requires an MFA-verified session for admins who enrolled (licence_* admin policies).
 * Changing a requirement adds a new version and supersedes the old one; history is never overwritten.
 */
export function licenceAdminRoutes() {
  const router = Router();
  router.use(requireRole('ADMIN'));

  router.get('/', async (req, res) => {
    const { db } = authOf(req);
    const [reqs, rules, docs, juris] = await Promise.all([
      db.from('licence_requirement').select(`${REQ_SELECT}, previous_id, change_reason, effective_from, effective_until, verification_note`).order('code').order('version', { ascending: false }),
      db.from('licence_rule').select('*').order('rule_code'),
      db.from('licence_document_requirement').select('requirement_code'),
      db.from('jurisdiction').select('code, name, kind, coverage'),
    ]);
    for (const r of [reqs, rules, docs, juris]) if (r.error) throw r.error;
    res.json({ requirements: reqs.data, rules: rules.data, docCounts: Object.entries((docs.data ?? []).reduce<Record<string, number>>((m, d) => ({ ...m, [d.requirement_code as string]: (m[d.requirement_code as string] ?? 0) + 1 }), {})), jurisdictions: juris.data });
  });

  router.post('/requirements', async (req, res) => {
    const { user, db } = authOf(req);
    const v = requirementSchema.parse(req.body);
    const { data: auth } = await db.from('authority').select('authority_id').eq('code', v.authorityCode).maybeSingle();
    if (!auth) throw new HttpError(400, 'Unknown authority', { fields: [{ field: 'authorityCode', message: 'Unknown authority' }] });
    const { data: live } = await db.from('licence_requirement').select('requirement_id, version').eq('code', v.code).in('status', ['ACTIVE', 'UNDER_REVIEW']).maybeSingle();
    const { data: latest } = await db.from('licence_requirement').select('version').eq('code', v.code).order('version', { ascending: false }).limit(1).maybeSingle();
    const today = todayIso();
    if (live) {
      if (!v.changeReason) throw new HttpError(400, 'Say what changed', { fields: [{ field: 'changeReason', message: 'Say what changed in this version' }] });
      const { error } = await db.from('licence_requirement').update({ status: 'SUPERSEDED', effective_until: v.effectiveFrom ?? today }).eq('requirement_id', live.requirement_id);
      if (error) throw error;
    }
    const { data, error } = await db.from('licence_requirement').insert({
      code: v.code, version: (latest?.version ?? 0) + 1, previous_id: live?.requirement_id ?? null, name: v.name, kind: v.kind, category: v.category,
      subcategory: v.subcategory, authority_id: auth.authority_id, level: v.level, jurisdiction: v.jurisdiction, stage: v.stage, obligation: v.obligation,
      summary: v.summary, application_process: v.applicationProcess, fees_text: v.feesText, validity_text: v.validityText, renewal_text: v.renewalText,
      renewal_window_days: v.renewalWindowDays, source_url: v.sourceUrl, application_url: v.applicationUrl, renewal_url: v.renewalUrl,
      legal_source: v.legalSource, legal_ref: v.legalRef, effective_from: v.effectiveFrom, last_verified_on: v.lastVerifiedOn,
      verification: v.verification, verification_note: v.verificationNote, change_reason: v.changeReason, notes: v.notes,
    }).select('requirement_id, version').single();
    if (error) {
      if (live) await db.from('licence_requirement').update({ status: 'ACTIVE', effective_until: null }).eq('requirement_id', live.requirement_id);
      throw error;
    }
    await audit(db, user, live ? 'LICENCE_REQUIREMENT_VERSIONED' : 'LICENCE_REQUIREMENT_ADDED', 'licence_requirement', data.requirement_id);
    res.status(201).json(data);
  });

  // Re-checked against the official source: stamps today's date on the live version (no content change).
  router.post('/requirements/:code/verify', async (req, res) => {
    const { user, db } = authOf(req);
    const code = String(req.params.code);
    const v = verifySchema.parse(req.body);
    const { data, error } = await db.from('licence_requirement').update({ verification: v.verification, verification_note: v.note, last_verified_on: todayIso() })
      .eq('code', code).in('status', ['ACTIVE', 'UNDER_REVIEW']).select('requirement_id, source_url').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    if (v.verification === 'VERIFIED' && !data.source_url) {
      await db.from('licence_requirement').update({ verification: 'NEEDS_VERIFICATION' }).eq('requirement_id', data.requirement_id);
      throw new HttpError(400, 'Add an official source link (as a new version) before marking this verified.');
    }
    await audit(db, user, 'LICENCE_REQUIREMENT_VERIFIED', 'licence_requirement', data.requirement_id);
    res.json({ id: data.requirement_id });
  });

  router.post('/rules', async (req, res) => {
    const { user, db } = authOf(req);
    const v = ruleSchema.parse(req.body);
    const { data: exists } = await db.from('licence_requirement').select('requirement_id').eq('code', v.requirementCode).limit(1).maybeSingle();
    if (!exists) throw new HttpError(400, 'Unknown requirement', { fields: [{ field: 'requirementCode', message: 'Unknown requirement' }] });
    const { data, error } = await db.from('licence_rule').insert({
      rule_code: v.ruleCode, requirement_code: v.requirementCode, condition: v.condition, result: v.result, reason_text: v.reasonText, next_step: v.nextStep,
    }).select('rule_id').single();
    if (error) {
      if (error.code === '23505') throw new HttpError(409, 'That rule code is taken', { fields: [{ field: 'ruleCode', message: 'That rule code is taken' }] });
      throw error;
    }
    await audit(db, user, 'LICENCE_RULE_ADDED', 'licence_rule', data.rule_id);
    res.status(201).json(data);
  });

  router.put('/rules/:code/active', async (req, res) => {
    const { user, db } = authOf(req);
    const { active } = ruleActiveSchema.parse(req.body);
    const { data, error } = await db.from('licence_rule').update({ active }).eq('rule_code', String(req.params.code)).select('rule_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    await audit(db, user, active ? 'LICENCE_RULE_ON' : 'LICENCE_RULE_OFF', 'licence_rule', data.rule_id);
    res.json({ id: data.rule_id });
  });

  return router;
}
