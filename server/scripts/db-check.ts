/**
 * Checks that BizGuard is connected to your Supabase project: keys present and valid, tables
 * created, rules seeded, demo accounts made, and the auth settings that sign-up depends on.
 * Prints what to fix next. Never prints a key.
 *
 *   npm run db:check
 */
import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ok = (m: string) => console.log(`  ✓ ${m}`);
const bad = (m: string, fix: string) => { console.log(`  ✗ ${m}\n      -> ${fix}`); failures++; };
const warn = (m: string, fix: string) => console.log(`  ! ${m}\n      -> ${fix}`);
let failures = 0;

const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service } = process.env;

console.log('\nKeys (server/.env)');
if (!url || url.includes('YOUR-PROJECT-REF')) bad('SUPABASE_URL not set', 'Supabase dashboard -> Project Settings -> Data API -> Project URL');
else ok(`SUPABASE_URL ${new URL(url).host}`);
if (!anon) bad('SUPABASE_ANON_KEY not set', 'Project Settings -> API Keys -> anon / publishable key');
if (!service) bad('SUPABASE_SERVICE_ROLE_KEY not set', 'Project Settings -> API Keys -> service_role / secret key (server only)');
if (failures) process.exit(1);

// The web app must point at the same project and must never hold the service-role key.
console.log('\nWeb app (web/.env.local)');
const webEnv = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'web', '.env.local');
if (!existsSync(webEnv)) bad('web/.env.local missing', 'Copy web/.env.example to web/.env.local and fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
else {
  const text = readFileSync(webEnv, 'utf8');
  const get = (k: string) => text.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim();
  if (get('VITE_SUPABASE_URL')?.replace(/\/$/, '') !== url!.replace(/\/$/, '')) bad('VITE_SUPABASE_URL differs from SUPABASE_URL', 'Use the same project URL in both files');
  else ok('same project as the server');
  if (!get('VITE_SUPABASE_ANON_KEY')) bad('VITE_SUPABASE_ANON_KEY not set', 'Use the anon / publishable key');
  if (text.includes(service!)) bad('the service-role key is in web/.env.local', 'Remove it now and rotate the key in Supabase: anything in the web app is public');
}

console.log('\nConnection');
const settingsRes = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon! } }).catch(() => null);
if (!settingsRes) { bad(`cannot reach ${new URL(url!).host}`, 'Check the URL and your internet connection; paused projects need to be restored in the dashboard'); process.exit(1); }
if (!settingsRes.ok) { bad(`anon key rejected (HTTP ${settingsRes.status})`, 'Copy the anon / publishable key again'); process.exit(1); }
ok('anon key accepted');
const settings = (await settingsRes.json()) as { external?: Record<string, boolean>; mailer_autoconfirm?: boolean; disable_signup?: boolean };

const admin = createClient(url!, service!, { auth: { persistSession: false, autoRefreshToken: false } });
const { error: svcErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
if (svcErr) { bad('service-role key rejected', 'Copy the service_role / secret key again'); process.exit(1); }
ok('service-role key accepted');

console.log('\nDatabase');
// A real (non-HEAD) request: HEAD responses carry no error body, so a missing table can look like 0 rows.
const count = async (table: string) => {
  const { count: n, error } = await admin.from(table).select('*', { count: 'exact' }).limit(1);
  return error ? null : n ?? 0;
};
const tables = ['organization', 'app_user', 'business_profile', 'framework', 'applicability_rule', 'requirement', 'document', 'evidence', 'task', 'audit_log', 'consent_record', 'invitation'];
const counts = Object.fromEntries(await Promise.all(tables.map(async (t) => [t, await count(t)] as const)));
const missing = tables.filter((t) => counts[t] === null);
if (missing.length) bad(`tables missing: ${missing.join(', ')}`, 'Run  npm run db:setup  (or the SQL files in order in the Supabase SQL editor)');
else ok(`all ${tables.length} tables exist`);
const { error: colErr } = await admin.from('app_user').select('username').limit(1);
if (!missing.length && colErr) bad('sign-up columns missing (app_user.username)', 'Run  npm run db:setup  to apply 20261203000001_signup_profile.sql');
if (!missing.length) {
  if (!counts.framework || !counts.applicability_rule) bad('rules not seeded', 'Run  npm run db:setup  (applies supabase/seed.sql)');
  else ok(`${counts.framework} frameworks, ${counts.applicability_rule} rules, ${counts.requirement} requirements`);
  const { data: demo } = await admin.from('app_user').select('role').in('role', ['ADMIN', 'OWNER', 'COMPLIANCE_MANAGER', 'EMPLOYEE']);
  if (!demo?.length) warn('no demo accounts yet', 'Set DEMO_PASSWORD in server/.env, then run  npm run seed:demo-users');
  else ok(`${counts.app_user} account(s), ${counts.organization} organisation(s)`);
}
const { data: buckets } = await admin.storage.listBuckets();
if (!buckets?.some((b) => b.name === 'evidence')) bad('storage bucket "evidence" missing', 'Run  npm run db:setup  (applies the storage migration)');
else ok('private "evidence" storage bucket');

console.log('\nAuth settings (Supabase dashboard -> Authentication)');
if (settings.disable_signup) bad('new sign-ups are disabled', 'Authentication -> Sign In / Providers -> allow new users to sign up');
else ok('sign-ups allowed');
if (settings.mailer_autoconfirm) warn('Confirm email is OFF: new accounts skip the 6-digit code', 'Turn on Confirm email, and put {{ .Token }} in the "Confirm signup" email template');
else ok('Confirm email is on (6-digit code at sign-up)');
if (settings.external?.google) ok('Google sign-in enabled');
else warn('Google sign-in not enabled', 'Providers -> Google: add the OAuth client ID and secret (optional for the demo)');

console.log(failures ? `\n${failures} problem(s) to fix.\n` : '\nAll set. Start the API (npm run dev) and the web app, then sign up at http://localhost:5173/register\n');
process.exit(failures ? 1 : 0);
