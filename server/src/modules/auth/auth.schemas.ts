import { z } from 'zod';

/**
 * Input rules for sign-up and sign-in. Every schema is .strict(): unknown fields are rejected,
 * so nothing unexpected ever reaches the database. Values are also length-limited.
 */

/** 3-20 chars: lowercase letters, digits, dot, underscore; no leading/trailing dot or underscore. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_PATTERN, 'Use 3-20 lowercase letters, numbers, dots or underscores');

export const emailSchema = z.email('Enter a valid email').max(254).transform((e) => e.trim().toLowerCase());

/** At least 10 characters with a letter and a number; Supabase hashes it (we never store it). */
export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use at most 72 characters')
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Include at least one letter and one number');

export const signupRoleSchema = z.enum(['owner', 'employee', 'consultant']);

/** Invite tokens are 32 random bytes in base64url (43 characters). */
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'This invite link is not valid');

const INVITE_ONLY = 'Employees and consultants join through an invite from the business owner. Ask them to send you one.';
/** Only owners create a new business; everyone else needs an invite. */
const requireInviteForTeamRoles = (v: { signupRole: string; inviteToken?: string }, ctx: z.RefinementCtx) => {
  if (v.signupRole !== 'owner' && !v.inviteToken) ctx.addIssue({ code: 'custom', path: ['signupRole'], message: INVITE_ONLY });
};

const consentFields = {
  acceptTerms: z.literal(true, 'You need to accept the Terms of Use'),
  acceptPrivacy: z.literal(true, 'You need to accept the Privacy Notice'),
  marketingOptIn: z.boolean().optional().default(false),
};

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    signupRole: signupRoleSchema,
    inviteToken: inviteTokenSchema.optional(),
    ...consentFields,
  })
  .strict()
  .superRefine((v, ctx) => {
    requireInviteForTeamRoles(v, ctx);
    const lower = v.password.toLowerCase();
    if (lower.includes(v.username) || lower.includes(v.email.split('@')[0]!)) {
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'Do not use your username or email in your password' });
    }
  });
export type RegisterInput = z.infer<typeof registerSchema>;

/** After Google sign-in: finish the account with a username, role and consents. */
export const completeSignupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    username: usernameSchema.optional(),
    signupRole: signupRoleSchema,
    inviteToken: inviteTokenSchema.optional(),
    ...consentFields,
  })
  .strict()
  .superRefine(requireInviteForTeamRoles);
export type CompleteSignupInput = z.infer<typeof completeSignupSchema>;

/** Username sign-in (email sign-in goes straight from the browser to Supabase Auth). */
export const usernameLoginSchema = z
  .object({
    username: z.string().trim().toLowerCase().min(3).max(20),
    password: z.string().min(1).max(72),
  })
  .strict();
export type UsernameLoginInput = z.infer<typeof usernameLoginSchema>;

/** The 6-digit code from an authenticator app (TOTP). */
export const otpCodeSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
/** The email confirmation code: its length is a Supabase setting (6 to 10 digits; this project uses 8). */
export const emailCodeSchema = z.string().trim().regex(/^\d{6,10}$/, 'Enter the code from the email');

export const verifyEmailSchema = z.object({ email: emailSchema, code: emailCodeSchema }).strict();
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendCodeSchema = z.object({ email: emailSchema }).strict();

export const mfaVerifySchema = z.object({ factorId: z.uuid(), code: otpCodeSchema }).strict();
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export const previewInviteSchema = z.object({ token: inviteTokenSchema }).strict();
