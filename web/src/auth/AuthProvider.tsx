import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, type Me } from '../lib/api'
import { supabase } from '../lib/supabase'
import { AuthContext, EmailNotConfirmedError, type AuthState, type PendingSignup } from './context'

/** One message for every failed sign-in, so nobody can tell which accounts exist. */
const SIGN_IN_FAILED = "That email or username and password don't match. Try again, or reset your password."

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [pendingSignup, setPendingSignup] = useState<PendingSignup | null>(null)
  const [needsMfa, setNeedsMfa] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadMe = useCallback(async (s: Session | null) => {
    setSession(s)
    if (!s) {
      setMe(null)
      setPendingSignup(null)
      setNeedsMfa(false)
      setLoading(false)
      return
    }
    // 2FA: if this account has a verified authenticator but the session hasn't used it yet,
    // stop here and ask for the code before loading anything.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      setNeedsMfa(true)
      setMe(null)
      setLoading(false)
      return
    }
    setNeedsMfa(false)
    try {
      setMe(await api<Me>('/auth/me'))
      setPendingSignup(null)
      setError(null)
    } catch (e) {
      setMe(null)
      if (e instanceof ApiError && e.code === 'SIGNUP_INCOMPLETE') {
        setPendingSignup({ name: (e.body?.name as string) ?? null, email: (e.body?.email as string) ?? null })
        setError(null)
      } else {
        setPendingSignup(null)
        setError(e instanceof Error ? e.message : 'Could not load your account')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadMe(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Token refreshes keep the same user; only reload the account when the user changes.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED' || event === 'MFA_CHALLENGE_VERIFIED') void loadMe(s)
      else setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadMe])

  const value = useMemo<AuthState>(
    () => ({
      session,
      me,
      pendingSignup,
      needsMfa,
      loading,
      error,
      signIn: async (identifier, password) => {
        const id = identifier.trim()
        if (id.includes('@')) {
          const email = id.toLowerCase()
          const { error: e } = await supabase.auth.signInWithPassword({ email, password })
          if (e?.code === 'email_not_confirmed') {
            await api('/auth/resend-code', { method: 'POST', body: JSON.stringify({ email }) }).catch(() => null)
            throw new EmailNotConfirmedError(email)
          }
          if (e) throw new Error(e.status === 429 ? 'Too many sign-in attempts. Please wait a few minutes.' : SIGN_IN_FAILED)
          return
        }
        try {
          const tokens = await api<{ access_token: string; refresh_token: string }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username: id.toLowerCase(), password }),
          })
          const { error: e } = await supabase.auth.setSession(tokens)
          if (e) throw new Error(SIGN_IN_FAILED)
        } catch (e) {
          if (e instanceof ApiError && e.status === 429) throw new Error(e.message)
          if (e instanceof ApiError && e.status === 0) throw new Error(e.message)
          throw new Error(SIGN_IN_FAILED)
        }
      },
      signInWithGoogle: async () => {
        const { error: e } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}/auth/callback` },
        })
        if (e) throw new Error('Google sign-in is not available right now. Please use email instead.')
      },
      signOut: async () => {
        await supabase.auth.signOut()
      },
      refresh: async () => {
        const { data } = await supabase.auth.getSession()
        await loadMe(data.session)
      },
      verifyMfa: async (code) => {
        const { data: factors } = await supabase.auth.mfa.listFactors()
        const factor = factors?.totp.find((f) => f.status === 'verified')
        if (!factor) throw new Error('No authenticator is set up for this account.')
        const tokens = await api<{ access_token: string; refresh_token: string }>('/auth/mfa/verify', {
          method: 'POST', body: JSON.stringify({ factorId: factor.id, code }),
        })
        const { data, error: e } = await supabase.auth.setSession(tokens)
        if (e) throw new Error('Could not finish signing in. Please try again.')
        await loadMe(data.session)
      },
    }),
    [session, me, pendingSignup, needsMfa, loading, error, loadMe],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
