import { createHash, randomBytes } from 'node:crypto';

/** A new invite token (shown once, in the link) and the hash that is stored instead of it. */
export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashInviteToken(token) };
}

export const hashInviteToken = (token: string) => createHash('sha256').update(token, 'utf8').digest('hex');

/** "asha.patel@example.com" -> "as•••@example.com", so a forwarded link reveals little. */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 2)}${'•'.repeat(3)}@${domain}`;
}

/** The link the owner shares. The token sits after "#", so it never reaches server logs or referrers. */
export const inviteUrl = (webOrigin: string, token: string) => `${webOrigin.replace(/\/$/, '')}/join#t=${token}`;
