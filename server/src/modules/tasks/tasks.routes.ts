import { Router, type Request } from 'express';
import { z } from 'zod';
import { authOf, requireAal2, requireRole, type AuthUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import type { SupabaseClient } from '@supabase/supabase-js';

const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;
const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'] as const;
const MANAGERS = ['OWNER', 'COMPLIANCE_MANAGER'] as const;
const isoDate = z.iso.date('Enter a valid date');

export const createTaskSchema = z.object({
  title: z.string().trim().min(3, 'Give the task a short title').max(200),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  dueDate: isoDate.nullable().default(null),
  assigneeId: z.uuid().nullable().default(null),
  requirementId: z.number().int().positive().nullable().default(null),
  orgLicenceId: z.number().int().positive().nullable().default(null),
}).strict();

export const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STATUSES).optional(),
  dueDate: isoDate.nullable().optional(),
  assigneeId: z.uuid().nullable().optional(),
}).strict();

const SELECT = 'task_id, title, priority, status, due_date, created_at, assignee_id, requirement_id, org_licence_id, requirement(code, title, framework(code, name)), org_licence(requirement_code)';

async function audit(db: SupabaseClient, user: AuthUser, action: string, id: number, detail?: string) {
  const { error } = await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action, entity: 'task', entity_id: String(id), detail: detail?.slice(0, 300) ?? null });
  if (error) console.warn('audit_log insert failed', error.message);
}

const idParam = (req: Request) => {
  const n = Number(req.params.id);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Not found');
  return n;
};

/** Shared task list: compliance gaps, licence renewals and anything the team adds by hand. */
export function taskRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const [tasks, people, reqs] = await Promise.all([
      db.from('task').select(SELECT).eq('org_id', user.orgId).order('status').order('due_date', { ascending: true, nullsFirst: false }).limit(500),
      db.from('app_user').select('user_id, name, role').eq('org_id', user.orgId).eq('active', true).order('name'),
      db.from('licence_requirement').select('code, name').in('status', ['ACTIVE', 'UNDER_REVIEW']),
    ]);
    for (const r of [tasks, people, reqs]) if (r.error) throw r.error;
    const licenceNames = new Map((reqs.data ?? []).map((r) => [r.code as string, r.name as string]));
    const names = new Map((people.data ?? []).map((p) => [p.user_id as string, p.name as string]));
    res.json({
      people: (people.data ?? []).filter((p) => p.role !== 'CONSULTANT' && p.role !== 'AUDITOR').map((p) => ({ id: p.user_id, name: p.name })),
      tasks: (tasks.data ?? []).map((t) => {
        const r = t.requirement as unknown as { code: string; title: string; framework: { code: string; name: string } | null } | null;
        const ol = t.org_licence as unknown as { requirement_code: string } | null;
        return {
          id: t.task_id, title: t.title, priority: t.priority, status: t.status, dueDate: t.due_date, createdAt: t.created_at,
          assigneeId: t.assignee_id, assignee: t.assignee_id ? names.get(t.assignee_id as string) ?? null : null,
          requirementId: t.requirement_id ?? null,
          source: ol ? { kind: 'licence', label: licenceNames.get(ol.requirement_code) ?? ol.requirement_code, link: `/app/licences/r/${ol.requirement_code}` }
            : r ? { kind: 'requirement', label: `${r.framework?.name ?? ''}: ${r.title}`, link: `/app/evidence#ev-${t.requirement_id}` } : null,
        };
      }),
    });
  });

  router.post('/', requireRole(...MANAGERS), async (req, res) => {
    const { user, db } = authOf(req);
    const v = createTaskSchema.parse(req.body);
    if (v.assigneeId) {
      const { data } = await db.from('app_user').select('user_id').eq('user_id', v.assigneeId).eq('org_id', user.orgId).maybeSingle();
      if (!data) throw new HttpError(400, 'Choose someone in your team', { fields: [{ field: 'assigneeId', message: 'Choose someone in your team' }] });
    }
    // One open task per requirement gap: a second request returns the task that is already open.
    if (v.requirementId) {
      const { data: reqRow } = await db.from('requirement').select('requirement_id').eq('requirement_id', v.requirementId).maybeSingle();
      if (!reqRow) throw new HttpError(400, 'That requirement does not exist');
      const { data: open } = await db.from('task').select('task_id').eq('org_id', user.orgId).eq('requirement_id', v.requirementId).neq('status', 'DONE').limit(1).maybeSingle();
      if (open) return res.status(200).json({ id: open.task_id, existing: true });
    }
    const { data, error } = await db.from('task').insert({
      org_id: user.orgId, title: v.title, priority: v.priority, due_date: v.dueDate, assignee_id: v.assigneeId,
      requirement_id: v.requirementId, org_licence_id: v.orgLicenceId,
    }).select('task_id').single();
    if (error) throw error;
    await audit(db, user, 'TASK_CREATED', data.task_id, v.title);
    res.status(201).json({ id: data.task_id });
  });

  // Managers can change anything; an employee can only move tasks assigned to them.
  router.put('/:id', requireRole('OWNER', 'COMPLIANCE_MANAGER', 'EMPLOYEE'), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const v = updateTaskSchema.parse(req.body);
    const { data: task, error: getErr } = await db.from('task').select('task_id, assignee_id, org_licence_id').eq('task_id', id).maybeSingle();
    if (getErr) throw getErr;
    if (!task) throw new HttpError(404, 'Not found');
    const manager = (MANAGERS as readonly string[]).includes(user.role);
    if (!manager && (task.assignee_id !== user.userId || Object.keys(v).some((k) => k !== 'status'))) {
      throw new HttpError(403, 'Only the task owner or a manager can change this task');
    }
    const patch: Record<string, unknown> = {};
    if (v.title !== undefined) patch.title = v.title;
    if (v.priority !== undefined) patch.priority = v.priority;
    if (v.status !== undefined) patch.status = v.status;
    if (v.dueDate !== undefined) patch.due_date = v.dueDate;
    if (v.assigneeId !== undefined) patch.assignee_id = v.assigneeId;
    if (!Object.keys(patch).length) return res.json({ id });
    const { error } = await db.from('task').update(patch).eq('task_id', id);
    if (error) throw error;
    await audit(db, user, 'TASK_UPDATED', id, v.status ? `Status: ${v.status}` : 'Details changed');
    if (v.status === 'DONE' && task.org_licence_id) {
      await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action: 'RENEWAL_TASK_DONE', entity: 'org_licence', entity_id: String(task.org_licence_id), detail: `Task ${id}` });
    }
    res.json({ id });
  });

  // Deleting is sensitive: managers only, with a two-step verified session.
  router.delete('/:id', requireRole(...MANAGERS), requireAal2(), async (req, res) => {
    const { user, db } = authOf(req);
    const id = idParam(req);
    const { data, error } = await db.from('task').delete().eq('task_id', id).select('task_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Not found');
    await audit(db, user, 'TASK_DELETED', id);
    res.status(204).end();
  });

  return router;
}
