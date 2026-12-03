import { describe, expect, it } from 'vitest';
import { mfaVerifySchema, verifyEmailSchema } from '../src/modules/auth/auth.schemas.js';

const email = 'owner@example.com';
const factorId = '0b9c8a4e-6c1f-4d7e-9a55-2f4f3d1b7c10';

describe('one-time code lengths', () => {
  it('accepts email codes of 6 to 10 digits (Supabase "Email OTP Length"; this project uses 8)', () => {
    for (const code of ['123456', '12345678', '1234567890']) expect(verifyEmailSchema.safeParse({ email, code }).success).toBe(true);
  });
  it('refuses email codes that are too short, too long or not digits', () => {
    for (const code of ['12345', '12345678901', '1234abcd', '']) expect(verifyEmailSchema.safeParse({ email, code }).success).toBe(false);
  });
  it('keeps authenticator (TOTP) codes at exactly 6 digits', () => {
    expect(mfaVerifySchema.safeParse({ factorId, code: '123456' }).success).toBe(true);
    expect(mfaVerifySchema.safeParse({ factorId, code: '12345678' }).success).toBe(false);
  });
});
