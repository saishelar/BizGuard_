import { Link } from 'react-router-dom'

/** BizGuard logo A: lowercase "bizguard" in a rounded outline, like a "verified" stamp. */
export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="logo" aria-label="BizGuard home">
      <span className="logo-word">bizguard</span>
    </Link>
  )
}
