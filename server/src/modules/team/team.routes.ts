import { Router } from 'express';
import { inviteUrl, newInviteToken } from '../../lib/invites.js';
import { brandedEmail, mailerConfigured, sendMail } from '../../lib/mailer.js';
import { authOf, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { caMembershipSchema, caReviewSchema, createInviteSchema, uuidParam } from './team.schemas.js';

const MAX_PENDING_INVITES = 25;

/** Database errors raised on purpose by our SQL functions carry a readable message. */
function rpcError(error: { code?: string; message: string }): never {
  if (error.code === '42501') throw new HttpError(403, error.message);
  if (error.code === '22023') throw new HttpError(400, error.message);
  if (error.code === 'P0002') throw new HttpError(404, error.message);
  throw error;
}

/**
 * Team: who is in the business, owner invites, removing people, and CA verification.
 * Every query uses the signed-in user's own client, so row-level security applies:
 * owners manage invites for their own business only; removals and CA reviews go through
 * SQL functions that check the role (and 2FA, if enrolled) inside the database.
 */
export function teamRoutes(webOrigin: string) {
  const router = Router();

  router.get('/', async (req, res) => {
    const { user, db } = authOf(req);
    const { data: members, error } = await db
      .from('app_user')
      .select('user_id, name, username, role, ca_verification, created_at')
      .eq('org_id', user.orgId)
      .eq('active', true)
      .order('created_at');
    if (error) throw error;

    let invites: unknown[] = [];
    if (user.role === 'OWNER') {
      const { data, error: invError } = await db
        .from('invitation')
        .select('invite_id, email, role, created_at, expires_at')
        .is('accepted_at', null)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (invError) throw invError;
      invites = data ?? [];
    }
    const me = (members ?? []).find((m) => m.user_id === user.userId);
    res.json({ members: members ?? [], invites, me: { role: user.role, caVerification: me?.ca_verification ?? 'none' } });
  });

  // Owner invites someone by email. The link (with the token) is returned once and never stored.
  router.post('/invites', requireRole('OWNER'), async (req, res) => {
    const { user, db } = authOf(req);
    const input = createInviteSchema.parse(req.body);

    const { count, error: countError } = await db
      .from('invitation')
      .select('invite_id', { count: 'exact', head: true })
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString());
    if (countError) throw countError;
    if ((count ?? 0) >= MAX_PENDING_INVITES) throw new HttpError(429, 'Too many open invites. Revoke some before sending more.');

    // A new invite to the same address replaces the old one.
    await db.from('invitation').update({ revoked_at: new Date().toISOString() })
      .eq('email', input.email).is('accepted_at', null).is('revoked_at', null);

    const { token, hash } = newInviteToken();
    const { data, error } = await db
      .from('invitation')
      .insert({ org_id: user.orgId, email: input.email, role: input.role, token_hash: hash, invited_by: user.userId })
      .select('invite_id, email, role, created_at, expires_at')
      .single();
    if (error) {
      if (error.code === '42501') throw new HttpError(403, 'Confirm a two-step verification code first, then try again.');
      throw error;
    }
    await db.from('audit_log').insert({ org_id: user.orgId, user_id: user.userId, action: 'INVITE_SENT', entity: 'invitation', entity_id: data.invite_id });
    const link = inviteUrl(webOrigin, token);
    // With SMTP set up, the invite is emailed; otherwise the owner copies the link from the page.
    let emailed = false;
    if (mailerConfigured()) {
      const mail = brandedEmail({
        heading: `${user.name} invited you to BizGuard`,
        lines: [`You have been invited to join your business on BizGuard as ${String(data.role).toLowerCase().replace('_', ' ')}.`, 'The link works once and expires in 7 days. If you did not expect this, you can ignore this email.'],
        buttonText: 'Accept the invite', buttonUrl: link,
      });
      emailed = await sendMail({ to: data.email as string, subject: 'Your BizGuard invite', ...mail });
    }
    res.status(201).json({ invite: data, inviteUrl: link, emailed });
  });

  router.delete('/invites/:id', requireRole('OWNER'), async (req, res) => {
    const { db } = authOf(req);
    const id = uuidParam.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, 'Invite not found');
    const { data, error } = await db.from('invitation').update({ revoked_at: new Date().toISOString() })
      .eq('invite_id', id.data).is('accepted_at', null).is('revoked_at', null).select('invite_id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Invite not found');
    res.json({ ok: true });
  });

  router.delete('/members/:userId', requireRole('OWNER'), async (req, res) => {
    const { db } = authOf(req);
    const id = uuidParam.safeParse(req.params.userId);
    if (!id.success) throw new HttpError(404, 'That person is not on your team');
    const { error } = await db.rpc('deactivate_member', { p_user_id: id.data });
    if (error) rpcError(error);
    res.json({ ok: true });
  });

  // A consultant submits their ICAI membership number; an admin checks it before the badge shows.
  router.put('/ca-membership', requireRole('CONSULTANT'), async (req, res) => {
    const { db } = authOf(req);
    const input = caMembershipSchema.parse(req.body);
    const { error } = await db.rpc('submit_ca_membership', { p_membership_no: input.membershipNo });
    if (error) rpcError(error);
    res.json({ caVerification: 'pending' });
  });

  return router;
}

/** Admin side of CA verification, mounted under /api/admin. */
export function caReviewRoutes() {
  const router = Router();
  router.use(requireRole('ADMIN'));

  router.get('/ca-reviews', async (req, res) => {
    const { db } = authOf(req);
    const { data, error } = await db.rpc('pending_ca_reviews');
    if (error) rpcError(error);
    res.json(data ?? []);
  });

  router.post('/ca-reviews/:userId', async (req, res) => {
    const { db } = authOf(req);
    const id = uuidParam.safeParse(req.params.userId);
    if (!id.success) throw new HttpError(404, 'Not found');
    const { decision } = caReviewSchema.parse(req.body);
    const { error } = await db.rpc('review_ca_membership', { p_user_id: id.data, p_decision: decision });
    if (error) rpcError(error);
    res.json({ ok: true, decision });
  });

  return router;
}
