import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Logo A in the landing page style: lowercase "bizguard" in a rounded mint outline. */
export function LightLogo({ to = '/' }: { to?: string }) {
  return <Link to={to} className="lt-logo" aria-label="BizGuard home">bizguard</Link>
}

/** Light top bar used by legal pages and onboarding. */
export function LightBar({ children }: { children?: ReactNode }) {
  return (
    <header className="lt-bar">
      <div className="lt-bar-inner">
        <LightLogo />
        <nav aria-label="Site">{children}</nav>
      </div>
    </header>
  )
}

/** A soft botanical frame drawn in SVG (no photos), in the landing mint and purple. */
export function Leaves({ className = 'ed-leaves' }: { className?: string }) {
  const leaf = 'M0 0 C 40 -60 120 -70 170 -10 C 120 30 50 40 0 0 Z'
  return (
    <svg className={className} viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="leafA" x1="0" x2="1"><stop offset="0" stopColor="#2a996f" /><stop offset="1" stopColor="#65fba8" /></linearGradient>
        <linearGradient id="leafB" x1="0" x2="1"><stop offset="0" stopColor="#1d6b4b" /><stop offset="1" stopColor="#4de192" /></linearGradient>
        <radialGradient id="bloom"><stop offset="0" stopColor="#fbf7ff" /><stop offset="0.7" stopColor="#e9dcf3" /><stop offset="1" stopColor="#c9b0dc" /></radialGradient>
      </defs>
      <g className="sway s1" transform="translate(40 640) rotate(-35)"><path d={leaf} fill="url(#leafA)" /><path d="M0 0 C 60 -18 120 -16 170 -10" stroke="#d8ffe5" strokeWidth="2" fill="none" opacity="0.6" /></g>
      <g className="sway s2" transform="translate(-10 420) rotate(10) scale(0.8)"><path d={leaf} fill="url(#leafB)" /></g>
      <g className="sway s3" transform="translate(1180 260) rotate(200) scale(1.1)"><path d={leaf} fill="url(#leafA)" /><path d="M0 0 C 60 -18 120 -16 170 -10" stroke="#d8ffe5" strokeWidth="2" fill="none" opacity="0.6" /></g>
      <g className="sway s1" transform="translate(1200 620) rotate(160) scale(0.9)"><path d={leaf} fill="url(#leafB)" /></g>
      <g className="sway s2" transform="translate(1210 40) rotate(150) scale(0.7)"><path d={leaf} fill="url(#leafA)" /></g>
      <g className="bloom" transform="translate(70 70) scale(0.75)">
        {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} rx="46" ry="80" cy="-60" fill="url(#bloom)" transform={`rotate(${r})`} />)}
        <circle r="18" fill="#481264" opacity="0.85" />
      </g>
      <g className="bloom b2" transform="translate(1150 840) scale(0.55)">
        {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} rx="46" ry="80" cy="-60" fill="url(#bloom)" transform={`rotate(${r})`} />)}
        <circle r="18" fill="#481264" opacity="0.85" />
      </g>
    </svg>
  )
}

