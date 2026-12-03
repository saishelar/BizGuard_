import { z } from 'zod';
import { LEGAL_STRUCTURES } from '../licences/licences.schemas.js';
import { INVESTMENT_RANGES, TURNOVER_RANGES } from './msme.js';

/**
 * Onboarding steps 2-5. Each schema is strict (unknown fields rejected) and every choice is a
 * closed list, matching the CHECK constraints in the database.
 */

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Indian phone number (mobile or landline with STD code). Accepts spaces, dashes, brackets,
 * a +91 / 91 prefix or a leading 0, and stores it as +91 followed by 10 digits.
 */
export const phoneSchema = z
  .string()
  .trim()
  .max(20)
  .transform((s) => s.replace(/[\s\-().]/g, '').replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, ''))
  .refine((d) => /^[1-9][0-9]{9}$/.test(d), 'Enter a 10-digit phone number')
  .transform((d) => `+91${d}`);

export const step2Schema = z
  .object({
    businessName: z.string().trim().min(2, 'Enter your business name').max(200),
    sector: z.string().trim().min(2, 'Choose your sector').max(100),
    businessType: z.enum(['manufacturing', 'services', 'trading']),
    legalStructure: z.enum(LEGAL_STRUCTURES),
    state: z.string().trim().min(2, 'Choose your state').max(60),
    city: z.string().trim().min(2, 'Enter your city').max(80),
    pinCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit PIN code'),
    phone: phoneSchema,
    establishedOn: z.iso.date('Enter a valid date').refine((d) => d >= '1900-01-01' && d <= today(), 'Enter a date in the past'),
    employeesRange: z.enum(['1-9', '10-49', '50-249', '250+']),
    locationsCount: z.coerce.number().int().min(1, 'At least 1').max(10000),
  })
  .strict();

export const step3Schema = z
  .object({
    collectsCustomerData: z.boolean(),
    customerDataKinds: z.array(z.enum(['contact', 'financial', 'health', 'children'])).max(4).default([]),
    collectsEmployeeData: z.boolean(),
    acceptsOnlinePayments: z.boolean(),
    hasWebsiteOrApp: z.boolean(),
    dataStorage: z.enum(['own', 'cloud', 'both']),
    thirdPartyProcessors: z.boolean(),
    hadSecurityIncident: z.enum(['yes', 'no', 'not_sure']),
  })
  .strict();

export const step4Schema = z
  .object({
    turnoverRange: z.enum(TURNOVER_RANGES).nullable(),
    investmentRange: z.enum(INVESTMENT_RANGES).nullable(),
    udyamRegistered: z.boolean().nullable(),
    gstRegistered: z.boolean().nullable(),
    gstFiling: z.enum(['monthly', 'quarterly']).nullable(),
    fyEndMonth: z.coerce.number().int().min(1).max(12).default(3),
    dpiitStartup: z.boolean().nullable(),
    exports: z.boolean().nullable(),
    certifications: z.array(z.enum(['iso27001', 'iso9001'])).max(2).default([]),
  })
  .strict();

export const step5Schema = z
  .object({
    womenLed: z.boolean().nullable(),
    socialCategory: z.enum(['general', 'sc', 'st', 'obc', 'prefer_not']).nullable(),
    consultantEmail: z.union([z.email('Enter a valid email').max(254), z.literal('')]).nullable().transform((v) => (v ? v.toLowerCase() : null)),
    reminderPref: z.enum(['email']).default('email'),
  })
  .strict();

export const STEP_SCHEMAS = { 2: step2Schema, 3: step3Schema, 4: step4Schema, 5: step5Schema } as const;
export type StepNumber = keyof typeof STEP_SCHEMAS;
