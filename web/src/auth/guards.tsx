import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ErrorScreen, ERRORS } from '../components/ErrorScreen'
import type { Role } from '../lib/api'
import { useAuth } from './context'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, me, loading, error, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <div className="page-status" aria-busy="true">Loading your workspace…</div>
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  if (!me) {
    return (
      <div className="page-status">
        <p>{error ?? 'Your account is not linked to a business yet.'}</p>
        <button className="btn btn-secondary" onClick={() => void signOut()}>Sign out</button>
      </div>
    )
  }
  return <>{children}</>
}

/** Hides a page from roles that may not use it. The API enforces the same rule. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { me } = useAuth()
  if (!me || !roles.includes(me.user.role)) return <ErrorScreen config={ERRORS['403']} />
  return <>{children}</>
}
