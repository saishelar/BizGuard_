import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ErrorScreen, ERRORS } from '../components/ErrorScreen'
import type { Role } from '../lib/api'
import { useAuth } from './context'
import { LoadingScreen } from '../components/LoadingScreen'

const CAN_EDIT_PROFILE: Role[] = ['OWNER', 'COMPLIANCE_MANAGER']

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, me, pendingSignup, needsMfa, loading, error, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  if (needsMfa) return <Navigate to="/verify-2fa" replace state={{ from: location.pathname }} />
  if (pendingSignup) return <Navigate to="/complete-signup" replace />
  if (!me) {
    return (
      <LoadingScreen label="We couldn't open your workspace" sub={error ?? 'Your account is not linked to a business yet.'}>
        <button className="btn btn-secondary" onClick={() => void signOut()}>Sign out</button>
      </LoadingScreen>
    )
  }
  // Owners finish the business profile first; everything else depends on it.
  const onOnboarding = location.pathname.startsWith('/app/onboarding')
  if (!me.onboarding.complete && CAN_EDIT_PROFILE.includes(me.user.role) && !onOnboarding) {
    return <Navigate to="/app/onboarding" replace />
  }
  return <>{children}</>
}

/** Hides a page from roles that may not use it. The API enforces the same rule. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { me } = useAuth()
  if (!me || !roles.includes(me.user.role)) return <ErrorScreen config={ERRORS['403']} />
  return <>{children}</>
}
