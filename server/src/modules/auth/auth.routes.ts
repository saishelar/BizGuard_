import { Router } from 'express';
import { authOf, requireAuth, type ResolveAuth } from '../../middleware/auth.js';
import { registerSchema, type RegisterOrganization } from './auth.service.js';

/**
 * Sign-in itself happens in the browser with supabase.auth.signInWithPassword; the web app then
 * sends the access token as "Authorization: Bearer <token>" on every API call.
 */
export function authRoutes(resolveAuth: ResolveAuth, register: RegisterOrganization) {
  const router = Router();

  // UC1: register a business and its owner account.
  router.post('/register', async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await register(input);
    res.status(201).json(result);
  });

  // Who am I? Used by the web app after sign-in to learn the role and organisation.
  router.get('/me', requireAuth(resolveAuth), async (req, res) => {
    const { user, db } = authOf(req);
    const { data: org } = await db.from('organization').select('org_id, name').eq('org_id', user.orgId).maybeSingle();
    res.json({ user, organization: org });
  });

  return router;
}
