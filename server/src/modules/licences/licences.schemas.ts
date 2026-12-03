import { z } from 'zod';
import { conditionDepth, conditionSchema, LICENCE_RESULTS } from '../../engine/licensing.js';

/** Every body is strict: unknown fields are rejected, and every choice is a closed list matching the DB checks. */

export const LEGAL_STRUCTURES = ['proprietorship', 'partnership', 'LLP', 'company', 'opc', 'public_company', 'section8', 'trust', 'society', 'cooperative', 'other'] as const;
const yesNoUnsure = z.enum(['yes', 'no', 'not_sure']);
const isoDate = z.iso.date('Enter a valid date');

/** "Set up my business": the answers the licence rules look at. All seven steps are saved together. */
export const licenceProfileSchema = z.object({
  setupStage: z.enum(['planning', 'operating']),
  legalStructure: z.enum(LEGAL_STRUCTURES),
  state: z.string().trim().min(2, 'Choose your state').max(60),
  district: z.string().trim().max(80).nullable().transform((v) => (v ? v : null)),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  pinCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit PIN code'),
  premisesType: z.enum(['owned', 'rented', 'home', 'shared', 'none']),
  sector: z.string().trim().min(2, 'Choose your sector').max(100),
  businessType: z.enum(['manufacturing', 'services', 'trading']),
  activities: z.array(z.string().regex(/^[a-z_]{2,40}$/)).max(30).default([]),
  products: z.string().trim().max(300).nullable().transform((v) => (v ? v : null)),
  employees: z.coerce.number().int().min(0, 'Cannot be negative').max(1_000_000),
  annualTurnoverLakh: z.coerce.number().min(0, 'Cannot be negative').max(10_000_000).nullable(),
  imports: z.boolean().nullable(),
  exports: z.boolean().nullable(),
  ecommerceSales: z.boolean().nullable(),
  alcohol: z.boolean().nullable(),
  hazardousMaterials: z.boolean().nullable(),
  fleet: z.boolean().nullable(),
  highPowerLoad: yesNoUnsure.nullable(),
  pollutionImpact: yesNoUnsure.nullable(),
  foreignInvestment: z.boolean().nullable(),
  gstRegistered: z.boolean().nullable(),
}).strict();
export type LicenceProfileInput = z.infer<typeof licenceProfileSchema>;

/** Unsaved answers for the live preview while the wizard is filled in: any subset, same rules. */
export const licencePreviewSchema = licenceProfileSchema.partial();

export const LIFECYCLE = ['NOT_REQUIRED', 'POTENTIALLY_APPLICABLE', 'REQUIRED', 'NOT_STARTED', 'DOCUMENTS_COLLECTED', 'SUBMITTED', 'UNDER_REVIEW',
  'APPROVED', 'ACTIVE', 'RENEWAL_DUE', 'RENEWAL_IN_PROGRESS', 'EXPIRED', 'REJECTED'] as const;

export const trackSchema = z.object({
  requirementCode: z.string().regex(/^[A-Z0-9_]{2,60}$/),
  status: z.enum(LIFECYCLE).default('NOT_STARTED'),
}).strict();

const optText = (max: number) => z.string().trim().max(max).nullable().transform((v) => (v ? v : null));

export const updateLicenceSchema = z.object({
  status: z.enum(LIFECYCLE).optional(),
  licenceNumber: optText(80).optional(),
  issuedOn: isoDate.nullable().optional(),
  effectiveOn: isoDate.nullable().optional(),
  expiresOn: isoDate.nullable().optional(),
  applicationNo: optText(80).optional(),
  submittedOn: isoDate.nullable().optional(),
  applicationDeadline: isoDate.nullable().optional(),
  remarks: optText(2000).optional(),
}).strict().refine((v) => !(v.issuedOn && v.expiresOn) || v.expiresOn >= v.issuedOn, { message: 'Expiry must be on or after the issue date', path: ['expiresOn'] });

export const archiveSchema = z.object({ reason: z.string().trim().min(3, 'Say why').max(300) }).strict();

export const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'] as const;

/** Asking for a one-time upload link: the server picks the storage path. */
export const uploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.enum(ALLOWED_TYPES, 'Upload a PDF, PNG, JPG or WebP file'),
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024, 'Files can be up to 10 MB'),
}).strict();

/** Metadata for a file the browser already uploaded to the private evidence bucket. */
export const attachDocumentSchema = z.object({
  path: z.string().max(400).regex(/^\d+\/[A-Za-z0-9._-]+$/, 'Invalid file path'),
  title: z.string().trim().min(1).max(200),
  contentType: z.enum(ALLOWED_TYPES),
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
  docReqId: z.number().int().positive().nullable(),
  role: z.enum(['SUPPORTING', 'CERTIFICATE', 'APPLICATION', 'RENEWAL']).default('SUPPORTING'),
  expiryDate: isoDate.nullable().default(null),
}).strict();

export const calendarQuerySchema = z.object({
  from: isoDate,
  to: isoDate,
}).strict().refine((q) => q.to >= q.from, { message: 'End date must be after the start date' });

// ---------- Admin ----------

const url = z.url().max(500).regex(/^https?:\/\//).nullable();

export const requirementSchema = z.object({
  code: z.string().regex(/^[A-Z0-9_]{2,60}$/),
  name: z.string().trim().min(3).max(200),
  kind: z.enum(['REGISTRATION', 'LICENCE', 'PERMIT', 'NOC', 'CONSENT', 'CERTIFICATE', 'ENROLMENT', 'RECOGNITION', 'FILING']),
  category: z.string().trim().min(2).max(80),
  subcategory: optText(80),
  authorityCode: z.string().regex(/^[A-Z0-9_]{2,40}$/),
  level: z.enum(['CENTRAL', 'STATE', 'UT', 'LOCAL']),
  jurisdiction: z.string().regex(/^[A-Z]{2,3}$/),
  stage: z.enum(['PRE_ESTABLISHMENT', 'PRE_OPERATION', 'OPERATIONAL', 'RENEWAL', 'EVENT']),
  obligation: z.enum(['MANDATORY', 'CONDITIONAL', 'OPTIONAL']),
  summary: z.string().trim().min(10).max(1000),
  applicationProcess: optText(2000),
  feesText: optText(500),
  validityText: optText(500),
  renewalText: optText(500),
  renewalWindowDays: z.number().int().min(1).max(730).nullable(),
  sourceUrl: url,
  applicationUrl: url,
  renewalUrl: url,
  legalSource: optText(300),
  legalRef: optText(200),
  effectiveFrom: isoDate.nullable(),
  lastVerifiedOn: isoDate.nullable(),
  verification: z.enum(['VERIFIED', 'NEEDS_VERIFICATION']),
  verificationNote: optText(1000),
  changeReason: optText(500),
  notes: optText(1000),
}).strict().refine((v) => v.verification !== 'VERIFIED' || (v.sourceUrl && v.lastVerifiedOn), {
  message: 'A verified record needs an official source link and a verification date', path: ['verification'],
});

export const ruleSchema = z.object({
  ruleCode: z.string().regex(/^L[0-9]{1,4}[A-Z]?$/, 'Rule codes look like L12 or L12A'),
  requirementCode: z.string().regex(/^[A-Z0-9_]{2,60}$/),
  condition: conditionSchema.refine((c) => conditionDepth(c) <= 6, 'Conditions can be nested at most 6 levels deep'),
  result: z.enum(LICENCE_RESULTS.filter((r) => r !== 'NOT_INDICATED') as ['LIKELY_REQUIRED', 'POTENTIALLY_APPLICABLE', 'NEEDS_VERIFICATION']),
  reasonText: z.string().trim().min(10).max(600),
  nextStep: optText(300),
}).strict();

export const ruleActiveSchema = z.object({ active: z.boolean() }).strict();
export const verifySchema = z.object({ verification: z.enum(['VERIFIED', 'NEEDS_VERIFICATION']), note: optText(1000) }).strict();
