import { createClient } from '@supabase/supabase-js';
import { randomInt } from 'node:crypto';
import { env } from '../../config/env.js';
import { PRIVACY_VERSION, TERMS_VERSION } from '../../legal.js';
import { hashInviteToken, maskEmail } from '../../lib/invites.js';
import { adminClient, userClient } from '../../lib/supabase.js';
import { ROLES, type AuthContext, type ResolveAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { USERNAME_PATTERN, type CompleteSignupInput, type MfaVerifyInput, type RegisterInput, type UsernameLoginInput, type VerifyEmailInput } from './auth.schemas.js';

/*
 * SQL injection: there is no hand-written SQL anywhere in the API. Every database call goes
 * through supabase-js / PostgREST, which sends values as parameters, never as SQL text, and
 * every input is validated by a strict zod schema first. Row-level security limits what each
 * user can touch even if a bug slipped through.
 */

export interface Identity {
  userId: string;
  email: string | null;
  name: string | null;
}

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface AuthServices {
  resolveAuth: ResolveAuth;
  /** A valid Supabase user that may not have finished BizGuard sign-up yet (e.g. after Google). */
  resolveIdentity: (accessToken: string) => Promise<Identity | null>;
  /** needsVerification: an email with a one-time code was sent and must be confirmed first. */
  register: (input: RegisterInput) => Promise<{ userId: string; orgId: number; needsVerification: boolean }>;
  /** Confirms the email with its one-time code (6 to 10 digits, a Supabase setting); tokens on success, null on any failure. */
  verifyEmail: (input: VerifyEmailInput) => Promise<SessionTokens | null>;
  /** Sends a fresh code if the address is waiting for confirmation; silent otherwise. */
  resendCode: (email: string) => Promise<void>;
  /** Checks an authenticator-app code for the signed-in user; aal2 tokens on success. */
  verifyMfa: (accessToken: string, input: MfaVerifyInput) => Promise<SessionTokens | null>;
  /** Returns tokens, or null for any failure (same answer whether the username exists or not). */
  loginWithUsername: (input: UsernameLoginInput) => Promise<SessionTokens | null>;
  completeSignup: (identity: Identity, input: CompleteSignupInput) => Promise<{ orgId: number; username: string }>;
  /** What an invite link is for (business, role, masked email); null if invalid, used, revoked or expired. */
  previewInvite: (token: string) => Promise<InvitePreview | null>;
}

export interface InvitePreview { orgName: string; role: string; inviterName: string | null; emailHint: string }

export const INVITE_INVALID = 'This invite link is invalid or has expired. Ask the business owner for a new one.';
const INVITE_OTHER_EMAIL = 'This invite was sent to a different email address. Use that address to join.';

interface InviteRow { invite_id: string; org_id: number; email: string; role: string; invited_by: string }

/** A pending, unexpired, unrevoked invite for this token, or null. Looked up by hash only. */
async function findInvite(token: string): Promise<InviteRow | null> {
  const { data, error } = await adminClient()
    .from('invitation')
    .select('invite_id, org_id, email, role, invited_by')
    .eq('token_hash', hashInviteToken(token))
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Joins an existing business through an invite: claims the invite (once, race-safe), then creates
 * or reactivates the person's account row with the invited role. Undone if any step fails.
 */
async function joinWithInvite(userId: string, email: string | null, token: string, a: { fullName: string; username: string; signupRole: string; marketingOptIn: boolean }) {
  const admin = adminClient();
  const invite = await findInvite(token);
  if (!invite) throw new HttpError(400, INVITE_INVALID);
  if (!email || email.toLowerCase() !== invite.email) throw new HttpError(403, INVITE_OTHER_EMAIL);

  const { data: claimed, error: claimError } = await admin
    .from('invitation')
    .update({ accepted_at: new Date().toISOString(), accepted_by: userId })
    .eq('invite_id', invite.invite_id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .select('invite_id')
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) throw new HttpError(400, INVITE_INVALID);
  const unclaim = () => admin.from('invitation').update({ accepted_at: null, accepted_by: null }).eq('invite_id', invite.invite_id);

  const row = {
    org_id: invite.org_id, name: a.fullName, role: invite.role, username: a.username, active: true,
    signup_role: a.signupRole, marketing_opt_in: a.marketingOptIn,
  };
  const { data: existing } = await admin.from('app_user').select('active').eq('user_id', userId).maybeSingle();
  if (existing?.active) {
    await unclaim();
    throw new HttpError(409, 'This account already belongs to a business. Ask the owner to invite a different email address.');
  }
  // A person removed from a business earlier can be invited again: their old row is reused.
  const { error: userError } = existing
    ? await admin.from('app_user').update({ ...row, ca_verification: 'none', icai_membership_no: null }).eq('user_id', userId)
    : await admin.from('app_user').insert({ user_id: userId, ...row });
  if (userError) {
    await unclaim();
    if (userError.code === UNIQUE_VIOLATION) throw new HttpError(409, 'That username is taken. Try another one.');
    throw userError;
  }
  await recordConsents(userId, invite.org_id, a.marketingOptIn);
  await audit(invite.org_id, userId, 'JOINED_BY_INVITE', 'invitation', invite.invite_id);
  return invite.org_id;
}

const UNIQUE_VIOLATION = '23505';

/** Reads the assurance level (aal1/aal2) from a Supabase access token that has already been verified. */
function aalOf(accessToken: string): 'aal1' | 'aal2' {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString('utf8'));
    return payload?.aal === 'aal2' ? 'aal2' : 'aal1';
  } catch {
    return 'aal1';
  }
}

const anonClient = () => createClient(env().SUPABASE_URL, env().SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

function tokensOf(session: { access_token: string; refresh_token: string; expires_in: number } | null | undefined): SessionTokens | null {
  return session ? { access_token: session.access_token, refresh_token: session.refresh_token, expires_in: session.expires_in } : null;
}

/** Verifies a Supabase access token and loads the user's organisation and role (app_user row). */
export const resolveSupabaseAuth: ResolveAuth = async (accessToken) => {
  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(accessToken);
  if (error || !data.user) return null;

  const { data: row, error: rowError } = await admin
    .from('app_user')
    .select('user_id, org_id, name, role, active, username')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (rowError) throw rowError;
  if (!row || !row.active || !ROLES.includes(row.role)) return null;

  const ctx: AuthContext = {
    user: { userId: row.user_id, orgId: row.org_id, role: row.role, name: row.name, email: data.user.email ?? null, username: row.username, aal: aalOf(accessToken) },
    db: userClient(accessToken),
  };
  return ctx;
};

export const resolveSupabaseIdentity = async (accessToken: string): Promise<Identity | null> => {
  const { data, error } = await adminClient().auth.getUser(accessToken);
  if (error || !data.user) return null;
  const meta = data.user.user_metadata ?? {};
  const name = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : null;
  return { userId: data.user.id, email: data.user.email ?? null, name };
};

async function usernameTaken(username: string): Promise<boolean> {
  const { data, error } = await adminClient().from('app_user').select('user_id').ilike('username', username).limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

/** Builds a free username from an email or name, e.g. "asha.t" or "asha.t4821". */
async function generateUsername(seed: string): Promise<string> {
  let base = seed.toLowerCase().replace(/[^a-z0-9._]/g, '').replace(/^[._]+|[._]+$/g, '').slice(0, 14);
  if (base.length < 3) base = `user${base}`;
  for (let i = 0; i < 8; i++) {
    const candidate = i === 0 ? base : `${base}${randomInt(1000, 9999)}`;
    if (USERNAME_PATTERN.test(candidate) && !(await usernameTaken(candidate))) return candidate;
  }
  return `user${randomInt(100000, 999999)}`;
}

async function recordConsents(userId: string, orgId: number, marketing: boolean) {
  const { error } = await adminClient().from('consent_record').insert([
    { user_id: userId, org_id: orgId, document: 'terms', version: TERMS_VERSION, granted: true },
    { user_id: userId, org_id: orgId, document: 'privacy', version: PRIVACY_VERSION, granted: true },
    { user_id: userId, org_id: orgId, document: 'marketing', version: PRIVACY_VERSION, granted: marketing },
  ]);
  if (error) throw error;
}

async function audit(orgId: number, userId: string, action: string, entity: string, entityId?: string) {
  await adminClient().from('audit_log').insert({ org_id: orgId, user_id: userId, action, entity, entity_id: entityId ?? null });
}

/** Creates the organisation and the person's account row; undone if any step fails. */
async function createOrgAndUser(userId: string, a: { fullName: string; username: string; signupRole: string; marketingOptIn: boolean }) {
  const admin = adminClient();
  const { data: org, error: orgError } = await admin
    .from('organization')
    .insert({ name: `${a.fullName}'s business` })
    .select('org_id')
    .single();
  if (orgError) throw orgError;

  // Whoever signs up owns the new workspace; teammates are invited with narrower roles later.
  const { error: userError } = await admin.from('app_user').insert({
    user_id: userId, org_id: org.org_id, name: a.fullName, role: 'OWNER',
    username: a.username, signup_role: a.signupRole, marketing_opt_in: a.marketingOptIn,
  });
  if (userError) {
    await admin.from('organization').delete().eq('org_id', org.org_id);
    if (userError.code === UNIQUE_VIOLATION) throw new HttpError(409, 'That username is taken. Try another one.');
    throw userError;
  }
  await recordConsents(userId, org.org_id, a.marketingOptIn);
  return org.org_id as number;
}

export const supabaseAuthServices: AuthServices = {
  resolveAuth: resolveSupabaseAuth,
  resolveIdentity: resolveSupabaseIdentity,

  async register(input) {
    if (await usernameTaken(input.username)) throw new HttpError(409, 'That username is taken. Try another one.');
    // Check the invite before creating anything, so a bad link never leaves a half-made account.
    if (input.inviteToken) {
      const invite = await findInvite(input.inviteToken);
      if (!invite) throw new HttpError(400, INVITE_INVALID);
      if (invite.email !== input.email) throw new HttpError(403, INVITE_OTHER_EMAIL);
    }

    // Normal Supabase sign-up: when "Confirm email" is on, Supabase emails a one-time code and
    // the account cannot sign in until it is confirmed.
    const { data, error } = await anonClient().auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: input.fullName } },
    });
    // An existing address comes back without identities (Supabase hides it); stay vague either way.
    const user = data.user;
    if (error || !user || (user.identities && user.identities.length === 0)) {
      throw new HttpError(409, 'We could not create an account with these details. If you already have one, sign in or reset your password.');
    }
    try {
      const orgId = input.inviteToken
        ? await joinWithInvite(user.id, input.email, input.inviteToken, input)
        : await createOrgAndUser(user.id, input);
      if (!input.inviteToken) await audit(orgId, user.id, 'REGISTER', 'organization', String(orgId));
      return { userId: user.id, orgId, needsVerification: !data.session };
    } catch (e) {
      await adminClient().auth.admin.deleteUser(user.id);
      throw e;
    }
  },

  async verifyEmail(input) {
    const { data, error } = await anonClient().auth.verifyOtp({ email: input.email, token: input.code, type: 'signup' });
    if (error || !data.session || !data.user) return null;
    const { data: row } = await adminClient().from('app_user').select('org_id').eq('user_id', data.user.id).maybeSingle();
    if (row) await audit(row.org_id, data.user.id, 'EMAIL_VERIFIED', 'app_user', data.user.id);
    return tokensOf(data.session);
  },

  async resendCode(email) {
    // Supabase only sends if this address is waiting for confirmation; errors are not reported
    // to the caller, so the response never reveals whether an account exists.
    await anonClient().auth.resend({ type: 'signup', email }).catch(() => null);
  },

  async verifyMfa(accessToken, input) {
    // Call Supabase Auth's MFA endpoints as this user, so our rate limits apply to every guess.
    const base = `${env().SUPABASE_URL}/auth/v1/factors/${encodeURIComponent(input.factorId)}`;
    const headers = { apikey: env().SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
    const challenge = await fetch(`${base}/challenge`, { method: 'POST', headers, body: '{}' });
    if (!challenge.ok) return null;
    const { id: challengeId } = (await challenge.json()) as { id?: string };
    if (!challengeId) return null;
    const verify = await fetch(`${base}/verify`, { method: 'POST', headers, body: JSON.stringify({ challenge_id: challengeId, code: input.code }) });
    if (!verify.ok) return null;
    const session = (await verify.json()) as { access_token: string; refresh_token: string; expires_in: number; user?: { id: string } };
    const userId = session.user?.id;
    if (userId) {
      const { data: row } = await adminClient().from('app_user').select('org_id').eq('user_id', userId).maybeSingle();
      if (row) await audit(row.org_id, userId, 'MFA_VERIFIED', 'app_user', userId);
    }
    return tokensOf(session);
  },

  async loginWithUsername(input) {
    const admin = adminClient();
    let email: string | null = null;
    let found: { user_id: string; org_id: number } | null = null;
    if (USERNAME_PATTERN.test(input.username)) {
      const { data } = await admin.from('app_user').select('user_id, org_id, active').ilike('username', input.username).maybeSingle();
      if (data?.active) {
        const { data: u } = await admin.auth.admin.getUserById(data.user_id);
        email = u.user?.email ?? null;
        found = data;
      }
    }
    // Always run a real sign-in attempt (with a throwaway address if needed) so the response
    // time does not reveal whether the username exists.
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: email ?? `no-account-${randomInt(1e9)}@invalid.example`,
      password: input.password,
    });
    if (error || !data.session || !found) return null;
    await audit(found.org_id, found.user_id, 'LOGIN', 'app_user', found.user_id);
    return tokensOf(data.session);
  },

  async completeSignup(identity, input) {
    const admin = adminClient();
    const { data: existing } = await admin.from('app_user').select('active').eq('user_id', identity.userId).maybeSingle();
    if (existing?.active || (existing && !input.inviteToken)) throw new HttpError(409, 'Your account is already set up.');

    let username = input.username;
    if (username) {
      if (await usernameTaken(username)) throw new HttpError(409, 'That username is taken. Try another one.');
    } else {
      username = await generateUsername(identity.email?.split('@')[0] ?? input.fullName);
    }
    if (input.inviteToken) {
      const orgId = await joinWithInvite(identity.userId, identity.email, input.inviteToken, { ...input, username });
      return { orgId, username };
    }
    const orgId = await createOrgAndUser(identity.userId, { ...input, username });
    await audit(orgId, identity.userId, 'REGISTER', 'organization', String(orgId));
    return { orgId, username };
  },

  async previewInvite(token) {
    const invite = await findInvite(token);
    if (!invite) return null;
    const admin = adminClient();
    const [{ data: org }, { data: inviter }] = await Promise.all([
      admin.from('organization').select('name').eq('org_id', invite.org_id).maybeSingle(),
      admin.from('app_user').select('name').eq('user_id', invite.invited_by).maybeSingle(),
    ]);
    return { orgName: org?.name ?? 'a business', role: invite.role, inviterName: inviter?.name ?? null, emailHint: maskEmail(invite.email) };
  },
};
