import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Me } from '../lib/api'
import { supabase } from '../lib/supabase'
import { AuthContext, type AuthState } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadMe = useCallback(async (s: Session | null) => {
    setSession(s)
    if (!s) {
      setMe(null)
      setLoading(false)
      return
    }
    try {
      setMe(await api<Me>('/auth/me'))
      setError(null)
    } catch (e) {
      setMe(null)
      setError(e instanceof Error ? e.message : 'Could not load your account')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadMe(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Token refreshes keep the same user; only reload the profile when the user changes.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') void loadMe(s)
      else setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadMe])

  const value = useMemo<AuthState>(
    () => ({
      session,
      me,
      loading,
      error,
      signIn: async (email, password) => {
        const { error: e } = await supabase.auth.signInWithPassword({ email, password })
        if (e) throw new Error(e.message === 'Invalid login credentials' ? 'Email or password is incorrect' : e.message)
      },
      signOut: async () => {
        await supabase.auth.signOut()
      },
    }),
    [session, me, loading, error],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
