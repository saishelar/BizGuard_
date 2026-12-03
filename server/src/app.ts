import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { createLimiters } from './middleware/rateLimit.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { applicabilityRoutes } from './modules/applicability/applicability.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import type { AuthServices } from './modules/auth/auth.service.js';
import { lawRoutes } from './modules/laws/laws.routes.js';
import { evidenceRoutes } from './modules/evidence/evidence.routes.js';
import { libraryRoutes } from './modules/library/library.routes.js';
import { notificationRoutes } from './modules/notifications/notifications.routes.js';
import { taskRoutes } from './modules/tasks/tasks.routes.js';
import { licenceAdminRoutes, licenceRoutes } from './modules/licences/licences.routes.js';
import { schemeAdminRoutes, schemeRoutes } from './modules/schemes/schemes.routes.js';
import { profileRoutes } from './modules/profile/profile.routes.js';
import { caReviewRoutes, teamRoutes } from './modules/team/team.routes.js';

export interface AppDeps {
  services: AuthServices;
  webOrigin: string;
  /** Set when running behind a proxy (e.g. hosting), so rate limits see the real client IP. */
  trustProxy?: boolean | number;
}

/**
 * Modular monolith: one Express app, one router per module.
 * Security layers: helmet headers, a single allowed browser origin, a small JSON-only body
 * limit, rate limits, strict input schemas, user-token database access with row-level security.
 */
export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  if (deps.trustProxy !== undefined) app.set('trust proxy', deps.trustProxy);

  app.use(helmet({
    // The API only returns JSON, so it can forbid everything a page might load.
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  }));
  app.use(cors({ origin: deps.webOrigin, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }));
  app.use(express.json({ limit: '100kb', strict: true, type: 'application/json' }));
  const limit = createLimiters();
  app.use('/api', limit.api);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes(deps.services, limit));
  // Public reference content (DPDP pages work signed out).
  app.use('/api/laws', lawRoutes());

  // Everything below needs a signed-in user with a BizGuard account.
  const signedIn = requireAuth(deps.services.resolveAuth);
  app.use('/api/profile', signedIn, profileRoutes());
  app.use('/api/library', signedIn, libraryRoutes());
  app.use('/api/applicability', signedIn, applicabilityRoutes());
  app.use('/api/licences/admin', signedIn, licenceAdminRoutes());
  app.use('/api/licences', signedIn, licenceRoutes());
  app.use('/api/schemes/admin', signedIn, schemeAdminRoutes());
  app.use('/api/schemes', signedIn, schemeRoutes());
  app.use('/api/tasks', signedIn, taskRoutes());
  app.use('/api/evidence', signedIn, evidenceRoutes());
  app.use('/api/notifications', signedIn, notificationRoutes());
  app.use('/api/team', signedIn, teamRoutes(deps.webOrigin));
  app.use('/api/admin', signedIn, caReviewRoutes());
  app.use('/api/admin', signedIn, adminRoutes());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
