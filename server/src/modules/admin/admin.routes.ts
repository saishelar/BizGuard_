import { Router } from 'express';
import { authOf, requireRole } from '../../middleware/auth.js';

/**
 * Admin area (UC4 / FR7). Everything here requires the ADMIN role.
 * Semester 1 adds CRUD for frameworks, requirements, rules and evidence types here.
 */
export function adminRoutes() {
  const router = Router();
  router.use(requireRole('ADMIN'));

  // Rules as stored, including inactive ones, for the library admin screen.
  router.get('/rules', async (req, res) => {
    const { db } = authOf(req);
    const { data, error } = await db
      .from('applicability_rule')
      .select('*, framework(code, name)')
      .order('rule_code');
    if (error) throw error;
    res.json(data);
  });

  return router;
}
