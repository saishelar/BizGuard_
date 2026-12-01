import { describe, expect, it } from 'vitest';
import { evaluateApplicability, type ApplicabilityRule } from '../src/engine/applicability.js';

// Mirrors the five demo rules in supabase/seed.sql (frameworks: 1 DPDP, 2 CERT-In, 3 ISO, 4 MSME, 5 Payment).
const rules: ApplicabilityRule[] = [
  { ruleCode: 'R1', frameworkId: 1, field: 'handles_personal_data', operator: 'equals', value: true, result: 'POTENTIALLY_APPLICABLE', reasonText: 'Your business handles personal data; review DPDP obligations', active: true },
  { ruleCode: 'R2', frameworkId: 2, field: 'legal_structure', operator: 'in', value: ['company', 'LLP'], result: 'NEEDS_REVIEW', reasonText: 'Directions cover certain bodies corporate', active: true },
  { ruleCode: 'R3', frameworkId: 3, field: 'handles_personal_data', operator: 'equals', value: true, result: 'POTENTIALLY_APPLICABLE', reasonText: 'Voluntary standard', active: true },
  { ruleCode: 'R4', frameworkId: 4, field: 'udyam_registered', operator: 'equals', value: false, result: 'APPLICABLE', reasonText: 'Udyam registration is not recorded', active: true },
  { ruleCode: 'R5', frameworkId: 5, field: 'accepts_online_payments', operator: 'equals', value: true, result: 'NEEDS_REVIEW', reasonText: 'Confirm who handles card data', active: true },
];

const DPDP = 1;

describe('applicability engine', () => {
  it('T7: handles_personal_data = true shows DPDP as Potentially Applicable with its reason', () => {
    const out = evaluateApplicability({ handles_personal_data: true }, rules);
    const dpdp = out.find((r) => r.frameworkId === DPDP);
    expect(dpdp?.label).toBe('POTENTIALLY_APPLICABLE');
    expect(dpdp?.reasons).toEqual([
      { ruleCode: 'R1', reason: 'Your business handles personal data; review DPDP obligations', sourceUrl: null },
    ]);
  });

  it('T8: handles_personal_data = false does not fire the DPDP rule', () => {
    const out = evaluateApplicability({ handles_personal_data: false }, rules);
    expect(out.find((r) => r.frameworkId === DPDP)).toBeUndefined();
  });

  it('T9: two rules flag one framework -> strongest label shown, both reasons listed', () => {
    const extra: ApplicabilityRule = {
      ruleCode: 'R9', frameworkId: DPDP, field: 'employees', operator: 'gte', value: 10,
      result: 'APPLICABLE', reasonText: 'Ten or more employees', active: true,
    };
    const out = evaluateApplicability({ handles_personal_data: true, employees: 24 }, [...rules, extra]);
    const dpdp = out.find((r) => r.frameworkId === DPDP);
    expect(dpdp?.label).toBe('APPLICABLE');
    expect(dpdp?.reasons.map((r) => r.ruleCode)).toEqual(['R1', 'R9']);
  });

  it('"in" matches case-insensitively and ignores non-members', () => {
    expect(evaluateApplicability({ legal_structure: 'llp' }, rules).map((r) => r.frameworkId)).toEqual([2]);
    expect(evaluateApplicability({ legal_structure: 'proprietorship' }, rules)).toEqual([]);
  });

  it('gte / lte compare numbers', () => {
    const r: ApplicabilityRule[] = [
      { ruleCode: 'A', frameworkId: 9, field: 'employees', operator: 'lte', value: 50, result: 'NEEDS_REVIEW', reasonText: 'small', active: true },
    ];
    expect(evaluateApplicability({ employees: 50 }, r)).toHaveLength(1);
    expect(evaluateApplicability({ employees: 51 }, r)).toHaveLength(0);
  });

  it('skips inactive rules and missing profile fields', () => {
    const inactive = rules.map((r) => ({ ...r, active: false }));
    expect(evaluateApplicability({ handles_personal_data: true }, inactive)).toEqual([]);
    expect(evaluateApplicability({}, rules)).toEqual([]);
  });

  it('sorts strongest label first and is repeatable (NFR4)', () => {
    const profile = { handles_personal_data: true, legal_structure: 'company', udyam_registered: false, accepts_online_payments: true };
    const a = evaluateApplicability(profile, rules);
    expect(a.map((r) => r.label)).toEqual(['APPLICABLE', 'POTENTIALLY_APPLICABLE', 'POTENTIALLY_APPLICABLE', 'NEEDS_REVIEW', 'NEEDS_REVIEW']);
    expect(evaluateApplicability(profile, rules)).toEqual(a);
  });
});
