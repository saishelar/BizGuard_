import { ChevronDown, LogOut, Menu, ShieldCheck, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { ROLE_LABEL } from '../lib/api'
import { PILLARS, visibleItems } from '../lib/pillars'
import { Logo } from './Brand'
import { Disclaimer } from './Disclaimer'
import { HeaderAlerts } from './HeaderAlerts'
import { useScrolled } from './hooks'


export function AppShell() {
  const { me, signOut } = useAuth()
  const scrolled = useScrolled()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [groupOpen, setGroupOpen] = useState<string | null>(null)
  const userRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setMenuOpen(false)
    setUserOpen(false)
    setGroupOpen(null)
  }, [location.pathname])

  useEffect(() => {
    if (!groupOpen) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !navRef.current?.contains(e.target as Node)) setGroupOpen(null)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [groupOpen])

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
    <div className="app lt">
      <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container nav-inner">
          <Logo to="/app" />
          <nav ref={navRef} className={`nav-links${menuOpen ? ' open' : ''}`} aria-label="Main">
            <NavLink to="/app" end>Overview</NavLink>
            {PILLARS.map((p) => {
              const items = visibleItems(p, user.role)
              const open = groupOpen === p.key
              const current = items.some((i) => i.to && location.pathname.startsWith(i.to))
              const Icon = p.icon
              return (
                <div key={p.key} className={`nav-group${open ? ' open' : ''}${current ? ' current' : ''}`}>
                  <button type="button" className="nav-group-btn" aria-expanded={open} aria-controls={`nav-${p.key}`} onClick={() => setGroupOpen(open ? null : p.key)}>
                    {p.label} <ChevronDown size={15} className="nav-group-chev" />
                  </button>
                  <div className="nav-group-pop" id={`nav-${p.key}`}>
                    <div className="nav-group-head"><Icon size={16} /> {p.title}</div>
                    {items.map((i) => i.to ? (
                      <NavLink key={i.label} to={i.to} end={false} className="nav-item">
                        <span className="nav-item-text">{i.label}<small>{i.sub}</small></span>
                      </NavLink>
                    ) : (
                      <span key={i.label} className="nav-item soon" aria-disabled="true">
                        <span className="nav-item-text">{i.label}<small>{i.sub}</small></span>
                        <span className="chip-soon">Soon</span>
                      </span>
                    ))}
                  </div>
                </div>
              )
            })}
            <span className="nav-mobile-only">
              {user.role !== 'ADMIN' && <NavLink to="/app/team">Team</NavLink>}
              <NavLink to="/app/security">Security</NavLink>
            </span>
          </nav>
          <div className="nav-right">
            {user.role !== 'ADMIN' && <HeaderAlerts />}
            {organization && <span className="org muted hide-md" style={{ fontSize: '0.9rem' }}>{organization.name}</span>}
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
                  {user.role !== 'ADMIN' && <Link role="menuitem" to="/app/team"><Users size={16} /> Team</Link>}
                  <Link role="menuitem" to="/app/security"><ShieldCheck size={16} /> Security</Link>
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
