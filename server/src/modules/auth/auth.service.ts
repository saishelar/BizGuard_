import { z } from 'zod';
import { adminClient, userClient } from '../../lib/supabase.js';
import { ROLES, type AuthContext, type ResolveAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';

/** Verifies a Supabase access token and loads the user's organisation and role (app_user row). */
export const resolveSupabaseAuth: ResolveAuth = async (accessToken) => {
  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(accessToken);
  if (error || !data.user) return null;

  const { data: row, error: rowError } = await admin
    .from('app_user')
    .select('user_id, org_id, name, role, active')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (rowError) throw rowError;
  if (!row || !row.active || !ROLES.includes(row.role)) return null;

  const ctx: AuthContext = {
    user: { userId: row.user_id, orgId: row.org_id, role: row.role, name: row.name, email: data.user.email ?? null },
    db: userClient(accessToken),
  };
  return ctx;
};

export const registerSchema = z.object({
  organizationName: z.string().trim().min(2, 'Enter your business name').max(200),
  name: z.string().trim().min(2, 'Enter your name').max(150),
  email: z.email('Enter a valid email').transform((e) => e.toLowerCase()),
  password: z.string().min(8, 'Use at least 8 characters').max(72),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export interface RegisterResult {
  userId: string;
  orgId: number;
}

export type RegisterOrganization = (input: RegisterInput) => Promise<RegisterResult>;

/**
 * UC1 / FR1: create an organisation with its first user as Business Owner.
 * Supabase Auth stores and hashes the password; we never see or store it (NFR1).
 * Steps are undone in reverse if a later one fails, so no half-registered account is left behind.
 */
export const registerOrganization: RegisterOrganization = async (input) => {
  const admin = adminClient();

  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true, // demo: skip the confirmation email. Turn off for production.
    user_metadata: { name: input.name },
  });
  if (authError || !created.user) {
    const taken = authError?.message.toLowerCase().includes('already');
    throw new HttpError(taken ? 409 : 400, taken ? 'An account with this email already exists' : (authError?.message ?? 'Could not create account'));
  }
  const userId = created.user.id;

  const { data: org, error: orgError } = await admin
    .from('organization')
    .insert({ name: input.organizationName })
    .select('org_id')
    .single();
  if (orgError) {
    await admin.auth.admin.deleteUser(userId);
    throw orgError;
  }

  const { error: userError } = await admin
    .from('app_user')
    .insert({ user_id: userId, org_id: org.org_id, name: input.name, role: 'OWNER' });
  if (userError) {
    await admin.from('organization').delete().eq('org_id', org.org_id);
    await admin.auth.admin.deleteUser(userId);
    throw userError;
  }

  await admin.from('audit_log').insert({
    org_id: org.org_id, user_id: userId, action: 'REGISTER', entity: 'organization', entity_id: String(org.org_id),
  });

  return { userId, orgId: org.org_id };
};
