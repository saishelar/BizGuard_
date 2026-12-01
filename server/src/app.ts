import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { requireAuth, type ResolveAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import type { RegisterOrganization } from './modules/auth/auth.service.js';
import { libraryRoutes } from './modules/library/library.routes.js';

export interface AppDeps {
  resolveAuth: ResolveAuth;
  registerOrganization: RegisterOrganization;
  webOrigin: string;
}

/**
 * Modular monolith: one Express app, one router per module.
 * Day-by-day modules still to add (see README): profile, applicability, documents/evidence,
 * readiness/gaps, tasks, dashboard.
 */
export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: deps.webOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes(deps.resolveAuth, deps.registerOrganization));

  // Everything below needs a signed-in user.
  const signedIn = requireAuth(deps.resolveAuth);
  app.use('/api/library', signedIn, libraryRoutes());
  app.use('/api/admin', signedIn, adminRoutes());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
