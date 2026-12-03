import { describe, expect, it } from 'vitest';
import { msmeClass } from '../src/modules/profile/msme.js';
import { step2Schema, step3Schema, step4Schema, step5Schema } from '../src/modules/profile/profile.schemas.js';

const step2 = {
  businessName: 'Asha Textiles', sector: 'Textiles and apparel', businessType: 'manufacturing', legalStructure: 'proprietorship',
  state: 'Gujarat', city: 'Surat', pinCode: '395003', phone: '98250 12345', establishedOn: '2015-06-01', employeesRange: '10-49', locationsCount: 2,
};

describe('onboarding validation', () => {
  it('step 2 accepts a complete, valid business', () => {
    expect(step2Schema.parse(step2).pinCode).toBe('395003');
  });

  it('step 2 rejects bad PIN codes, future dates and unknown fields', () => {
    expect(step2Schema.safeParse({ ...step2, pinCode: '012345' }).success).toBe(false);
    expect(step2Schema.safeParse({ ...step2, establishedOn: '2999-01-01' }).success).toBe(false);
    expect(step2Schema.safeParse({ ...step2, org_id: 99 }).success).toBe(false);
  });

  it('step 2 normalises Indian phone numbers and rejects bad ones', () => {
    for (const typed of ['98250 12345', '+91 98250-12345', '09825012345', '919825012345', '(0261) 2345678']) {
      expect(step2Schema.parse({ ...step2, phone: typed }).phone).toMatch(/^\+91[1-9]\d{9}$/);
    }
    expect(step2Schema.parse({ ...step2, phone: '+91 98250 12345' }).phone).toBe('+919825012345');
    for (const bad of ['12345', '0000000000', '98250123456789', "9825012345'; drop table x;--", '']) {
      expect(step2Schema.safeParse({ ...step2, phone: bad }).success).toBe(false);
    }
  });

  it('step 3 only allows the listed data kinds', () => {
    const base = { collectsCustomerData: true, collectsEmployeeData: false, acceptsOnlinePayments: true, hasWebsiteOrApp: true, dataStorage: 'cloud', thirdPartyProcessors: true, hadSecurityIncident: 'not_sure' };
    expect(step3Schema.safeParse({ ...base, customerDataKinds: ['contact', 'children'] }).success).toBe(true);
    expect(step3Schema.safeParse({ ...base, customerDataKinds: ['passwords'] }).success).toBe(false);
  });

  it('steps 4 and 5 accept "prefer not to say" (null) answers', () => {
    expect(step4Schema.safeParse({ turnoverRange: null, investmentRange: null, udyamRegistered: null, gstRegistered: null, gstFiling: null, dpiitStartup: null, exports: null }).success).toBe(true);
    expect(step5Schema.parse({ womenLed: null, socialCategory: null, consultantEmail: '' }).consultantEmail).toBeNull();
  });
});

describe('MSME class (estimate; verify thresholds at udyamregistration.gov.in)', () => {
  it('uses the higher of investment and turnover', () => {
    expect(msmeClass('lt_2_5cr', 'lt_10cr')).toBe('micro');
    expect(msmeClass('lt_2_5cr', '10_100cr')).toBe('small');
    expect(msmeClass('25_125cr', 'lt_10cr')).toBe('medium');
    expect(msmeClass('gt_125cr', 'lt_10cr')).toBe('not_msme');
    expect(msmeClass(null, 'lt_10cr')).toBeNull();
  });
});
