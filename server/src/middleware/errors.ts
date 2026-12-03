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
    res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
    return;
  }
  // Log the error for us; the client only ever sees a generic message (no stack, SQL or IDs).
  console.error(err instanceof Error ? `${err.name}: ${err.message}` : err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
