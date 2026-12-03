import { z } from 'zod';
import { emailSchema } from '../auth/auth.schemas.js';

/** Roles an owner can invite. Owner and Admin are never handed out by invite. */
export const INVITE_ROLES = ['COMPLIANCE_MANAGER', 'EMPLOYEE', 'CONSULTANT'] as const;

export const createInviteSchema = z.object({ email: emailSchema, role: z.enum(INVITE_ROLES) }).strict();

export const caMembershipSchema = z.object({
  membershipNo: z.string().trim().regex(/^[0-9]{6}$/, 'Enter the 6-digit ICAI membership number'),
}).strict();

export const caReviewSchema = z.object({ decision: z.enum(['verified', 'rejected']) }).strict();

export const uuidParam = z.uuid('Not found');
