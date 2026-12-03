import { createClient } from '@supabase/supabase-js'

// Empty or placeholder values count as "not set", so a half-filled .env.local shows the setup notice instead of a blank page.
const clean = (v: unknown) => (typeof v === 'string' && v.trim() && !v.includes('YOUR-PROJECT-REF') ? v.trim() : undefined)
const url = clean(import.meta.env.VITE_SUPABASE_URL)
const anonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY)

export const supabaseConfigured = Boolean(url && anonKey)

/**
 * Browser Supabase client: used for sign-in, Google sign-in and password reset only. All data
 * goes through the Express API (src/lib/api.ts), which applies roles and row-level security.
 * PKCE flow: the OAuth/recovery code in the URL is useless without the verifier kept here.
 */
export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-anon-key', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
