import { Router } from 'express';
import { z } from 'zod';
import { authOf } from '../../middleware/auth.js';

const readSchema = z.union([
  z.object({ ids: z.array(z.number().int().positive()).min(1).max(100) }).strict(),
  z.object({ all: z.literal(true) }).strict(),
]);

/** In-app notifications: renewal reminders, expiries and "what changed" alerts for this organisation. */
export function notificationRoutes() {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const [list, reads] = await Promise.all([
      db.from('notification').select('notification_id, kind, title, body, link, severity, created_at').eq('org_id', user.orgId).order('created_at', { ascending: false }).limit(40),
      db.from('notification_read').select('notification_id').eq('user_id', user.userId),
    ]);
    if (list.error) throw list.error;
    if (reads.error) throw reads.error;
    const read = new Set((reads.data ?? []).map((r) => r.notification_id as number));
    const items = (list.data ?? []).map((n) => ({
      id: n.notification_id, kind: n.kind, title: n.title, body: n.body, link: n.link, severity: n.severity, createdAt: n.created_at, read: read.has(n.notification_id as number),
    }));
    res.json({ items, unread: items.filter((i) => !i.read).length });
  });

  router.post('/read', async (req, res) => {
    const { user, db } = authOf(req);
    const v = readSchema.parse(req.body);
    let ids: number[];
    if ('all' in v) {
      const { data, error } = await db.from('notification').select('notification_id').eq('org_id', user.orgId).limit(200);
      if (error) throw error;
      ids = (data ?? []).map((n) => n.notification_id as number);
    } else ids = v.ids;
    if (ids.length) {
      const { error } = await db.from('notification_read').upsert(ids.map((id) => ({ notification_id: id, user_id: user.userId })), { onConflict: 'notification_id,user_id', ignoreDuplicates: true });
      if (error) throw error;
    }
    res.json({ ok: true });
  });

  return router;
}
