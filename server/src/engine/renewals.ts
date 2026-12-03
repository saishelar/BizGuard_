/**
 * Expiry and renewal intelligence. Pure date arithmetic on ISO dates (YYYY-MM-DD), no time zones.
 *
 * Two different things are kept apart on purpose:
 *  - REMINDER_DAYS is BizGuard's own reminder policy (when we nudge you).
 *  - A legally set renewal window, when an authority has one, is stored per requirement
 *    (licence_requirement.renewal_window_days) and shown separately.
 */

export const REMINDER_DAYS = [90, 60, 30, 7] as const;

export const EXPIRY_STATES = ['NO_DATE', 'ACTIVE', 'UPCOMING', 'DUE_SOON', 'CRITICAL', 'EXPIRED', 'RENEWAL_IN_PROGRESS'] as const;
export type ExpiryState = (typeof EXPIRY_STATES)[number];

const DAY = 86_400_000;
const toUtc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY);
}

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + days * DAY).toISOString().slice(0, 10);
}

/**
 * Classifies an expiry date: Expired (past), Critical (7 days or less), Due soon (30 or less),
 * Upcoming (90 or less), otherwise Active. A renewal already under way is reported as such.
 */
export function expiryState(expiresOn: string | null, today: string, status?: string): { state: ExpiryState; daysLeft: number | null } {
  if (!expiresOn) return { state: 'NO_DATE', daysLeft: null };
  const daysLeft = daysBetween(today, expiresOn);
  if (status === 'RENEWAL_IN_PROGRESS' && daysLeft >= -365) return { state: 'RENEWAL_IN_PROGRESS', daysLeft };
  if (daysLeft < 0) return { state: 'EXPIRED', daysLeft };
  if (daysLeft <= 7) return { state: 'CRITICAL', daysLeft };
  if (daysLeft <= 30) return { state: 'DUE_SOON', daysLeft };
  if (daysLeft <= 90) return { state: 'UPCOMING', daysLeft };
  return { state: 'ACTIVE', daysLeft };
}

/**
 * The status to show: a licence stored as Active/Approved whose expiry date has passed is shown as
 * Expired, and one within the reminder window as Renewal due. Everything else is shown as stored.
 */
export function effectiveStatus(status: string, expiresOn: string | null, today: string): string {
  if (!expiresOn || !['ACTIVE', 'APPROVED', 'RENEWAL_DUE'].includes(status)) return status;
  const d = daysBetween(today, expiresOn);
  if (d < 0) return 'EXPIRED';
  if (d <= 30) return 'RENEWAL_DUE';
  return status === 'RENEWAL_DUE' ? 'ACTIVE' : status;
}

export type CalendarKind =
  | 'LICENCE_EXPIRY' | 'RENEWAL_REMINDER' | 'APPLICATION_DEADLINE' | 'DOCUMENT_EXPIRY' | 'DOCUMENT_REVIEW' | 'TASK_DUE' | 'SCHEME_DATE';

export interface CalendarEvent {
  id: string;
  date: string;
  kind: CalendarKind;
  title: string;
  detail: string | null;
  /** In-app link to the record the event comes from. */
  link: string | null;
  severity: 'info' | 'warning' | 'risk';
}

export interface LicenceDates {
  orgLicenceId: number;
  requirementCode: string;
  name: string;
  status: string;
  expiresOn: string | null;
  applicationDeadline: string | null;
}
export interface DocumentDates { documentId: number; title: string; expiryDate: string | null; reviewDate: string | null; link: string | null }
/** A tracked government scheme with the business's own next date (deadline or follow-up). */
export interface SchemeDates { orgSchemeId: number; schemeCode: string; name: string; status: string; nextDate: string | null; label: string | null }
export interface TaskDates { taskId: number; title: string; dueDate: string | null; status: string; link: string | null }

const within = (d: string | null, from: string, to: string): d is string => !!d && d >= from && d <= to;

function severityFor(date: string, today: string): CalendarEvent['severity'] {
  const d = daysBetween(today, date);
  return d < 0 ? 'risk' : d <= 30 ? 'warning' : 'info';
}

/**
 * Builds calendar events from the records themselves (no calendar table, so dates are never
 * duplicated or out of step): licence expiries and their reminders, application deadlines,
 * document expiry and review dates, and open task due dates.
 */
export function calendarEvents(
  input: { licences: LicenceDates[]; documents: DocumentDates[]; tasks: TaskDates[]; schemes?: SchemeDates[] },
  from: string,
  to: string,
  today: string,
): CalendarEvent[] {
  const ev: CalendarEvent[] = [];
  for (const l of input.licences) {
    const link = `/app/licences/r/${l.requirementCode}`;
    if (within(l.expiresOn, from, to)) {
      ev.push({ id: `lx-${l.orgLicenceId}`, date: l.expiresOn, kind: 'LICENCE_EXPIRY', title: `${l.name} expires`, detail: null, link, severity: severityFor(l.expiresOn, today) });
    }
    if (l.expiresOn && l.status !== 'RENEWAL_IN_PROGRESS') {
      for (const days of REMINDER_DAYS) {
        const on = addDays(l.expiresOn, -days);
        if (within(on, from, to) && on >= today) {
          ev.push({ id: `lr-${l.orgLicenceId}-${days}`, date: on, kind: 'RENEWAL_REMINDER', title: `Renewal reminder: ${l.name}`, detail: `${days} days before expiry`, link, severity: days <= 30 ? 'warning' : 'info' });
        }
      }
    }
    if (within(l.applicationDeadline, from, to)) {
      ev.push({ id: `la-${l.orgLicenceId}`, date: l.applicationDeadline, kind: 'APPLICATION_DEADLINE', title: `Application deadline: ${l.name}`, detail: null, link, severity: severityFor(l.applicationDeadline, today) });
    }
  }
  for (const d of input.documents) {
    if (within(d.expiryDate, from, to)) ev.push({ id: `dx-${d.documentId}`, date: d.expiryDate, kind: 'DOCUMENT_EXPIRY', title: `${d.title} expires`, detail: null, link: d.link, severity: severityFor(d.expiryDate, today) });
    if (within(d.reviewDate, from, to)) ev.push({ id: `dr-${d.documentId}`, date: d.reviewDate, kind: 'DOCUMENT_REVIEW', title: `Review ${d.title}`, detail: null, link: d.link, severity: 'info' });
  }
  for (const t of input.tasks) {
    if (t.status !== 'DONE' && within(t.dueDate, from, to)) {
      ev.push({ id: `t-${t.taskId}`, date: t.dueDate, kind: 'TASK_DUE', title: t.title, detail: null, link: t.link, severity: severityFor(t.dueDate, today) });
    }
  }
  for (const s of input.schemes ?? []) {
    if (!SCHEME_CLOSED.has(s.status) && within(s.nextDate, from, to)) {
      ev.push({ id: `s-${s.orgSchemeId}`, date: s.nextDate, kind: 'SCHEME_DATE', title: `${s.label ?? 'Scheme date'}: ${s.name}`, detail: null, link: `/app/schemes/s/${s.schemeCode}`, severity: severityFor(s.nextDate, today) });
    }
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Tracker statuses whose dates no longer need attention. */
export const SCHEME_CLOSED = new Set(['SANCTIONED', 'REJECTED', 'WITHDRAWN']);
