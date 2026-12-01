import { supabase } from './supabase'

export class ApiError extends Error {
  readonly status: number
  readonly fields: { field: string; message: string }[]

  constructor(status: number, message: string, fields: { field: string; message: string }[] = []) {
    super(message)
    this.status = status
    this.fields = fields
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
    res = await fetch(`/api${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Cannot reach the BizGuard API. Check that the server is running on port 4000.')
  }

  const body = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`, body?.fields)
  return body as T
}

export type Role = 'ADMIN' | 'OWNER' | 'COMPLIANCE_MANAGER' | 'EMPLOYEE'

export interface Me {
  user: { userId: string; orgId: number; role: Role; name: string; email: string | null }
  organization: { org_id: number; name: string } | null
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
}
