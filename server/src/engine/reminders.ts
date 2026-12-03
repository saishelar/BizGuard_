import { daysBetween, REMINDER_DAYS, SCHEME_CLOSED, type SchemeDates } from './renewals.js';

/** A tracked licence with an expiry date, as the reminder job reads it. */
export interface ReminderLicence {
  orgLicenceId: number;
  orgId: number;
  code: string;
  name: string;
  status: string;
  expiresOn: string;
}

export interface DueNotification {
  orgId: number;
  kind: 'RENEWAL_REMINDER' | 'LICENCE_EXPIRED' | 'SCHEME_DATE';
  title: string;
  body: string;
  link: string;
  severity: 'info' | 'warning' | 'risk';
  dedupeKey: string;
}

const CLOSED = new Set(['RENEWAL_IN_PROGRESS', 'NOT_REQUIRED', 'REJECTED']);

/**
 * Which reminders are due today. A reminder fires once the licence is within a reminder window
 * (90, 60, 30, 7 days) and only for the closest window, so a job that missed a few days still sends
 * one message, not four. The dedupe key includes the expiry date, so a renewed licence with a new
 * date starts a fresh set of reminders. Pure, so it is unit tested.
 */
export function dueReminders(licences: readonly ReminderLicence[], today: string): DueNotification[] {
  const out: DueNotification[] = [];
  for (const l of licences) {
    if (CLOSED.has(l.status)) continue;
    const days = daysBetween(today, l.expiresOn);
    const link = `/app/licences/r/${l.code}`;
    if (days < 0) {
      out.push({
        orgId: l.orgId, kind: 'LICENCE_EXPIRED', link, severity: 'risk',
        title: `${l.name} has expired`,
        body: `The expiry date in your register was ${l.expiresOn}. If you have renewed it, update the record with the new date.`,
        dedupeKey: `exp:${l.orgLicenceId}:${l.expiresOn}`,
      });
      continue;
    }
    const windows = [...REMINDER_DAYS].sort((a, b) => a - b);
    const window = windows.find((w) => days <= w);
    if (window === undefined) continue;
    out.push({
      orgId: l.orgId, kind: 'RENEWAL_REMINDER', link,
      severity: window <= 7 ? 'risk' : window <= 30 ? 'warning' : 'info',
      title: days === 0 ? `${l.name} expires today` : `${l.name} expires in ${days} day${days === 1 ? '' : 's'}`,
      body: `Expiry date in your register: ${l.expiresOn}. Check the renewal steps with the issuing authority and start early if documents are needed.`,
      dedupeKey: `rem:${l.orgLicenceId}:${l.expiresOn}:${window}`,
    });
  }
  return out;
}

/** Days before a tracked scheme date when the bell reminds the team. BizGuard policy, not law. */
export const SCHEME_REMINDER_DAYS = [7, 1] as const;

/**
 * Reminders for the dates a business set on its tracked schemes (application deadline, follow-up).
 * One message per window, deduped per date, so changing the date starts fresh.
 */
export function dueSchemeReminders(rows: readonly (SchemeDates & { orgId: number })[], today: string): DueNotification[] {
  const out: DueNotification[] = [];
  for (const s of rows) {
    if (!s.nextDate || SCHEME_CLOSED.has(s.status)) continue;
    const days = daysBetween(today, s.nextDate);
    if (days < 0) continue;
    const window = [...SCHEME_REMINDER_DAYS].sort((a, b) => a - b).find((w) => days <= w);
    if (window === undefined) continue;
    const what = s.label ?? 'Scheme date';
    out.push({
      orgId: s.orgId, kind: 'SCHEME_DATE', link: `/app/schemes/s/${s.schemeCode}`, severity: window <= 1 ? 'risk' : 'warning',
      title: days === 0 ? `${what} today: ${s.name}` : `${what} in ${days} day${days === 1 ? '' : 's'}: ${s.name}`,
      body: `Date in your scheme tracker: ${s.nextDate}. Check the official scheme page for the current process and documents.`,
      dedupeKey: `sch:${s.orgSchemeId}:${s.nextDate}:${window}`,
    });
  }
  return out;
}
