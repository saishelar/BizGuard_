/**
 * Creates the demo accounts for the 7 Dec demo (one per role) plus a sample business profile.
 * Run after the SQL migrations and seed.sql:  npm run seed:demo-users
 * Password comes from DEMO_PASSWORD in server/.env. Safe to re-run: existing accounts are reused.
 */
import 'dotenv/config';
import { adminClient } from '../src/lib/supabase.js';

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8) {
  console.error('Set DEMO_PASSWORD (at least 8 characters) in server/.env first.');
  process.exit(1);
}

const admin = adminClient();

async function ensureOrg(name: string): Promise<number> {
  const { data: found } = await admin.from('organization').select('org_id').eq('name', name).maybeSingle();
  if (found) return found.org_id;
  const { data, error } = await admin.from('organization').insert({ name }).select('org_id').single();
  if (error) throw error;
  return data.org_id;
}

async function findAuthUserId(email: string): Promise<string | null> {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
}

async function ensureUser(email: string, name: string, role: string, orgId: number, username: string) {
  let userId = await findAuthUserId(email);
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } });
    if (error) throw error;
    userId = data.user.id;
  }
  const { error } = await admin.from('app_user').upsert({ user_id: userId, org_id: orgId, name, role, username, active: true });
  if (error) throw error;
  console.log(`  ${role.padEnd(18)} ${email.padEnd(30)} username: ${username}`);
}

const platformOrg = await ensureOrg('BizGuard Platform');
const demoOrg = await ensureOrg('Shree Ganesh Textiles (demo)');

console.log('Demo accounts (password = DEMO_PASSWORD):');
await ensureUser('admin@bizguard.test', 'Platform Admin', 'ADMIN', platformOrg, 'admin');
await ensureUser('owner@demo.bizguard.test', 'Demo Owner', 'OWNER', demoOrg, 'demo.owner');
await ensureUser('manager@demo.bizguard.test', 'Demo Compliance Manager', 'COMPLIANCE_MANAGER', demoOrg, 'demo.manager');
await ensureUser('employee@demo.bizguard.test', 'Demo Employee', 'EMPLOYEE', demoOrg, 'demo.employee');

// Sample profile (fictional business; identifier values are format examples, not real registrations).
const { error } = await admin.from('business_profile').upsert(
  {
    org_id: demoOrg,
    sector: 'Textiles',
    state: 'Maharashtra',
    city: 'Pune',
    employees: 24,
    legal_structure: 'company',
    pan: 'ABCDE1234F',
    gstin: '27ABCDE1234F1Z5',
    udyam_registered: false,
    handles_personal_data: true,
    accepts_online_payments: true,
  },
  { onConflict: 'org_id' },
);
if (error) throw error;
console.log('Sample business profile saved for the demo organisation.');
