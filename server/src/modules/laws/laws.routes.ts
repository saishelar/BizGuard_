import { Router } from 'express';
import { z } from 'zod';
import { anonClient } from '../../lib/supabase.js';
import { HttpError } from '../../middleware/errors.js';

const codeParam = z.string().regex(/^[A-Za-z0-9_-]{2,20}$/).transform((c) => c.toUpperCase());

/**
 * Public, read-only law library: every version of a law (Act, draft rules, final rules, orders),
 * its sections and rules with links to the version each replaced, and a timeline. Readable signed
 * out (the public DPDP pages), through the anon role, so row-level security still decides access.
 */
export function lawRoutes() {
  const router = Router();

  router.get('/:code', async (req, res) => {
    const code = codeParam.safeParse(req.params.code);
    if (!code.success) throw new HttpError(404, 'Law not found');
    const db = anonClient();
    const { data: instruments, error } = await db
      .from('law_instrument')
      .select('instrument_id, slug, kind, title, short_title, gazette_ref, issued_on, status, is_current, summary, what_changed, source_url, replaces_slug, sort')
      .eq('framework_code', code.data)
      .order('sort');
    if (error) throw error;
    if (!instruments?.length) throw new HttpError(404, 'Law not found');

    const [provisions, events] = await Promise.all([
      db.from('law_provision')
        .select('provision_id, instrument_id, ref, label, title, chapter, topic, applies_to, summary, msme_note, starts, effective_on, change_type, change_note, previous_provision_id, status, last_verified, sort')
        .in('instrument_id', instruments.map((i) => i.instrument_id))
        .order('sort'),
      db.from('law_event')
        .select('event_id, happened_on, title, detail, instrument_slug, verified')
        .eq('framework_code', code.data)
        .order('happened_on'),
    ]);
    if (provisions.error) throw provisions.error;
    if (events.error) throw events.error;

    // Shared reference content: safe for browsers and proxies to cache briefly.
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ code: code.data, instruments, provisions: provisions.data ?? [], events: events.data ?? [] });
  });

  return router;
}
