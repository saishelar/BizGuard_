import type { Request } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const message = (what: string) => ({ error: `Too many ${what} attempts. Please wait a few minutes and try again.` });
const common = { standardHeaders: 'draft-8' as const, legacyHeaders: false };

/**
 * Brute-force protection, one set per app instance. Sign-in is limited per IP and per username
 * together (so one attacker cannot hammer one account) and per IP overall (so one network
 * cannot spray many accounts).
 */
export function createLimiters() {
  const login = rateLimit({
    ...common,
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    keyGenerator: (req: Request) => {
      const user = typeof req.body?.username === 'string' ? req.body.username.toLowerCase().slice(0, 40) : '';
      return `${ipKeyGenerator(req.ip ?? '')}:${user}`;
    },
    message: message('sign-in'),
  });

  const loginIp = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 30, message: message('sign-in') });
  const signup = rateLimit({ ...common, windowMs: 60 * 60 * 1000, limit: 10, message: message('sign-up') });
  /** General ceiling for the whole API. */
  const api = rateLimit({ ...common, windowMs: 60 * 1000, limit: 300, message: { error: 'Too many requests. Please slow down.' } });

  // One-time codes. Keys combine the email (or user) with the IP so one attacker cannot guess
  // codes for an account, and one network cannot spray many accounts.
  const bodyEmail = (req: Request) => (typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '')
  const otpVerify = rateLimit({
    ...common, windowMs: 10 * 60 * 1000, limit: 5,
    keyGenerator: (req: Request) => `${ipKeyGenerator(req.ip ?? '')}:${bodyEmail(req)}`,
    message: { error: 'Too many wrong codes. Please wait 10 minutes, then request a new code.' },
  });
  const otpVerifyIp = rateLimit({ ...common, windowMs: 10 * 60 * 1000, limit: 30, message: { error: 'Too many attempts. Please wait a few minutes.' } });
  const otpResend = rateLimit({
    ...common, windowMs: 30 * 1000, limit: 1, keyGenerator: (req: Request) => `cooldown:${bodyEmail(req) || ipKeyGenerator(req.ip ?? '')}`,
    message: { error: 'Please wait 30 seconds before asking for another code.' },
  });
  const otpResendHourly = rateLimit({
    ...common, windowMs: 60 * 60 * 1000, limit: 5, keyGenerator: (req: Request) => `hour:${bodyEmail(req) || ipKeyGenerator(req.ip ?? '')}`,
    message: { error: 'Too many codes requested. Please try again in an hour.' },
  });
  const mfaVerify = rateLimit({
    ...common, windowMs: 5 * 60 * 1000, limit: 5,
    keyGenerator: (req: Request) => `${ipKeyGenerator(req.ip ?? '')}:${typeof req.body?.factorId === 'string' ? req.body.factorId.slice(0, 40) : ''}`,
    message: { error: 'Too many wrong codes. Please wait 5 minutes and try again.' },
  });

  return { login, loginIp, signup, api, otpVerify, otpVerifyIp, otpResend, otpResendHourly, mfaVerify };
}

export type Limiters = ReturnType<typeof createLimiters>;
