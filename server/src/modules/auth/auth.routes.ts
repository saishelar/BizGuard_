import { Router, type Request } from 'express';
import { PRIVACY_VERSION, TERMS_VERSION } from '../../legal.js';
import { authOf } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import type { Limiters } from '../../middleware/rateLimit.js';
import { completeSignupSchema, mfaVerifySchema, previewInviteSchema, registerSchema, resendCodeSchema, usernameLoginSchema, verifyEmailSchema } from './auth.schemas.js';
import { INVITE_INVALID, type AuthServices } from './auth.service.js';

const SIGN_IN_FAILED = "That username and password don't match. Try again, or reset your password.";
const CODE_FAILED = "That code is wrong or has expired. Check the latest email, or request a new code.";
const MFA_FAILED = "That code didn't work. Use the current 6-digit code from your authenticator app.";

function bearer(req: Request): string | null {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/**
 * Email sign-in happens in the browser with Supabase Auth. Username sign-in comes here: the
 * server finds the email for that username and signs in, so emails are never exposed.
 */
export function authRoutes(services: AuthServices, limit: Limiters) {
  const router = Router();

  router.get('/legal', (_req, res) => {
    res.json({ termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION });
  });

  // Step 1 of sign-up: the account. Consents are required and recorded with their versions.
  router.post('/register', limit.signup, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const result = await services.register(input);
    res.status(201).json(result);
  });

  router.post('/login', limit.loginIp, limit.login, async (req, res) => {
    const parsed = usernameLoginSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(401, SIGN_IN_FAILED);
    const tokens = await services.loginWithUsername(parsed.data);
    if (!tokens) throw new HttpError(401, SIGN_IN_FAILED);
    res.json(tokens);
  });

  // Confirm the email address with the code from the sign-up email (length set in Supabase).
  router.post('/verify-email', limit.otpVerifyIp, limit.otpVerify, async (req, res) => {
    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, CODE_FAILED);
    const tokens = await services.verifyEmail(parsed.data);
    if (!tokens) throw new HttpError(400, CODE_FAILED);
    res.json(tokens);
  });

  // Send a new code: once every 30 seconds and 5 times an hour per address. Same reply either way.
  router.post('/resend-code', limit.otpResend, limit.otpResendHourly, async (req, res) => {
    const parsed = resendCodeSchema.safeParse(req.body);
    if (parsed.success) await services.resendCode(parsed.data.email);
    res.json({ ok: true, message: "If that address is waiting for confirmation, we've sent a new code." });
  });

  // Two-step verification: check an authenticator-app code and return an upgraded (aal2) session.
  router.post('/mfa/verify', limit.mfaVerify, async (req, res) => {
    const token = bearer(req);
    const identity = token ? await services.resolveIdentity(token) : null;
    if (!token || !identity) throw new HttpError(401, 'Sign in required');
    const parsed = mfaVerifySchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, MFA_FAILED);
    const tokens = await services.verifyMfa(token, parsed.data);
    if (!tokens) throw new HttpError(400, MFA_FAILED);
    res.json(tokens);
  });

  // After Google sign-in: create the BizGuard account for an already-verified identity.
  router.post('/complete-signup', limit.signup, async (req, res) => {
    const token = bearer(req);
    const identity = token ? await services.resolveIdentity(token) : null;
    if (!identity) throw new HttpError(401, 'Sign in required');
    const input = completeSignupSchema.parse(req.body);
    const result = await services.completeSignup(identity, input);
    res.status(201).json(result);
  });

  // What is this invite link for? Same answer for malformed, unknown, used, revoked and expired links.
  // POST (not GET) so the token never lands in URLs or access logs. Rate-limited like sign-up.
  router.post('/invite/preview', limit.signup, async (req, res) => {
    const parsed = previewInviteSchema.safeParse(req.body);
    const preview = parsed.success ? await services.previewInvite(parsed.data.token) : null;
    if (!preview) throw new HttpError(404, INVITE_INVALID);
    res.json(preview);
  });

  // Who am I? 409 SIGNUP_INCOMPLETE means "signed in with Google but no BizGuard account yet".
  router.get('/me', async (req, res, next) => {
    const token = bearer(req);
    if (!token) throw new HttpError(401, 'Sign in required');
    const ctx = await services.resolveAuth(token);
    if (!ctx) {
      const identity = await services.resolveIdentity(token);
      if (identity) {
        res.status(409).json({ error: 'Finish setting up your account', code: 'SIGNUP_INCOMPLETE', name: identity.name, email: identity.email });
        return;
      }
      throw new HttpError(401, 'Session is invalid or has expired');
    }
    req.auth = ctx;
    next();
  }, async (req, res) => {
    const { user, db } = authOf(req);
    const [{ data: org }, { data: profile }] = await Promise.all([
      db.from('organization').select('org_id, name').eq('org_id', user.orgId).maybeSingle(),
      db.from('business_profile').select('onboarding_step, completed_at').eq('org_id', user.orgId).maybeSingle(),
    ]);
    res.json({
      user,
      organization: org,
      onboarding: { step: profile?.onboarding_step ?? 2, complete: Boolean(profile?.completed_at) },
    });
  });

  return router;
}
