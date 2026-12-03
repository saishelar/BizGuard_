import { env } from '../config/env.js';
import { dueReminders, dueSchemeReminders, type ReminderLicence } from '../engine/reminders.js';
import { addDays, todayIso } from '../engine/renewals.js';
import { adminClient } from '../lib/supabase.js';
import { brandedEmail, mailerConfigured, sendMail } from '../lib/mailer.js';

/**
 * Background job: renewal reminders and expiry notices for every organisation.
 *
 * It runs without a signed-in user, so it is one of the few places allowed to use the service-role
 * client. It only reads tracked licences (expiry dates) and tracked schemes (next dates) and writes notification rows; each
 * notification carries the organisation's own org_id, and users read them through RLS.
 */
export async function runReminderJob(today = todayIso()): Promise<{ created: number; emailed: number }> {
  const db = adminClient();
  const [lic, reqs] = await Promise.all([
    db.from('org_licence').select('org_licence_id, org_id, requirement_code, status, expires_on')
      .is('archived_at', null).not('expires_on', 'is', null).lte('expires_on', addDays(today, 90)),
    db.from('licence_requirement').select('code, name').in('status', ['ACTIVE', 'UNDER_REVIEW']),
  ]);
  if (lic.error) throw lic.error;
  if (reqs.error) throw reqs.error;
  const names = new Map((reqs.data ?? []).map((r) => [r.code as string, r.name as string]));
  const rows: ReminderLicence[] = (lic.data ?? []).map((l) => ({
    orgLicenceId: l.org_licence_id as number, orgId: l.org_id as number, code: l.requirement_code as string,
    name: names.get(l.requirement_code as string) ?? (l.requirement_code as string), status: l.status as string, expiresOn: l.expires_on as string,
  }));

  const [sch, schNames] = await Promise.all([
    db.from('org_scheme').select('org_scheme_id, org_id, scheme_code, status, next_date, next_date_label')
      .not('next_date', 'is', null).gte('next_date', today).lte('next_date', addDays(today, 7)),
    db.from('scheme').select('code, name').in('status', ['ACTIVE', 'CLOSED']),
  ]);
  if (sch.error) throw sch.error;
  if (schNames.error) throw schNames.error;
  const schemeName = new Map((schNames.data ?? []).map((r) => [r.code as string, r.name as string]));

  const due = [...dueReminders(rows, today), ...dueSchemeReminders((sch.data ?? []).map((s) => ({
    orgSchemeId: s.org_scheme_id as number, orgId: s.org_id as number, schemeCode: s.scheme_code as string,
    name: schemeName.get(s.scheme_code as string) ?? (s.scheme_code as string), status: s.status as string,
    nextDate: s.next_date as string | null, label: s.next_date_label as string | null,
  })), today)];
  let created = 0;
  if (due.length) {
    const { data, error } = await db.from('notification').upsert(
      due.map((d) => ({ org_id: d.orgId, kind: d.kind, title: d.title, body: d.body, link: d.link, severity: d.severity, dedupe_key: d.dedupeKey })),
      { onConflict: 'org_id,dedupe_key', ignoreDuplicates: true },
    ).select('notification_id');
    if (error) throw error;
    created = data?.length ?? 0;
  }
  const emailed = mailerConfigured() ? await emailPending() : 0;
  return { created, emailed };
}

/** Emails notifications not sent yet (last 3 days) to each organisation's owners and compliance managers. */
async function emailPending(): Promise<number> {
  const db = adminClient();
  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const { data: pending, error } = await db.from('notification').select('notification_id, org_id, title, body, link')
    .is('emailed_at', null).gte('created_at', since).in('kind', ['RENEWAL_REMINDER', 'LICENCE_EXPIRED', 'REQUIREMENT_CHANGED', 'SCHEME_DATE']).limit(200);
  if (error) throw error;
  if (!pending?.length) return 0;

  const orgIds = [...new Set(pending.map((p) => p.org_id as number))];
  const { data: users, error: uErr } = await db.from('app_user').select('user_id, org_id').in('org_id', orgIds).eq('active', true).in('role', ['OWNER', 'COMPLIANCE_MANAGER']);
  if (uErr) throw uErr;
  const emails = new Map<string, string>();
  for (const u of users ?? []) {
    const { data } = await db.auth.admin.getUserById(u.user_id as string);
    if (data.user?.email) emails.set(u.user_id as string, data.user.email);
  }

  let sent = 0;
  const origin = env().WEB_ORIGIN.replace(/\/$/, '');
  for (const n of pending) {
    const to = (users ?? []).filter((u) => u.org_id === n.org_id).map((u) => emails.get(u.user_id as string)).filter((e): e is string => Boolean(e));
    if (!to.length) continue;
    const mail = brandedEmail({ heading: n.title as string, lines: [n.body as string ?? ''], buttonText: 'Open in BizGuard', buttonUrl: `${origin}${n.link ?? '/app/licences'}` });
    let ok = false;
    for (const addr of to) ok = (await sendMail({ to: addr, subject: `BizGuard: ${n.title}`, ...mail })) || ok;
    if (ok) {
      await db.from('notification').update({ emailed_at: new Date().toISOString() }).eq('notification_id', n.notification_id);
      sent++;
    }
  }
  return sent;
}

/** Starts the job inside the API process: shortly after start, then every 6 hours. REMINDER_JOB=off disables it. */
export function startReminderJob(): void {
  if (process.env.REMINDER_JOB === 'off' || process.env.NODE_ENV === 'test') return;
  const run = () => runReminderJob().then(
    (r) => { if (r.created || r.emailed) console.log(`Reminder job: ${r.created} new notification(s), ${r.emailed} emailed`); },
    (err) => console.warn('Reminder job failed:', err instanceof Error ? err.message : err),
  );
  setTimeout(run, 15_000).unref();
  setInterval(run, 6 * 60 * 60 * 1000).unref();
}
