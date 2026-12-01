import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ROLE_LABEL } from '../lib/api'
import { Disclaimer } from './Disclaimer'

export function AppShell() {
  const { me, signOut } = useAuth()
  if (!me) return null
  const { user, organization } = me

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">BizGuard</div>
        <nav aria-label="Main">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/library">Standards library</NavLink>
          {user.role === 'ADMIN' && <NavLink to="/admin">Rules library</NavLink>}
        </nav>
        <div className="who">
          <strong>{user.name}</strong>
          {ROLE_LABEL[user.role]}
          {organization && <>, {organization.name}</>}
          <div>
            <button className="btn btn-quiet" onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
      </aside>
      <main className="main">
        <Outlet />
        <Disclaimer />
      </main>
    </div>
  )
}
