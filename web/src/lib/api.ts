import { supabase } from './supabase'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields: { field: string; message: string }[]
  readonly body: Record<string, unknown> | null

  constructor(status: number, message: string, body: Record<string, unknown> | null = null) {
    super(message)
    this.status = status
    this.body = body
    this.code = typeof body?.code === 'string' ? body.code : undefined
    this.fields = Array.isArray(body?.fields) ? (body!.fields as { field: string; message: string }[]) : []
  }
}

/** Calls the BizGuard API with the signed-in user's access token. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token

  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers, credentials: 'omit' })
  } catch {
    throw new ApiError(0, 'Cannot reach the BizGuard server. Check your connection and try again.')
  }

  const body = res.status === 204 ? null : await res.json().catch(() => null)
  // A signed-in call refused as unauthorised means the session ended (expired or revoked elsewhere).
  // Sign-in, code and invite endpoints under /auth/ answer 401 for wrong input, so they are left alone.
  if (res.status === 401 && token && !path.startsWith('/auth/')) {
    window.dispatchEvent(new CustomEvent('bizguard:session-expired'))
    void supabase.auth.signOut({ scope: 'local' })
  }
  if (!res.ok) throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`, body)
  return body as T
}

export type Role = 'ADMIN' | 'OWNER' | 'COMPLIANCE_MANAGER' | 'EMPLOYEE' | 'CONSULTANT' | 'AUDITOR'

export interface Me {
  user: { userId: string; orgId: number; role: Role; name: string; email: string | null; username?: string | null }
  organization: { org_id: number; name: string } | null
  onboarding: { step: number; complete: boolean }
}

export interface FrameworkSummary {
  framework_id: number
  code: string
  name: string
  category: string
  type: 'LEGAL' | 'VOLUNTARY' | 'CHECKLIST'
  description: string | null
  placeholder: boolean
  requirement: { count: number }[]
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  OWNER: 'Business owner',
  COMPLIANCE_MANAGER: 'Compliance manager',
  EMPLOYEE: 'Employee',
  CONSULTANT: 'CA / consultant',
  AUDITOR: 'Auditor',
}

/** Same rules as the server (server/src/modules/auth/auth.schemas.ts). */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/
