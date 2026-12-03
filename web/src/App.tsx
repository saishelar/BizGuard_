import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth, RequireRole } from './auth/guards'
import { AppShell } from './components/AppShell'
import { ErrorScreen, ERRORS } from './components/ErrorScreen'
import { PublicNav } from './components/PublicNav'
import { AdminRules } from './pages/AdminRules'
import { AuthCallback, CompleteSignup, ForgotPassword, ResetPassword } from './pages/AuthFlows'
import { Join } from './pages/Join'
import { Library } from './pages/Library'
import { Privacy, Terms } from './pages/legal'
import { Onboarding } from './pages/Onboarding'
import { Team } from './pages/Team'
import { SecurityPage, VerifyTwoFactor } from './pages/TwoFactor'
import { Overview } from './pages/Overview'
import { Register } from './pages/Register'
import { SignIn } from './pages/SignIn'

// The landing page carries the 3D code (three.js), so it loads on its own and never ships with the app screens.
const Landing = lazy(() => import('./landing/Landing'))

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Suspense fallback={<div style={{ minHeight: '100vh', background: '#EAF8F1' }} />}><Landing /></Suspense>} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/join" element={<Join />} />
          <Route path="/complete-signup" element={<CompleteSignup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-2fa" element={<VerifyTwoFactor />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          {/* Onboarding uses the light theme and sits outside the app frame. */}
          <Route path="/app/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
          <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route index element={<Overview />} />
            <Route path="library" element={<Library />} />
            <Route path="team" element={<Team />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="admin" element={<RequireRole roles={['ADMIN']}><AdminRules /></RequireRole>} />
            <Route path="*" element={<ErrorScreen config={ERRORS['404']} />} />
          </Route>
          <Route path="*" element={<><PublicNav /><ErrorScreen config={ERRORS['404']} /></>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
