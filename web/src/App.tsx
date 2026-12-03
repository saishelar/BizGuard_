import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth, RequireRole } from './auth/guards'
import { AppShell } from './components/AppShell'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ErrorScreen, ERRORS } from './components/ErrorScreen'
import { Feedback } from './components/Feedback'
import { PublicError } from './components/PublicError'
import { AdminRules } from './pages/AdminRules'
import { Applicability } from './pages/Applicability'
import { AuthCallback, CompleteSignup, ForgotPassword, ResetPassword } from './pages/AuthFlows'
import { CertInLatest, CertInVersion, DpdpLatest, DpdpVersion } from './pages/dpdp/DpdpPages'
import { Join } from './pages/Join'
import { Library } from './pages/Library'
import { Evidence } from './pages/Evidence'
import { LicenceAdmin } from './pages/licences/LicenceAdmin'
import { LicenceBoard } from './pages/licences/LicenceBoard'
import { LicencePlanner } from './pages/licences/LicencePlanner'
import { LicenceReport } from './pages/licences/LicenceReport'
import { Tasks } from './pages/Tasks'
import { LicenceCalendar } from './pages/licences/LicenceCalendar'
import { LicenceDetail } from './pages/licences/LicenceDetail'
import { LicenceNeeds } from './pages/licences/LicenceNeeds'
import { LicenceRegister } from './pages/licences/LicenceRegister'
import { LicencesHome } from './pages/licences/LicencesHome'
import { LicenceSetup } from './pages/licences/LicenceSetup'
import { SchemeDetail } from './pages/schemes/SchemeDetail'
import { SchemeQuiz } from './pages/schemes/SchemeQuiz'
import { SchemeStates } from './pages/schemes/SchemeStates'
import { SchemeTracker } from './pages/schemes/SchemeTracker'
import { SchemesHome } from './pages/schemes/SchemesHome'
import { Privacy, Terms } from './pages/legal'
import { Onboarding } from './pages/Onboarding'
import { Team } from './pages/Team'
import { SecurityPage, VerifyTwoFactor } from './pages/TwoFactor'
import { Overview } from './pages/Overview'
import { Register } from './pages/Register'
import { SignIn } from './pages/SignIn'

// Dev-only gallery of every error page, toast and dialog (/states). Never part of the production build.
const FeedbackStates = import.meta.env.DEV ? lazy(() => import('./pages/dev/FeedbackStates')) : null

// The landing page carries the 3D code (three.js), so it loads on its own and never ships with the app screens.
const Landing = lazy(() => import('./landing/Landing'))

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Feedback />
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Suspense fallback={<div style={{ minHeight: '100vh', background: '#d8ffe5' }} />}><Landing /></Suspense>} />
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
          <Route path="/dpdp" element={<DpdpLatest />} />
          <Route path="/dpdp/:slug" element={<DpdpVersion />} />
          <Route path="/cert-in" element={<CertInLatest />} />
          <Route path="/cert-in/:slug" element={<CertInVersion />} />
          {/* Onboarding uses the light theme and sits outside the app frame. */}
          <Route path="/app/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
          <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route index element={<Overview />} />
            <Route path="applicability" element={<Applicability />} />
            <Route path="library" element={<Library />} />
            <Route path="team" element={<Team />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="licences" element={<LicencesHome />} />
            <Route path="licences/setup" element={<LicenceSetup />} />
            <Route path="licences/needs" element={<LicenceNeeds />} />
            <Route path="licences/register" element={<LicenceRegister />} />
            <Route path="licences/calendar" element={<LicenceCalendar />} />
            <Route path="licences/r/:code" element={<LicenceDetail />} />
            <Route path="licences/board" element={<LicenceBoard />} />
            <Route path="licences/planner" element={<LicencePlanner />} />
            <Route path="licences/report" element={<LicenceReport />} />
            <Route path="schemes" element={<SchemesHome />} />
            <Route path="schemes/states" element={<SchemeStates />} />
            <Route path="schemes/states/:code" element={<SchemeStates />} />
            <Route path="schemes/s/:code" element={<SchemeDetail />} />
            <Route path="schemes/quiz" element={<SchemeQuiz />} />
            <Route path="schemes/tracker" element={<SchemeTracker />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="evidence" element={<Evidence />} />
            <Route path="admin" element={<RequireRole roles={['ADMIN']}><AdminRules /></RequireRole>} />
            <Route path="admin/licences" element={<RequireRole roles={['ADMIN']}><LicenceAdmin /></RequireRole>} />
            <Route path="*" element={<ErrorScreen config={ERRORS['404']} />} />
          </Route>
          {FeedbackStates && <Route path="/states/*" element={<Suspense fallback={null}><FeedbackStates /></Suspense>} />}
          <Route path="*" element={<PublicError config={ERRORS['404']} />} />
        </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  )
}
