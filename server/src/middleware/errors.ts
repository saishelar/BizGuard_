import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, 'Not found'));
}

/**
 * True when the database or Supabase could not be reached at all (network failure, or PostgREST's
 * own "cannot connect to the database" codes). Those are outages, not bugs, so they answer 503.
 */
export function isServiceUnavailable(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { message?: unknown; details?: unknown; code?: unknown; cause?: unknown };
  if (typeof e.code === 'string' && /^PGRST00[0-3]$/.test(e.code)) return true;
  const text = [e.message, e.details, (e.cause as { code?: unknown } | undefined)?.code].filter((v) => typeof v === 'string').join(' ');
  return /fetch failed|ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT|socket hang up/i.test(text);
}

// Express recognises error handlers by their four parameters, so `_next` must stay.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Please correct the highlighted fields',
      fields: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
    return;
  }
  // Malformed or oversized request bodies: answer plainly, never with internals.
  const type = (err as { type?: string } | null)?.type;
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request could not be read.' });
    return;
  }
  if (type === 'entity.too.large') {
    res.status(413).json({ error: 'The request is too large.' });
    return;
  }
  if (err instanceof HttpError) {
    // `{ fields: [...] }` details are sent the same way as zod errors, so forms show them under the field.
    const fields = (err.details as { fields?: unknown } | undefined)?.fields;
    res.status(err.status).json({ error: err.message, ...(Array.isArray(fields) ? { fields } : err.details ? { details: err.details } : {}) });
    return;
  }
  if (isServiceUnavailable(err)) {
    console.error('Service unavailable:', err instanceof Error ? err.message : (err as { message?: string }).message);
    res.setHeader('Retry-After', '30');
    res.status(503).json({ error: 'BizGuard is temporarily unavailable. Please try again shortly.', code: 'SERVICE_UNAVAILABLE' });
    return;
  }
  // Log the error for us; the client only ever sees a generic message (no stack, SQL or IDs).
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
