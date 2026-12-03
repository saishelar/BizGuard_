import { Router } from 'express';
import { PRIVACY_VERSION } from '../../legal.js';
import { adminClient } from '../../lib/supabase.js';
import { authOf, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { msmeClass } from './msme.js';
import { STEP_SCHEMAS, step2Schema, step3Schema, step4Schema, step5Schema, type StepNumber } from './profile.schemas.js';

type Row = Record<string, unknown>;

/** API (camelCase) <-> database (snake_case) for the fields the client may see. */
const FIELDS: Record<string, string> = {
  business_name: 'businessName', sector: 'sector', business_type: 'businessType', legal_structure: 'legalStructure',
  state: 'state', city: 'city', pin_code: 'pinCode', phone: 'phone', established_on: 'establishedOn', employees_range: 'employeesRange',
  locations_count: 'locationsCount', collects_customer_data: 'collectsCustomerData', customer_data_kinds: 'customerDataKinds',
  collects_employee_data: 'collectsEmployeeData', accepts_online_payments: 'acceptsOnlinePayments',
  has_website_or_app: 'hasWebsiteOrApp', data_storage: 'dataStorage', third_party_processors: 'thirdPartyProcessors',
  had_security_incident: 'hadSecurityIncident', turnover_range: 'turnoverRange', investment_range: 'investmentRange',
  msme_class: 'msmeClass', udyam_registered: 'udyamRegistered', gst_registered: 'gstRegistered', gst_filing: 'gstFiling',
  fy_end_month: 'fyEndMonth', dpiit_startup: 'dpiitStartup', exports: 'exports', certifications: 'certifications',
  women_led: 'womenLed', social_category: 'socialCategory', consultant_email: 'consultantEmail', reminder_pref: 'reminderPref',
  onboarding_step: 'onboardingStep', completed_at: 'completedAt',
};

const toApi = (row: Row | null) =>
  row ? Object.fromEntries(Object.entries(FIELDS).map(([db, api]) => [api, row[db] ?? null])) : null;

function columnsFor(step: StepNumber, body: unknown): Row {
  if (step === 2) {
    const v = step2Schema.parse(body);
    return {
      business_name: v.businessName, sector: v.sector, business_type: v.businessType, legal_structure: v.legalStructure,
      state: v.state, city: v.city, pin_code: v.pinCode, phone: v.phone, established_on: v.establishedOn,
      employees_range: v.employeesRange, locations_count: v.locationsCount,
    };
  }
  if (step === 3) {
    const v = step3Schema.parse(body);
    return {
      collects_customer_data: v.collectsCustomerData,
      customer_data_kinds: v.collectsCustomerData ? [...new Set(v.customerDataKinds)] : [],
      collects_employee_data: v.collectsEmployeeData,
      // Used by the applicability rules (e.g. DPDP): any personal data at all.
      handles_personal_data: v.collectsCustomerData || v.collectsEmployeeData,
      accepts_online_payments: v.acceptsOnlinePayments,
      has_website_or_app: v.hasWebsiteOrApp, data_storage: v.dataStorage,
      third_party_processors: v.thirdPartyProcessors, had_security_incident: v.hadSecurityIncident,
    };
  }
  if (step === 4) {
    const v = step4Schema.parse(body);
    const row: Row = {
      turnover_range: v.turnoverRange, investment_range: v.investmentRange,
      msme_class: msmeClass(v.investmentRange, v.turnoverRange),
      gst_registered: v.gstRegistered, gst_filing: v.gstRegistered ? v.gstFiling : null,
      fy_end_month: v.fyEndMonth, dpiit_startup: v.dpiitStartup, exports: v.exports,
      certifications: [...new Set(v.certifications)],
    };
    if (v.udyamRegistered !== null) row.udyam_registered = v.udyamRegistered;
    return row;
  }
  const v = step5Schema.parse(body);
  return { women_led: v.womenLed, social_category: v.socialCategory, consultant_email: v.consultantEmail, reminder_pref: v.reminderPref };
}

function parseStep(raw: string): StepNumber {
  const n = Number(raw);
  if (!(n in STEP_SCHEMAS)) throw new HttpError(404, 'Unknown step');
  return n as StepNumber;
}

export function profileRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const { data, error } = await db.from('business_profile').select('*').eq('org_id', user.orgId).maybeSingle();
    if (error) throw error;
    res.json(toApi(data));
  });

  // Save one onboarding step. Owners and compliance managers only (also enforced by RLS).
  router.put('/step/:step', requireRole('OWNER', 'COMPLIANCE_MANAGER'), async (req, res) => {
    const { user, db } = authOf(req);
    const step = parseStep(String(req.params.step));
    const { data: current } = await db.from('business_profile').select('onboarding_step').eq('org_id', user.orgId).maybeSingle();
    const reached = current?.onboarding_step ?? 2;
    if (step > reached) throw new HttpError(409, 'Please finish the earlier steps first.');

    const row: Row = { ...columnsFor(step, req.body), org_id: user.orgId, updated_at: new Date().toISOString() };
    row.onboarding_step = Math.max(reached, step + 1);
    if (step === 5) row.completed_at = new Date().toISOString();

    const { data, error } = await db.from('business_profile').upsert(row, { onConflict: 'org_id' }).select('*').single();
    if (error) throw error;

    if (step === 2) {
      await db.from('organization').update({ name: row.business_name }).eq('org_id', user.orgId);
    }
    if (step === 5 && (row.women_led !== null || row.social_category !== null)) {
      // Optional sensitive details: record that the person chose to share them, for scheme matching only.
      await adminClient().from('consent_record').insert({
        user_id: user.userId, org_id: user.orgId, document: 'sensitive_profile', version: PRIVACY_VERSION, granted: true,
      });
    }
    res.json(toApi(data));
  });

  // Steps 4 and 5 can be skipped; skipping 5 finishes onboarding.
  router.post('/step/:step/skip', requireRole('OWNER', 'COMPLIANCE_MANAGER'), async (req, res) => {
    const { user, db } = authOf(req);
    const step = parseStep(String(req.params.step));
    if (step < 4) throw new HttpError(400, 'This step is required.');
    const { data: current } = await db.from('business_profile').select('onboarding_step').eq('org_id', user.orgId).maybeSingle();
    const reached = current?.onboarding_step ?? 2;
    if (step > reached) throw new HttpError(409, 'Please finish the earlier steps first.');
    const patch: Row = { onboarding_step: Math.max(reached, step + 1), updated_at: new Date().toISOString() };
    if (step === 5) patch.completed_at = new Date().toISOString();
    const { data, error } = await db.from('business_profile').update(patch).eq('org_id', user.orgId).select('*').single();
    if (error) throw error;
    res.json(toApi(data));
  });

  return router;
}
