import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createApp } from '../src/app.js';
import type { AuthContext, Role } from '../src/middleware/auth.js';
import type { AuthServices } from '../src/modules/auth/auth.service.js';

// Stand-in for Supabase: token "token-<ROLE>" signs in as that role; "token-google" is a valid
// identity with no BizGuard account yet; anything else is rejected.
function fakeDb(): SupabaseClient {
  const chain: Record<string, unknown> = {};
  for (const m of ['from', 'select', 'order', 'eq', 'maybeSingle', 'single', 'is', 'gt', 'insert', 'update', 'delete', 'rpc']) chain[m] = () => chain;
  chain.then = (resolve: (v: unknown) => void) => resolve({ data: [], error: null, count: 0 });
  return chain as unknown as SupabaseClient;
}

function makeServices(): AuthServices {
  return {
    resolveAuth: async (token) => {
      const role = token.startsWith('token-') ? (token.slice(6) as Role) : null;
      if (!role || role === ('google' as Role)) return null;
      const ctx: AuthContext = { user: { userId: 'u1', orgId: 1, role, name: 'Test', email: null }, db: fakeDb() };
      return ctx;
    },
    resolveIdentity: async (token) => (token === 'token-google' ? { userId: 'g1', email: 'g@example.com', name: 'G User' } : null),
    register: vi.fn(async () => ({ userId: 'new-user', orgId: 7, needsVerification: true })),
    verifyEmail: vi.fn(async (input) => (input.code === '123456' ? { access_token: 'v', refresh_token: 'r', expires_in: 3600 } : null)),
    resendCode: vi.fn(async () => undefined),
    verifyMfa: vi.fn(async (_token, input) => (input.code === '654321' ? { access_token: 'aal2', refresh_token: 'r', expires_in: 3600 } : null)),
    loginWithUsername: vi.fn(async (input) =>
      input.username === 'asha_t' && input.password === 'correct-horse-1'
        ? { access_token: 'a', refresh_token: 'r', expires_in: 3600 }
        : null),
    completeSignup: vi.fn(async () => ({ orgId: 9, username: 'g.user' })),
    previewInvite: vi.fn(async (token) => (token === GOOD_INVITE ? { orgName: 'Asha Textiles', role: 'CONSULTANT', inviterName: 'Asha', emailHint: 'ca•••@example.com' } : null)),
  };
}

const GOOD_INVITE = 'A'.repeat(43);

let services: AuthServices;
let app: ReturnType<typeof createApp>;
beforeEach(() => {
  services = makeServices();
  app = createApp({ services, webOrigin: 'http://localhost:5173' });
});

const validSignup = {
  fullName: 'Asha Patel', username: 'asha_t', email: 'Asha@Example.com', password: 'Textiles2026!',
  signupRole: 'owner', acceptTerms: true, acceptPrivacy: true,
};

describe('roles and sessions', () => {
  it('T2: requests without a valid token are refused', async () => {
    await request(app).get('/api/library/frameworks').expect(401);
    await request(app).get('/api/library/frameworks').set('Authorization', 'Bearer wrong').expect(401);
  });

  it('T4: an Employee opening the Admin library is refused', async () => {
    await request(app).get('/api/admin/rules').set('Authorization', 'Bearer token-EMPLOYEE').expect(403);
    await request(app).get('/api/admin/rules').set('Authorization', 'Bearer token-ADMIN').expect(200);
  });

  it('a Google identity without a BizGuard account is told to finish sign-up', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer token-google');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('SIGNUP_INCOMPLETE');
  });
});

describe('sign-up', () => {
  it('creates the account when everything is valid (email is normalised)', async () => {
    await request(app).post('/api/auth/register').send(validSignup).expect(201);
    expect(services.register).toHaveBeenCalledWith(expect.objectContaining({ email: 'asha@example.com', username: 'asha_t', marketingOptIn: false }));
  });

  it('refuses sign-up unless the Terms and Privacy Notice are accepted', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validSignup, acceptTerms: false, acceptPrivacy: undefined });
    expect(res.status).toBe(400);
    expect(res.body.fields.map((f: { field: string }) => f.field).sort()).toEqual(['acceptPrivacy', 'acceptTerms']);
    expect(services.register).not.toHaveBeenCalled();
  });

  it('rejects weak passwords and passwords containing the username', async () => {
    for (const password of ['short1', 'onlyletterslong', 'asha_t-2026-xyz']) {
      const res = await request(app).post('/api/auth/register').send({ ...validSignup, password });
      expect(res.status).toBe(400);
    }
    expect(services.register).not.toHaveBeenCalled();
  });

  it('rejects SQL-injection-style usernames before they reach the database', async () => {
    for (const username of ["admin' OR '1'='1", 'x; DROP TABLE app_user;--', '<script>', 'a', '_lead', 'ends.']) {
      const res = await request(app).post('/api/auth/register').send({ ...validSignup, username });
      expect(res.status, username).toBe(400);
    }
    expect(services.register).not.toHaveBeenCalled();
  });

  it('rejects unknown fields (e.g. trying to set a role or org)', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validSignup, role: 'ADMIN', org_id: 1 });
    expect(res.status).toBe(400);
    expect(services.register).not.toHaveBeenCalled();
  });

  it('finishing a Google sign-up needs a valid identity and consents', async () => {
    const body = { fullName: 'G User', signupRole: 'owner', acceptTerms: true, acceptPrivacy: true };
    await request(app).post('/api/auth/complete-signup').send(body).expect(401);
    await request(app).post('/api/auth/complete-signup').set('Authorization', 'Bearer token-google').send({ ...body, acceptTerms: false }).expect(400);
    await request(app).post('/api/auth/complete-signup').set('Authorization', 'Bearer token-google').send(body).expect(201);
  });
});

describe('username sign-in', () => {
  it('T1: correct username and password returns a session', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'Asha_T', password: 'correct-horse-1' });
    expect(res.status).toBe(200);
    expect(res.body.access_token).toBe('a');
  });

  it('gives the same answer for a wrong password and an unknown username', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ username: 'asha_t', password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ username: 'nobody_here', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('malformed or injection-style input gets the same generic answer', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: "' OR 1=1 --", password: 'x', extra: true });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/don't match/);
  });

  it('locks out repeated failed attempts for the same username', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      statuses.push((await request(app).post('/api/auth/login').send({ username: 'target_user', password: `guess${i}` })).status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('request hygiene', () => {
  it('broken JSON gets a plain 400, never a stack trace', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{"fullName": ');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at |stack|node_modules/);
  });

  it('oversized bodies are refused', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validSignup, fullName: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it('sends security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('email confirmation codes', () => {
  it('accepts the right 6-digit code and returns a session', async () => {
    const res = await request(app).post('/api/auth/verify-email').send({ email: 'Asha@Example.com', code: '123456' });
    expect(res.status).toBe(200);
    expect(services.verifyEmail).toHaveBeenCalledWith({ email: 'asha@example.com', code: '123456' });
  });

  it('rejects malformed codes without calling Supabase, with the same message as a wrong code', async () => {
    const malformed = await request(app).post('/api/auth/verify-email').send({ email: 'a@example.com', code: "1' OR 1" });
    const wrong = await request(app).post('/api/auth/verify-email').send({ email: 'b@example.com', code: '000000' });
    expect(malformed.status).toBe(400);
    expect(wrong.status).toBe(400);
    expect(malformed.body.error).toBe(wrong.body.error);
    expect(services.verifyEmail).toHaveBeenCalledTimes(1);
  });

  it('locks out guessing after 5 wrong codes for the same email', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await request(app).post('/api/auth/verify-email').send({ email: 'target@example.com', code: String(100000 + i) })).status);
    }
    expect(statuses.slice(0, 5)).toEqual([400, 400, 400, 400, 400]);
    expect(statuses[5]).toBe(429);
  });

  it('allows one resend every 30 seconds per address, with a reply that reveals nothing', async () => {
    const first = await request(app).post('/api/auth/resend-code').send({ email: 'asha@example.com' });
    const again = await request(app).post('/api/auth/resend-code').send({ email: 'asha@example.com' });
    const other = await request(app).post('/api/auth/resend-code').send({ email: 'nobody@example.com' });
    expect(first.status).toBe(200);
    expect(again.status).toBe(429);
    expect(other.status).toBe(200);
    expect(other.body).toEqual(first.body);
  });
});

describe('two-step verification', () => {
  const factorId = '6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

  it('needs a signed-in user', async () => {
    await request(app).post('/api/auth/mfa/verify').send({ factorId, code: '654321' }).expect(401);
  });

  it('returns an upgraded session for the right code', async () => {
    const res = await request(app).post('/api/auth/mfa/verify').set('Authorization', 'Bearer token-google').send({ factorId, code: '654321' });
    expect(res.status).toBe(200);
    expect(res.body.access_token).toBe('aal2');
  });

  it('locks out after 5 wrong codes', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await request(app).post('/api/auth/mfa/verify').set('Authorization', 'Bearer token-google').send({ factorId, code: String(200000 + i) })).status);
    }
    expect(statuses[5]).toBe(429);
  });
});

describe('invites and team roles', () => {
  const owner = { Authorization: 'Bearer token-OWNER' };

  it('only business owners can sign up without an invite', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validSignup, signupRole: 'consultant' });
    expect(res.status).toBe(400);
    expect(res.body.fields[0].field).toBe('signupRole');
    expect(services.register).not.toHaveBeenCalled();
    await request(app).post('/api/auth/register').send({ ...validSignup, signupRole: 'consultant', inviteToken: GOOD_INVITE }).expect(201);
  });

  it('Google users also need an invite to join as employee or consultant', async () => {
    const base = { fullName: 'G User', signupRole: 'employee', acceptTerms: true, acceptPrivacy: true };
    await request(app).post('/api/auth/complete-signup').set('Authorization', 'Bearer token-google').send(base).expect(400);
    await request(app).post('/api/auth/complete-signup').set('Authorization', 'Bearer token-google').send({ ...base, inviteToken: GOOD_INVITE }).expect(201);
  });

  it('invite preview gives one answer for malformed and unknown links', async () => {
    const ok = await request(app).post('/api/auth/invite/preview').send({ token: GOOD_INVITE });
    expect(ok.status).toBe(200);
    expect(ok.body.emailHint).toContain('•••');
    const bad = await request(app).post('/api/auth/invite/preview').send({ token: 'not-a-token' });
    const unknown = await request(app).post('/api/auth/invite/preview').send({ token: 'B'.repeat(43) });
    expect(bad.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(bad.body.error).toBe(unknown.body.error);
  });

  it('only owners can invite, and never as Owner or Admin', async () => {
    await request(app).post('/api/team/invites').set('Authorization', 'Bearer token-EMPLOYEE').send({ email: 'x@example.com', role: 'EMPLOYEE' }).expect(403);
    await request(app).post('/api/team/invites').set('Authorization', 'Bearer token-CONSULTANT').send({ email: 'x@example.com', role: 'EMPLOYEE' }).expect(403);
    await request(app).post('/api/team/invites').set(owner).send({ email: 'x@example.com', role: 'OWNER' }).expect(400);
    await request(app).post('/api/team/invites').set(owner).send({ email: 'x@example.com', role: 'ADMIN' }).expect(400);
    await request(app).post('/api/team/invites').set(owner).send({ email: 'x@example.com', role: 'CONSULTANT', org_id: 2 }).expect(400);
  });

  it('a new invite link carries a 43-character token after "#"', async () => {
    const res = await request(app).post('/api/team/invites').set(owner).send({ email: 'CA@Example.com', role: 'CONSULTANT' });
    expect(res.status).toBe(201);
    expect(res.body.inviteUrl).toMatch(/^http:\/\/localhost:5173\/join#t=[A-Za-z0-9_-]{43}$/);
  });

  it('CA membership: consultants submit, admins review, nobody else', async () => {
    await request(app).put('/api/team/ca-membership').set(owner).send({ membershipNo: '123456' }).expect(403);
    await request(app).put('/api/team/ca-membership').set('Authorization', 'Bearer token-CONSULTANT').send({ membershipNo: '12345' }).expect(400);
    await request(app).put('/api/team/ca-membership').set('Authorization', 'Bearer token-CONSULTANT').send({ membershipNo: '123456' }).expect(200);
    await request(app).get('/api/admin/ca-reviews').set(owner).expect(403);
    await request(app).get('/api/admin/ca-reviews').set('Authorization', 'Bearer token-ADMIN').expect(200);
    await request(app).post('/api/admin/ca-reviews/not-a-uuid').set('Authorization', 'Bearer token-ADMIN').send({ decision: 'verified' }).expect(404);
  });

  it('only owners remove people', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    await request(app).delete(`/api/team/members/${id}`).set('Authorization', 'Bearer token-COMPLIANCE_MANAGER').expect(403);
    await request(app).delete(`/api/team/members/${id}`).set(owner).expect(200);
  });
});
