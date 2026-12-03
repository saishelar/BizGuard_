import { ChevronDown, LogOut, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ROLE_LABEL } from '../lib/api'
import { Logo } from './Brand'
import { Disclaimer } from './Disclaimer'
import { useScrolled } from './hooks'

/** Screens on the demo plan that are not built yet show greyed out with a "Soon" chip. */
const SOON = ['Profile', 'Evidence', 'Tasks', 'Schemes']

export function AppShell() {
  const { me, signOut } = useAuth()
  const scrolled = useScrolled()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const userRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMenuOpen(false)
    setUserOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!userOpen) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !userRef.current?.contains(e.target as Node)) setUserOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [userOpen])

  if (!me) return null
  const { user, organization } = me
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="app">
      <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container nav-inner">
          <Logo to="/app" />
          <nav className={`nav-links${menuOpen ? ' open' : ''}`} aria-label="Main">
            <NavLink to="/app" end>Overview</NavLink>
            <NavLink to="/app/library">Frameworks</NavLink>
            {user.role !== 'ADMIN' && <NavLink to="/app/team">Team</NavLink>}
            <NavLink to="/app/security">Security</NavLink>
            {user.role === 'ADMIN' && <NavLink to="/app/admin">Rules library</NavLink>}
            {SOON.map((s) => (
              <span key={s} className="soon" aria-disabled="true">{s} <span className="chip-soon">Soon</span></span>
            ))}
          </nav>
          <div className="nav-right">
            {organization && <span className="org muted" style={{ fontSize: '0.9rem' }}>{organization.name}</span>}
            <div className="user-menu" ref={userRef}>
              <button aria-haspopup="menu" aria-expanded={userOpen} onClick={() => setUserOpen(!userOpen)}>
                <span className="avatar">{initials}</span>
                <span className="hide-sm">{user.name.split(' ')[0]}</span>
                <ChevronDown size={16} />
              </button>
              {userOpen && (
                <div className="user-pop" role="menu">
                  <div className="who">
                    <strong>{user.name}</strong>
                    {ROLE_LABEL[user.role]}{organization && <> · {organization.name}</>}
                    {user.email && <div>{user.email}</div>}
                  </div>
                  <button role="menuitem" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button>
                </div>
              )}
            </div>
            <button className="menu-btn" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>
      <main className="app-main">
        <div className="container">
          <Outlet />
        </div>
      </main>
      <footer className="app-footer">
        <div className="container"><Disclaimer /></div>
      </footer>
    </div>
  )
}
