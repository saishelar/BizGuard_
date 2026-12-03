import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './errors.js';

export const ROLES = ['ADMIN', 'OWNER', 'COMPLIANCE_MANAGER', 'EMPLOYEE', 'CONSULTANT', 'AUDITOR'] as const;
export type Role = (typeof ROLES)[number];

export interface AuthUser {
  userId: string;
  orgId: number;
  role: Role;
  name: string;
  email: string | null;
  username?: string | null;
  /** Authenticator assurance level from the login token: aal2 means a second factor was used. */
  aal?: 'aal1' | 'aal2';
}

export interface AuthContext {
  user: AuthUser;
  /** Supabase client acting as this user: row-level security applies to every query. */
  db: SupabaseClient;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Turns a bearer token into a user, or null if the token is invalid or the user is inactive. */
export type ResolveAuth = (accessToken: string) => Promise<AuthContext | null>;

/** Rejects requests without a valid Supabase access token. */
export function requireAuth(resolve: ResolveAuth) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Sign in required');

    const ctx = await resolve(token);
    if (!ctx) throw new HttpError(401, 'Session is invalid or has expired');
    req.auth = ctx;
    next();
  };
}

/** Endpoint-level RBAC (FR2). Use after requireAuth. */
export function requireRole(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) throw new HttpError(401, 'Sign in required');
    if (!allowed.includes(req.auth.user.role)) throw new HttpError(403, 'You do not have access to this page');
    next();
  };
}

/** The signed-in context. Only call inside routes protected by requireAuth. */
export function authOf(req: Request): AuthContext {
  if (!req.auth) throw new HttpError(401, 'Sign in required');
  return req.auth;
}

/** Sensitive actions: only sessions that passed a second factor (2FA) may continue. */
export function requireAal2() {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) throw new HttpError(401, 'Sign in required');
    if (req.auth.user.aal !== 'aal2') throw new HttpError(403, 'Turn on two-step verification and confirm a code to do this.');
    next();
  };
}
