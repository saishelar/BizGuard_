import { describe, expect, it } from 'vitest';
import { conditionSchema, evaluateCondition, evaluateLicences, type LicenceRule } from '../src/engine/licensing.js';
import { addDays, calendarEvents, daysBetween, effectiveStatus, expiryState } from '../src/engine/renewals.js';
import { buildItems, newlyTriggered, summarise, type JurisdictionRow, type RequirementRow, type RuleRow } from '../src/modules/licences/licences.service.js';
import { attachDocumentSchema, licenceProfileSchema, requirementSchema, ruleSchema, updateLicenceSchema } from '../src/modules/licences/licences.schemas.js';

describe('licence condition logic (three-valued)', () => {
  const p = { employees: 12, activities: ['restaurant'], business_type: 'services', imports: null };

  it('evaluates leaves, AND, OR and NOT', () => {
    expect(evaluateCondition({ field: 'employees', op: 'gte', value: 10 }, p).value).toBe(true);
    expect(evaluateCondition({ field: 'employees', op: 'lt', value: 10 }, p).value).toBe(false);
    expect(evaluateCondition({ field: 'activities', op: 'contains_any', value: ['hotel', 'restaurant'] }, p).value).toBe(true);
    expect(evaluateCondition({ field: 'business_type', op: 'in', value: ['Services', 'trading'] }, p).value).toBe(true);
    expect(evaluateCondition({ all: [{ field: 'employees', op: 'gte', value: 10 }, { not: { field: 'business_type', op: 'equals', value: 'manufacturing' } }] }, p).value).toBe(true);
  });

  it('a missing answer is unknown, not false, and is reported', () => {
    const r = evaluateCondition({ field: 'imports', op: 'equals', value: true }, p);
    expect(r.value).toBeNull();
    expect(r.unknown).toEqual(['imports']);
    // NOT unknown stays unknown
    expect(evaluateCondition({ not: { field: 'turnover', op: 'gte', value: 1 } }, p).value).toBeNull();
  });

  it('AND short-circuits on false and OR on true, even with unknowns', () => {
    expect(evaluateCondition({ all: [{ field: 'imports', op: 'equals', value: true }, { field: 'employees', op: 'gte', value: 50 }] }, p).value).toBe(false);
    expect(evaluateCondition({ any: [{ field: 'imports', op: 'equals', value: true }, { field: 'employees', op: 'gte', value: 1 }] }, p).value).toBe(true);
    expect(evaluateCondition({ any: [{ field: 'imports', op: 'equals', value: true }, { field: 'employees', op: 'gte', value: 50 }] }, p).value).toBeNull();
  });

  it('exists treats empty values and arrays as absent', () => {
    expect(evaluateCondition({ field: 'activities', op: 'exists' }, p).value).toBe(true);
    expect(evaluateCondition({ field: 'activities', op: 'exists' }, { activities: [] }).value).toBe(false);
  });
});

const rules: LicenceRule[] = [
  { ruleCode: 'L9', requirementCode: 'FSSAI', condition: { field: 'activities', op: 'contains_any', value: ['restaurant'] }, result: 'LIKELY_REQUIRED', reasonText: 'Food activity', nextStep: null, active: true },
  { ruleCode: 'L10', requirementCode: 'IEC', condition: { any: [{ field: 'imports', op: 'equals', value: true }, { field: 'exports', op: 'equals', value: true }] }, result: 'LIKELY_REQUIRED', reasonText: 'Trade', nextStep: null, active: true },
  { ruleCode: 'L8', requirementCode: 'ESIC', condition: { field: 'employees', op: 'gte', value: 10 }, result: 'POTENTIALLY_APPLICABLE', reasonText: 'Ten or more', nextStep: null, active: true },
  { ruleCode: 'L20', requirementCode: 'MH_SHOPS', condition: { field: 'premises_type', op: 'in', value: ['rented'] }, result: 'LIKELY_REQUIRED', reasonText: 'Shop in MH', nextStep: null, active: true },
  { ruleCode: 'L30', requirementCode: 'KA_SHOPS', condition: { field: 'premises_type', op: 'in', value: ['rented'] }, result: 'LIKELY_REQUIRED', reasonText: 'Shop in KA', nextStep: null, active: true },
  { ruleCode: 'L99', requirementCode: 'ESIC', condition: { field: 'employees', op: 'gte', value: 1 }, result: 'LIKELY_REQUIRED', reasonText: 'off', nextStep: null, active: false },
];
const scope = [
  { code: 'FSSAI', jurisdiction: 'IN' }, { code: 'IEC', jurisdiction: 'IN' }, { code: 'ESIC', jurisdiction: 'IN' },
  { code: 'MH_SHOPS', jurisdiction: 'MH' }, { code: 'KA_SHOPS', jurisdiction: 'KA' }, { code: 'NORULE', jurisdiction: 'IN' },
];

describe('licence applicability engine', () => {
  const profile = { activities: ['restaurant'], employees: 4, premises_type: 'rented', imports: false, exports: null };

  it('sorts strongest first and gives each result its reasons', () => {
    const out = evaluateLicences(profile, scope, rules, 'MH');
    expect(out.find((e) => e.code === 'FSSAI')).toMatchObject({ result: 'LIKELY_REQUIRED', reasons: [{ ruleCode: 'L9' }] });
    expect(out[0].result).toBe('LIKELY_REQUIRED');
  });

  it('only includes all-India items and the business\'s own state', () => {
    const codes = evaluateLicences(profile, scope, rules, 'MH').map((e) => e.code);
    expect(codes).toContain('MH_SHOPS');
    expect(codes).not.toContain('KA_SHOPS');
    expect(evaluateLicences(profile, scope, rules, null).map((e) => e.code)).not.toContain('MH_SHOPS');
  });

  it('reports Needs verification, with the missing question, when an answer is missing', () => {
    const iec = evaluateLicences(profile, scope, rules, 'MH').find((e) => e.code === 'IEC');
    expect(iec).toMatchObject({ result: 'NEEDS_VERIFICATION', missingFields: ['exports'] });
  });

  it('a rule that does not hold is Not indicated; inactive rules are ignored; no-rule items are flagged', () => {
    const out = evaluateLicences(profile, scope, rules, 'MH');
    expect(out.find((e) => e.code === 'ESIC')?.result).toBe('NOT_INDICATED');
    expect(out.find((e) => e.code === 'NORULE')).toMatchObject({ result: 'NOT_INDICATED', noRule: true });
  });

  it('is deterministic', () => {
    expect(evaluateLicences(profile, scope, rules, 'MH')).toEqual(evaluateLicences(profile, scope, rules, 'MH'));
  });

  it('detects requirements newly triggered by a profile change (expansion)', () => {
    const before = evaluateLicences({ ...profile, employees: 4, exports: false }, scope, rules, 'MH');
    const after = evaluateLicences({ ...profile, employees: 25, exports: true }, scope, rules, 'MH');
    expect(newlyTriggered(before, after).sort()).toEqual(['ESIC', 'IEC']);
  });
});

describe('expiry and renewal intelligence', () => {
  const today = '2026-12-03';
  it('classifies dates by days left', () => {
    expect(expiryState(null, today)).toEqual({ state: 'NO_DATE', daysLeft: null });
    expect(expiryState('2026-12-01', today).state).toBe('EXPIRED');
    expect(expiryState('2026-12-03', today).state).toBe('CRITICAL');
    expect(expiryState('2026-12-10', today).state).toBe('CRITICAL');
    expect(expiryState('2026-12-24', today)).toEqual({ state: 'DUE_SOON', daysLeft: 21 });
    expect(expiryState('2027-02-15', today).state).toBe('UPCOMING');
    expect(expiryState('2027-12-03', today).state).toBe('ACTIVE');
    expect(expiryState('2026-12-01', today, 'RENEWAL_IN_PROGRESS').state).toBe('RENEWAL_IN_PROGRESS');
  });

  it('shows stored Active licences as Expired or Renewal due when their date says so', () => {
    expect(effectiveStatus('ACTIVE', '2026-11-30', today)).toBe('EXPIRED');
    expect(effectiveStatus('ACTIVE', '2026-12-20', today)).toBe('RENEWAL_DUE');
    expect(effectiveStatus('ACTIVE', '2027-06-01', today)).toBe('ACTIVE');
    expect(effectiveStatus('SUBMITTED', '2026-11-30', today)).toBe('SUBMITTED');
  });

  it('date helpers handle month and year ends', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('derives calendar events (expiry, reminders, deadlines, documents, tasks) in date order', () => {
    const ev = calendarEvents({
      licences: [{ orgLicenceId: 1, requirementCode: 'FSSAI', name: 'FSSAI', status: 'ACTIVE', expiresOn: '2027-01-15', applicationDeadline: null }],
      documents: [{ documentId: 5, title: 'Rent deed', expiryDate: '2026-12-20', reviewDate: null, link: null }],
      tasks: [{ taskId: 9, title: 'Done task', dueDate: '2026-12-10', status: 'DONE', link: null }, { taskId: 10, title: 'Open task', dueDate: '2026-12-11', status: 'OPEN', link: null }],
    }, '2026-12-01', '2027-01-31', today);
    expect(ev.map((e) => e.kind)).toEqual(['TASK_DUE', 'RENEWAL_REMINDER', 'DOCUMENT_EXPIRY', 'RENEWAL_REMINDER', 'LICENCE_EXPIRY']);
    expect(ev.find((e) => e.kind === 'LICENCE_EXPIRY')).toMatchObject({ date: '2027-01-15', link: '/app/licences/r/FSSAI', severity: 'info' });
    // Reminders that fall before today are not shown
    expect(ev.some((e) => e.id === 'lr-1-90')).toBe(false);
  });
});

describe('licence items and dashboard summary', () => {
  const req = (code: string, jurisdiction = 'IN'): RequirementRow => ({
    requirement_id: 1, code, version: 1, name: code, kind: 'LICENCE', category: 'x', subcategory: null, level: 'CENTRAL', jurisdiction, stage: 'PRE_OPERATION',
    obligation: 'CONDITIONAL', sectors: [], summary: 's', source_url: null, application_url: null, renewal_url: null, verification: 'VERIFIED', last_verified_on: null, status: 'ACTIVE', authority: null,
  });
  const ruleRows: RuleRow[] = rules.map((r) => ({ rule_code: r.ruleCode, requirement_code: r.requirementCode, condition: r.condition, result: r.result, reason_text: r.reasonText, next_step: null, active: r.active }));
  const jurisdictions: JurisdictionRow[] = [{ code: 'MH', name: 'Maharashtra', kind: 'STATE', coverage: 'PARTIAL', note: null }, { code: 'KA', name: 'Karnataka', kind: 'STATE', coverage: 'PARTIAL', note: null }];

  it('joins verdicts with tracked records, document progress and expiry, and counts the dashboard', () => {
    const items = buildItems({
      profile: { state: 'Maharashtra', activities: ['restaurant'], employees: 12, premises_type: 'rented', imports: false, exports: false },
      requirements: [req('FSSAI'), req('IEC'), req('ESIC'), req('MH_SHOPS', 'MH'), req('KA_SHOPS', 'KA')],
      rules: ruleRows, jurisdictions,
      instances: [
        { org_licence_id: 7, requirement_code: 'ESIC', status: 'ACTIVE', licence_number: null, issued_on: null, expires_on: '2026-12-20', application_no: null, submitted_on: null, application_deadline: null, updated_at: '' },
        { org_licence_id: 8, requirement_code: 'MH_SHOPS', status: 'SUBMITTED', licence_number: null, issued_on: null, expires_on: null, application_no: 'A1', submitted_on: null, application_deadline: null, updated_at: '' },
      ],
      docReqs: [{ doc_req_id: 1, requirement_code: 'MH_SHOPS', need: 'MANDATORY' }, { doc_req_id: 2, requirement_code: 'MH_SHOPS', need: 'MANDATORY' }],
      links: [{ org_licence_id: 8, doc_req_id: 1 }],
      today: '2026-12-03',
    });
    expect(items.map((i) => i.code)).not.toContain('KA_SHOPS');
    expect(items.find((i) => i.code === 'MH_SHOPS')?.instance).toMatchObject({ docsDone: 1, docsRequired: 2, status: 'SUBMITTED' });
    expect(items.find((i) => i.code === 'ESIC')?.instance).toMatchObject({ status: 'RENEWAL_DUE', expiry: { state: 'DUE_SOON', daysLeft: 17 } });
    const s = summarise(items);
    expect(s).toMatchObject({ likely: 2, potential: 1, applicationPending: 1, expiringSoon: 1, active: 1, missing: 1, tracked: 2 });
  });
});

describe('licence input validation', () => {
  const answers = {
    setupStage: 'operating', legalStructure: 'company', state: 'Maharashtra', district: '', city: 'Pune', pinCode: '411001', premisesType: 'rented',
    sector: 'Food and beverage', businessType: 'manufacturing', activities: ['food_manufacturing'], products: 'Snacks', employees: 25, annualTurnoverLakh: 150,
    imports: false, exports: true, ecommerceSales: null, alcohol: false, hazardousMaterials: false, fleet: null, highPowerLoad: 'not_sure', pollutionImpact: 'yes',
    foreignInvestment: false, gstRegistered: true,
  };
  it('accepts a full profile and rejects unknown fields and bad values', () => {
    expect(licenceProfileSchema.parse(answers).district).toBeNull();
    expect(licenceProfileSchema.safeParse({ ...answers, org_id: 2 }).success).toBe(false);
    expect(licenceProfileSchema.safeParse({ ...answers, employees: -1 }).success).toBe(false);
    expect(licenceProfileSchema.safeParse({ ...answers, activities: ["x'; drop table"] }).success).toBe(false);
  });

  it('only accepts document paths inside an organisation folder', () => {
    const base = { title: 'PAN', contentType: 'application/pdf', sizeBytes: 1000, docReqId: null };
    expect(attachDocumentSchema.safeParse({ ...base, path: '12/abc-pan.pdf' }).success).toBe(true);
    for (const bad of ['../12/x.pdf', '12/../../x.pdf', '/12/x.pdf', '12/sub/x.pdf', 'abc/x.pdf']) {
      expect(attachDocumentSchema.safeParse({ ...base, path: bad }).success).toBe(false);
    }
    expect(attachDocumentSchema.safeParse({ ...base, path: '12/x.exe', contentType: 'application/x-msdownload' }).success).toBe(false);
  });

  it('rejects an expiry before the issue date', () => {
    expect(updateLicenceSchema.safeParse({ issuedOn: '2026-01-10', expiresOn: '2025-01-10' }).success).toBe(false);
  });

  it('admin: conditions are closed and bounded; verified records need a source and a date', () => {
    expect(conditionSchema.safeParse({ any: [{ field: 'imports', op: 'equals', value: true }] }).success).toBe(true);
    expect(conditionSchema.safeParse({ field: 'imports', op: 'regex', value: '.*' }).success).toBe(false);
    expect(conditionSchema.safeParse({ any: [], extra: 1 }).success).toBe(false);
    let deep: unknown = { field: 'imports', op: 'exists' };
    for (let i = 0; i < 7; i++) deep = { not: deep };
    expect(ruleSchema.safeParse({ ruleCode: 'L50', requirementCode: 'IEC', condition: deep, result: 'NEEDS_VERIFICATION', reasonText: 'Ten chars at least', nextStep: null }).success).toBe(false);
    const reqBase = {
      code: 'X_TEST', name: 'Test item', kind: 'LICENCE', category: 'Test', subcategory: null, authorityCode: 'GST', level: 'CENTRAL', jurisdiction: 'IN',
      stage: 'PRE_OPERATION', obligation: 'CONDITIONAL', summary: 'A summary of the test item', applicationProcess: null, feesText: null, validityText: null,
      renewalText: null, renewalWindowDays: null, sourceUrl: null, applicationUrl: null, renewalUrl: null, legalSource: null, legalRef: null, effectiveFrom: null,
      lastVerifiedOn: null, verification: 'VERIFIED', verificationNote: null, changeReason: null, notes: null,
    };
    expect(requirementSchema.safeParse(reqBase).success).toBe(false);
    expect(requirementSchema.safeParse({ ...reqBase, sourceUrl: 'https://www.gst.gov.in/', lastVerifiedOn: '2026-12-03' }).success).toBe(true);
    expect(requirementSchema.safeParse({ ...reqBase, verification: 'NEEDS_VERIFICATION', sourceUrl: 'javascript:alert(1)' }).success).toBe(false);
  });
});
