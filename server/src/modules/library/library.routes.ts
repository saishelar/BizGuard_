import { Router } from 'express';
import { authOf } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';

/** Read-only view of the shared rules library. Every signed-in role may read it. */
export function libraryRoutes() {
  const router = Router();

  router.get('/frameworks', async (req, res) => {
    const { db } = authOf(req);
    const { data, error } = await db
      .from('framework')
      .select('framework_id, code, name, category, type, description, placeholder, requirement(count)')
      .order('placeholder')
      .order('framework_id');
    if (error) throw error;
    res.json(data);
  });

  router.get('/frameworks/:code', async (req, res) => {
    const { db } = authOf(req);
    const { data, error } = await db
      .from('framework')
      .select(`framework_id, code, name, category, type, description, placeholder,
               requirement(requirement_id, code, title, summary, weight, version, status, source_url, last_verified,
                           evidence_type(evidence_type_id, name, description))`)
      .eq('code', req.params.code.toUpperCase())
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Framework not found');
    res.json(data);
  });

  return router;
}
