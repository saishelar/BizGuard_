import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

const noSession = { auth: { persistSession: false, autoRefreshToken: false } } as const;

let admin: SupabaseClient | undefined;

/**
 * Service-role client. Bypasses row-level security, so use it ONLY for tasks no user token can do:
 * verifying tokens, creating auth users at registration, and seeding. Never for tenant reads.
 */
export function adminClient(): SupabaseClient {
  admin ??= createClient(env().SUPABASE_URL, env().SUPABASE_SERVICE_ROLE_KEY, noSession);
  return admin;
}

/**
 * Client that acts as the signed-in user. Row-level security applies, so a query can only ever
 * see the user's own organisation's rows. Use this for every request-scoped database call.
 */
export function userClient(accessToken: string): SupabaseClient {
  return createClient(env().SUPABASE_URL, env().SUPABASE_ANON_KEY, {
    ...noSession,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

let anon: SupabaseClient | undefined;

/**
 * Client with no user at all (the "anon" role). Row-level security applies, so it can only read
 * what is deliberately public, such as the law library. Use it for signed-out public pages.
 */
export function anonClient(): SupabaseClient {
  anon ??= createClient(env().SUPABASE_URL, env().SUPABASE_ANON_KEY, noSession);
  return anon;
}
