import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createApp } from '../src/app.js';
import type { AuthContext, ResolveAuth, Role } from '../src/middleware/auth.js';

// A stand-in for Supabase: token "token-<ROLE>" signs in as that role; anything else is rejected.
// The fake db answers any query with an empty list, which is all the admin route needs here.
function fakeDb(): SupabaseClient {
  const chain: Record<string, unknown> = {};
  for (const m of ['from', 'select', 'order', 'eq']) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
  return chain as unknown as SupabaseClient;
}

const resolveAuth: ResolveAuth = async (token) => {
  const role = token.startsWith('token-') ? (token.slice(6) as Role) : null;
  if (!role) return null;
  const ctx: AuthContext = { user: { userId: 'u1', orgId: 1, role, name: 'Test', email: null }, db: fakeDb() };
  return ctx;
};

const register = vi.fn(async () => ({ userId: 'new-user', orgId: 7 }));
const app = createApp({ resolveAuth, registerOrganization: register, webOrigin: 'http://localhost:5173' });

describe('auth and roles', () => {
  it('health check needs no sign-in', async () => {
    await request(app).get('/api/health').expect(200, { status: 'ok' });
  });

  it('T2: a request without a valid token is refused', async () => {
    await request(app).get('/api/library/frameworks').expect(401);
    await request(app).get('/api/library/frameworks').set('Authorization', 'Bearer wrong').expect(401);
  });

  it('T4: an Employee opening the Admin library is refused', async () => {
    await request(app).get('/api/admin/rules').set('Authorization', 'Bearer token-EMPLOYEE').expect(403);
    await request(app).get('/api/admin/rules').set('Authorization', 'Bearer token-OWNER').expect(403);
  });

  it('an Admin can open the Admin library', async () => {
    await request(app).get('/api/admin/rules').set('Authorization', 'Bearer token-ADMIN').expect(200, []);
  });

  it('registration validates input before creating anything', async () => {
    const res = await request(app).post('/api/auth/register').send({ organizationName: 'X', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.fields.map((f: { field: string }) => f.field).sort()).toEqual(['email', 'name', 'organizationName', 'password']);
    expect(register).not.toHaveBeenCalled();
  });

  it('registration with valid input creates the organisation', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ organizationName: 'Demo Traders', name: 'Asha', email: 'Asha@Example.com', password: 'longenough' });
    expect(res.status).toBe(201);
    expect(register).toHaveBeenCalledWith({ organizationName: 'Demo Traders', name: 'Asha', email: 'asha@example.com', password: 'longenough' });
  });
});
