import { describe, expect, it } from 'vitest';
import { dueReminders, type ReminderLicence } from '../src/engine/reminders.js';
import { createTaskSchema, updateTaskSchema } from '../src/modules/tasks/tasks.routes.js';
import { evidenceStatusSchema } from '../src/modules/evidence/evidence.routes.js';

const lic = (over: Partial<ReminderLicence>): ReminderLicence => ({
  orgLicenceId: 1, orgId: 7, code: 'GST_REGISTRATION', name: 'GST registration', status: 'ACTIVE', expiresOn: '2027-03-01', ...over,
});

describe('dueReminders', () => {
  const today = '2027-01-01';

  it('sends nothing more than 90 days out', () => {
    expect(dueReminders([lic({ expiresOn: '2027-04-15' })], today)).toEqual([]);
  });

  it('uses only the closest window, so a missed run still sends one reminder', () => {
    const out = dueReminders([lic({ expiresOn: '2027-01-21' })], today); // 20 days left
    expect(out).toHaveLength(1);
    expect(out[0].dedupeKey).toBe('rem:1:2027-01-21:30');
    expect(out[0].severity).toBe('warning');
    expect(out[0].title).toBe('GST registration expires in 20 days');
  });

  it('marks the last week as risk and says "today" on the day', () => {
    expect(dueReminders([lic({ expiresOn: '2027-01-05' })], today)[0].severity).toBe('risk');
    expect(dueReminders([lic({ expiresOn: today })], today)[0].title).toBe('GST registration expires today');
  });

  it('reports an expired licence once per expiry date', () => {
    const out = dueReminders([lic({ expiresOn: '2026-12-20' })], today);
    expect(out[0]).toMatchObject({ kind: 'LICENCE_EXPIRED', severity: 'risk', dedupeKey: 'exp:1:2026-12-20' });
  });

  it('skips licences already being renewed and gives a renewed date fresh keys', () => {
    expect(dueReminders([lic({ status: 'RENEWAL_IN_PROGRESS', expiresOn: '2027-01-10' })], today)).toEqual([]);
    const a = dueReminders([lic({ expiresOn: '2027-02-15' })], today)[0].dedupeKey;
    const b = dueReminders([lic({ expiresOn: '2028-02-15' })], '2028-01-01')[0].dedupeKey;
    expect(a).not.toBe(b);
  });

  it('links to the licence page', () => {
    expect(dueReminders([lic({ expiresOn: '2027-02-01' })], today)[0].link).toBe('/app/licences/r/GST_REGISTRATION');
  });
});

describe('task and evidence validation', () => {
  it('rejects unknown fields and short titles', () => {
    expect(createTaskSchema.safeParse({ title: 'File GST return', extra: 1 }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'ok' }).success).toBe(false);
    expect(createTaskSchema.parse({ title: 'File GST return' })).toMatchObject({ priority: 'MEDIUM', dueDate: null, assigneeId: null });
  });

  it('only accepts known statuses', () => {
    expect(updateTaskSchema.safeParse({ status: 'CANCELLED' }).success).toBe(false);
    expect(evidenceStatusSchema.safeParse({ status: 'EXPIRED' }).success).toBe(false);
    expect(evidenceStatusSchema.safeParse({ status: 'VERIFIED' }).success).toBe(true);
  });
});
