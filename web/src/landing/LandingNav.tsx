import {
  ArrowRight, Award, BadgeCheck, BellRing, Bot, Banknote, BookOpen, BrainCircuit, Building, CalendarClock, ChartColumn, ChevronDown, ClipboardCheck,
  CreditCard, Database, Factory, FileCheck2, FileText, FolderLock, Gauge, Gift, Globe, HeartPulse, History, KeyRound, Landmark,
  ListTodo, LogIn, Menu, MessageSquareQuote, Rocket, Scale, ScrollText, SearchCheck, Server, ScanText, ShieldAlert, ShieldCheck, Siren, Store, TrendingUp,
  UserCheck, UserRound, Users, X, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** One entry in a menu. `to` is an app route, `href` a section on this page; `soon` items are not links yet. */
interface Item { label: string; sub?: string; icon: LucideIcon; to?: string; href?: string; soon?: boolean; live?: boolean }
interface Column { title: string; items: Item[] }
interface MenuDef {
  id: string
  label: string
  columns: Column[]
  side?: { kicker: string; meta: string; title: string; text: string; to: string; cta: string }
  footer?: { label: string; to?: string; href?: string }[]
}

const MENUS: MenuDef[] = [
  {
    id: 'how', label: 'How it works',
    columns: [
      {
        title: 'From profile to score', items: [
          { label: '1 · Create your profile', sub: 'A few questions about your business', icon: UserRound, href: '#how' },
          { label: '2 · See what may apply', sub: 'Every result comes with its reason', icon: SearchCheck, href: '#how' },
          { label: '3 · Add your proof', sub: 'Link documents to requirements', icon: FolderLock, href: '#how' },
          { label: '4 · Close your gaps', sub: 'Missing proof becomes a ranked list', icon: ListTodo, href: '#how' },
          { label: '5 · Know your score', sub: 'A formula you can explain', icon: Gauge, href: '#how' },
        ],
      },
      {
        title: 'See it in action', items: [
          { label: 'Customer stories', sub: 'How small businesses use it', icon: MessageSquareQuote, href: '#stories' },
          { label: 'Get started', sub: 'Pick your first step', icon: Rocket, href: '#start' },
          { label: 'Sign in', sub: 'Pick up where your team left off', icon: LogIn, to: '/sign-in' },
        ],
      },
    ],
    side: {
      kicker: 'Readiness score', meta: 'Published formula',
      title: 'Every number can be explained.',
      text: 'Σ(weight × evidence) ÷ Σ weight × 100. Critical requirements count three times.',
      to: '/register', cta: 'Check readiness',
    },
  },
  {
    id: 'features', label: 'Features',
    columns: [
      {
        title: 'Assess', items: [
          { label: 'Business profile', sub: 'Guided set-up, MSME class estimate', icon: Store, href: '#features', live: true },
          { label: 'Applicability results', sub: 'What may apply, and why', icon: SearchCheck, href: '#features', live: true },
          { label: 'DPDP law, explained', sub: 'Every version, every change', icon: BookOpen, to: '/dpdp', live: true },
          { label: 'Regulatory update center', sub: 'Flags you when a rule changes', icon: BellRing, soon: true },
        ],
      },
      {
        title: 'Prove and fix', items: [
          { label: 'Evidence vault', sub: 'Private storage per business', icon: FolderLock, soon: true },
          { label: 'AI document check', sub: 'Finds owner, dates, missing sections', icon: ScanText, soon: true },
          { label: 'Gap analysis', sub: 'Biggest gaps first', icon: ClipboardCheck, soon: true },
          { label: 'Tasks from gaps', sub: 'Owner, due date, priority', icon: ListTodo, soon: true },
        ],
      },
      {
        title: 'Track and respond', items: [
          { label: 'Readiness score', sub: 'Per framework, weighted', icon: Gauge, soon: true },
          { label: 'Risk score and what-if', sub: 'See what fixing a gap changes', icon: TrendingUp, soon: true },
          { label: 'Calendar and alerts', sub: 'Expiries, renewals, deadlines', icon: CalendarClock, soon: true },
          { label: 'Incident register', sub: 'CERT-In six-hour countdown', icon: Siren, soon: true },
          { label: 'Scheme matching', sub: 'Government schemes you may fit', icon: Gift, soon: true },
        ],
      },
      {
        title: 'Licenses & registrations', items: [
          { label: 'Registrations checklist', sub: 'Udyam, GST, PAN and licences as applicable', icon: ClipboardCheck, soon: true },
          { label: 'Licence register', sub: 'Numbers, issue and expiry dates, documents', icon: BadgeCheck, soon: true },
          { label: 'Renewals and deadlines', sub: 'What is due next, with reminders', icon: CalendarClock, soon: true },
        ],
      },
      {
        title: 'Team, trust and AI', items: [
          { label: 'Team invites and roles', sub: 'Owner decides who joins', icon: Users, href: '#features', live: true },
          { label: 'CA and consultant access', sub: 'Read-only, by invite', icon: UserCheck, href: '#features', live: true },
          { label: 'Two-factor sign-in', sub: 'Authenticator app codes', icon: KeyRound, href: '#features', live: true },
          { label: 'Audit log', sub: 'Who changed what, when', icon: History, soon: true },
          { label: 'AI assistant', sub: 'Answers from your data, with sources', icon: Bot, soon: true },
        ],
      },
    ],
    footer: [{ label: 'See all features', href: '#features' }, { label: 'Check readiness', to: '/register' }],
  },
  {
    id: 'compliance', label: 'Compliance',
    columns: [
      {
        title: 'Standards', items: [
          { label: 'ISO 27001:2022', icon: ScrollText, soon: true },
          { label: 'ISO 9001:2015', icon: ScrollText, soon: true },
          { label: 'ISO 42001:2023', icon: BrainCircuit, soon: true },
          { label: 'ISO/IEC 20000-1:2018', icon: Server, soon: true },
          { label: 'SEBI CSCRF', icon: Landmark, soon: true },
          { label: 'SOC 2 Type 1', icon: FileCheck2, soon: true },
          { label: 'SOC 2 Type 2', icon: FileCheck2, soon: true },
        ],
      },
      {
        title: 'Data + privacy', items: [
          { label: 'DPDPA', sub: 'Act, Rules and notifications', icon: ShieldCheck, to: '/dpdp', live: true },
          { label: 'PCI DSS', icon: CreditCard, soon: true },
          { label: 'GDPR', icon: Globe, soon: true },
          { label: 'NPCI', icon: Banknote, soon: true },
          { label: 'CERT-In', icon: ShieldAlert, soon: true },
          { label: 'HIPAA', icon: HeartPulse, soon: true },
          { label: 'CCPA', icon: Scale, soon: true },
        ],
      },
      {
        title: 'India + sectoral', items: [
          { label: 'MSME compliance', icon: Factory, soon: true },
          { label: 'CMMI', icon: ChartColumn, soon: true },
          { label: 'CICRA', icon: FileText, soon: true },
          { label: 'IRDAI audit', icon: Award, soon: true },
          { label: 'RBI', icon: Building, soon: true },
          { label: 'DLSAR', icon: Database, soon: true },
          { label: 'RBI IS audit', icon: ClipboardCheck, soon: true },
        ],
      },
    ],
    side: {
      kicker: 'Live now', meta: 'DPDP · 2023 to today',
      title: 'India’s data protection law, in plain language.',
      text: 'The Act, the draft and final Rules, every notification, and what changed between them.',
      to: '/dpdp', cta: 'Read the DPDP law',
    },
    footer: [{ label: 'Check what applies to you', to: '/register' }, { label: 'DPDP notifications', to: '/dpdp/notifications' }],
  },
  {
    id: 'resources', label: 'Resources',
    columns: [
      {
        title: 'Learn', items: [
          { label: 'DPDP law, explained', sub: 'The law as it stands today', icon: BookOpen, to: '/dpdp' },
          { label: 'DPDP notifications', sub: 'Start dates, the Board, corrections', icon: ScrollText, to: '/dpdp/notifications' },
          { label: 'Customer stories', sub: 'Three small businesses', icon: MessageSquareQuote, href: '#stories' },
        ],
      },
      {
        title: 'Trust', items: [
          { label: 'Privacy Notice', sub: 'What we collect and why', icon: ShieldCheck, to: '/privacy' },
          { label: 'Terms of Use', sub: 'What BizGuard is, and is not', icon: FileText, to: '/terms' },
        ],
      },
    ],
  },
]

/** A menu item: a route, an in-page link, or (for "soon" items) plain text. */
function Entry({ item, onGo }: { item: Item; onGo: () => void }) {
  const Icon = item.icon
  const body: ReactNode = (
    <>
      <span className="lp-mm-icon" aria-hidden="true"><Icon size={16} /></span>
      <span className="lp-mm-text">
        <span className="lp-mm-label">{item.label}{item.live && <i className="lp-mm-live">Live</i>}</span>
        {item.sub && <span className="lp-mm-sub">{item.sub}</span>}
        {item.soon && <span><i className="lp-mm-soon">Coming soon</i></span>}
      </span>
    </>
  )
  if (item.soon) return <span className="lp-mm-item soon" aria-disabled="true">{body}</span>
  if (item.to) return <Link className="lp-mm-item" to={item.to} onClick={onGo}>{body}</Link>
  return <a className="lp-mm-item" href={item.href} onClick={onGo}>{body}</a>
}

/**
 * Landing top bar with mega menus. Opens on hover (desktop), click or keyboard; Escape closes.
 * On narrow screens the same menus become an accordion inside the menu button's panel.
 */
export function LandingNav({ logo, cta }: { logo: ReactNode; cta: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null)
  const [mobile, setMobile] = useState(false)
  const [caret, setCaret] = useState(0)
  const inner = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({})

  const show = (id: string) => {
    window.clearTimeout(timer.current)
    const t = triggers.current[id]
    const box = inner.current?.getBoundingClientRect()
    if (t && box) { const r = t.getBoundingClientRect(); setCaret(r.left + r.width / 2 - box.left) }
    setOpen(id)
  }
  const hideSoon = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(null), 140) }
  const closeAll = () => { setOpen(null); setMobile(false) }
  const hoverable = () => window.matchMedia('(hover: hover) and (min-width: 1101px)').matches

  useEffect(() => {
    if (!open && !mobile) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (open) triggers.current[open]?.focus()
      closeAll()
    }
    const onDown = (e: PointerEvent) => { if (!inner.current?.parentElement?.contains(e.target as Node)) closeAll() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown) }
  }, [open, mobile])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const menu = MENUS.find((m) => m.id === open)

  return (
    <header className="lp-nav" onPointerLeave={() => hoverable() && hideSoon()}>
      <div className="lp-wrap lp-nav-inner" ref={inner}>
        {logo}
        <nav className={`lp-links${mobile ? ' open' : ''}`} aria-label="Main">
          {MENUS.map((m) => (
            <div key={m.id} className={`lp-mm-slot${open === m.id ? ' is-open' : ''}`} onPointerEnter={() => hoverable() && show(m.id)}>
              <button
                type="button" className="lp-mm-trigger" aria-expanded={open === m.id} aria-controls={`mm-${m.id}`}
                ref={(el) => { triggers.current[m.id] = el }}
                onClick={() => (open === m.id ? setOpen(null) : show(m.id))}
              >
                {m.label} <ChevronDown size={14} className="lp-mm-chev" aria-hidden="true" />
              </button>
              {/* Narrow screens: the panel opens inline under its trigger. */}
              {open === m.id && <MenuPanel m={m} id={`mm-${m.id}`} inline onGo={closeAll} />}
            </div>
          ))}
          <a className="lp-mm-plain" href="#start" onClick={closeAll}>Get started</a>
        </nav>
        <div className="lp-nav-cta">
          {cta}
          <button className="lp-menu" aria-label={mobile ? 'Close menu' : 'Open menu'} aria-expanded={mobile} onClick={() => { setMobile(!mobile); setOpen(null) }}>
            {mobile ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {/* Wide screens: one panel under the whole bar, with a caret pointing at the open tab. */}
        {menu && (
          <div className="lp-mm-dock" onPointerEnter={() => window.clearTimeout(timer.current)}>
            <span className="lp-mm-caret" style={{ left: caret }} aria-hidden="true" />
            <MenuPanel m={menu} id={`mm-${menu.id}-wide`} onGo={closeAll} />
          </div>
        )}
      </div>
    </header>
  )
}

function MenuPanel({ m, id, inline, onGo }: { m: MenuDef; id: string; inline?: boolean; onGo: () => void }) {
  return (
    <div id={id} className={`lp-mm${inline ? ' inline' : ''}${m.side ? ' has-side' : ''}`} role="region" aria-label={m.label}>
      <div className="lp-mm-body">
        <div className="lp-mm-cols" style={{ '--cols': m.columns.length } as React.CSSProperties}>
          {m.columns.map((c) => (
            <div key={c.title} className="lp-mm-col">
              <p className="lp-mm-h">{c.title}</p>
              {c.items.map((it) => <Entry key={it.label} item={it} onGo={onGo} />)}
            </div>
          ))}
        </div>
        {m.side && (
          <Link to={m.side.to} className="lp-mm-side" onClick={onGo}>
            <span className="lp-mm-side-k"><i aria-hidden="true" />{m.side.kicker}<em>{m.side.meta}</em></span>
            <strong>{m.side.title}</strong>
            <span>{m.side.text}</span>
            <span className="lp-mm-side-cta">{m.side.cta} <ArrowRight size={15} aria-hidden="true" /></span>
          </Link>
        )}
      </div>
      {m.footer && (
        <div className="lp-mm-foot">
          {m.footer.map((f) => f.to
            ? <Link key={f.label} to={f.to} onClick={onGo}>{f.label} <ArrowRight size={14} aria-hidden="true" /></Link>
            : <a key={f.label} href={f.href} onClick={onGo}>{f.label} <ArrowRight size={14} aria-hidden="true" /></a>)}
        </div>
      )}
    </div>
  )
}
