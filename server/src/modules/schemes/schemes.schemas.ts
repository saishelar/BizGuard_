import { z } from 'zod';

const isoDate = z.iso.date('Enter a valid date');
const optText = (max: number) => z.string().trim().max(max).nullable().transform((v) => (v ? v : null));
const lakh = z.number().min(0, 'Cannot be negative').max(1_000_000).nullable();

export const FUNDING_PURPOSES = ['new_unit', 'expansion', 'working_capital', 'machinery', 'technology_upgrade', 'export', 'certification', 'training', 'marketing'] as const;
export const EDUCATION = ['none', 'below_8', 'class_8', 'class_10', 'class_12', 'iti_diploma', 'graduate', 'postgraduate'] as const;
export const TRACKER_STATUSES = ['INTERESTED', 'PREPARING', 'APPLIED', 'SANCTIONED', 'REJECTED', 'WITHDRAWN'] as const;

/** The optional scheme quiz. Every answer may be left empty (null): an empty answer is "unknown", never a fail. */
export const schemeQuizSchema = z.object({
  founderAge: z.number().int().min(14, 'Enter an age from 14 to 100').max(100, 'Enter an age from 14 to 100').nullable(),
  founderEducation: z.enum(EDUCATION).nullable(),
  firstGeneration: z.boolean().nullable(),
  exServiceman: z.boolean().nullable(),
  pwdOwner: z.boolean().nullable(),
  minorityOwner: z.boolean().nullable(),
  areaType: z.enum(['rural', 'urban']).nullable(),
  projectCostLakh: lakh,
  familyIncomeLakh: lakh,
  fundingPurpose: z.array(z.enum(FUNDING_PURPOSES)).max(FUNDING_PURPOSES.length),
  traditionalArtisan: z.boolean().nullable(),
  priorGovtSubsidy: z.boolean().nullable(),
  // Also used by many schemes; already in the business profile, editable here for convenience.
  womenLed: z.boolean().nullable(),
  socialCategory: z.enum(['general', 'sc', 'st', 'obc', 'prefer_not']).nullable(),
  setupStage: z.enum(['planning', 'operating']).nullable(),
}).strict();
export type SchemeQuizInput = z.infer<typeof schemeQuizSchema>;

export const schemeListQuerySchema = z.object({
  state: z.string().regex(/^[A-Z]{2,3}$/).optional(),
  category: z.string().regex(/^[A-Z_]{2,30}$/).optional(),
  group: z.string().regex(/^[a-z_]{2,30}$/).optional(),
  q: z.string().trim().max(80).optional(),
}).strict();

export const schemeCodeSchema = z.string().regex(/^[A-Z0-9_]{2,60}$/);

export const trackSchema = z.object({ schemeCode: schemeCodeSchema }).strict();

export const updateTrackerSchema = z.object({
  status: z.enum(TRACKER_STATUSES).optional(),
  docsReady: z.array(z.number().int().positive()).max(60).optional(),
  applicationNo: optText(80).optional(),
  appliedOn: isoDate.nullable().optional(),
  nextDate: isoDate.nullable().optional(),
  nextDateLabel: optText(120).optional(),
  notes: optText(2000).optional(),
}).strict();

export const schemeVerifySchema = z.object({
  verification: z.enum(['VERIFIED', 'NEEDS_VERIFICATION']),
  note: optText(1000),
  openStatus: z.enum(['OPEN', 'ALWAYS_OPEN', 'WINDOW', 'CLOSED', 'UNKNOWN']).optional(),
}).strict();
