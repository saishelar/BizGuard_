import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { Logo } from './Brand'
import { useScrolled } from './hooks'

export function PublicNav() {
  const scrolled = useScrolled()
  const { me } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <header className={`nav${scrolled ? ' is-scrolled' : ''}`}>
      <div className="container nav-inner">
        <Logo />
        <nav className={`nav-links${open ? ' open' : ''}`} aria-label="Sections" onClick={() => setOpen(false)}>
          <a href="/#how">How it works</a>
          <a href="/#frameworks">Frameworks</a>
          <a href="/#security">Security</a>
        </nav>
        <div className="nav-right">
          {me ? (
            <Link className="btn btn-primary btn-sm" to="/app">Open BizGuard</Link>
          ) : (
            <>
              <Link className="btn btn-secondary btn-sm hide-sm" to="/sign-in">Sign in</Link>
              <Link className="btn btn-primary btn-sm" to="/register">Get started</Link>
            </>
          )}
          <button className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  )
}
