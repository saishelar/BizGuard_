import { api, ROLE_LABEL, type Role } from './api'

/** What an invite link is for, as returned by POST /api/auth/invite/preview. */
export interface InvitePreview { orgName: string; role: Role; inviterName: string | null; emailHint: string }

export interface PendingInvite { token: string; preview: InvitePreview }

const KEY = 'bizguard.invite'
const TOKEN = /^[A-Za-z0-9_-]{43}$/

/** The token from a /join#t=... link. It sits in the hash so it never reaches server logs. */
export function tokenFromHash(hash: string): string | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('t')
  return t && TOKEN.test(t) ? t : null
}

export const previewInvite = (token: string) =>
  api<InvitePreview>('/auth/invite/preview', { method: 'POST', body: JSON.stringify({ token }) })

/**
 * Kept for this tab only (sessionStorage), so it survives the Google redirect and the
 * register page, and is gone when the tab closes. Cleared as soon as the account is made.
 */
export function savePendingInvite(invite: PendingInvite) {
  sessionStorage.setItem(KEY, JSON.stringify(invite))
}

export function pendingInvite(): PendingInvite | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as PendingInvite | null
    return v && TOKEN.test(v.token) && v.preview?.orgName ? v : null
  } catch {
    return null
  }
}

export function clearPendingInvite() {
  sessionStorage.removeItem(KEY)
}

/** The sign-up form still sends a role; with an invite the server uses the invite's role. */
export const signupRoleFor = (role: Role) => (role === 'CONSULTANT' ? 'consultant' : 'employee')

export const roleLabel = (role: Role) => ROLE_LABEL[role] ?? role
