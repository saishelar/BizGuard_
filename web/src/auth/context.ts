import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Me } from '../lib/api'

export interface PendingSignup {
  name: string | null
  email: string | null
}

export interface AuthState {
  session: Session | null
  me: Me | null
  /** Signed in (e.g. with Google) but the BizGuard account is not set up yet. */
  pendingSignup: PendingSignup | null
  /** Signed in with a password (or Google) but 2FA is on: the 6-digit code is still needed. */
  needsMfa: boolean
  loading: boolean
  error: string | null
  /** Email or username. */
  signIn: (identifier: string, password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
  /** Check an authenticator-app code; upgrades the session to aal2. */
  verifyMfa: (code: string) => Promise<void>
}

/** Thrown by signIn when the password was right but the email is not confirmed yet. */
export class EmailNotConfirmedError extends Error {
  readonly email: string
  constructor(email: string) {
    super('Please confirm your email first. We have sent you a new code.')
    this.email = email
  }
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
