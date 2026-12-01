import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth, RequireRole } from './auth/guards'
import { AppShell } from './components/AppShell'
import { AdminRules } from './pages/AdminRules'
import { Library } from './pages/Library'
import { Overview } from './pages/Overview'
import { Register } from './pages/Register'
import { SignIn } from './pages/SignIn'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/register" element={<Register />} />
          <Route element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route index element={<Overview />} />
            <Route path="library" element={<Library />} />
            <Route path="admin" element={<RequireRole roles={['ADMIN']}><AdminRules /></RequireRole>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
