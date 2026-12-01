import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Me } from '../lib/api'

export interface AuthState {
  session: Session | null
  me: Me | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
