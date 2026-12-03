import { ArrowLeft, ArrowRight, ChevronDown, CircleAlert, ExternalLink, History, Store } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { Disclaimer } from '../../components/Disclaimer'
import { Leaves, LightLogo } from '../../components/LightBits'
import {
  AUDIENCE_LABEL, CHANGE_LABEL, daysUntil, DPDP_SITE, fmtDate, isAmending, isInForce, KIND_LABEL, listingFor, splitBullets, SUCCESSOR_LABEL, todayIso,
  UPDATE_CHIP, updatesOthers, type Instrument, type LawEvent, type LawIndex, type LawSite, type Provision,
} from '../../lib/laws'

/** Which law library the page belongs to (/dpdp or /cert-in): base path, labels and topics. */
const LawSiteContext = createContext<LawSite>(DPDP_SITE)
export const useLawSite = () => useContext(LawSiteContext)

const TAB_KIND: Record<Instrument['kind'], string> = {
  ACT: 'Act', DRAFT_RULES: 'Draft rules', RULES: 'Rules', ORDER: 'Order', NOTIFICATION: 'Notification', CORRIGENDUM: 'Corrigendum',
  DIRECTIONS: 'Directions', GUIDELINES: 'Guidelines', FAQ: 'FAQs', FORM: 'Form',
}
/** Short tab label: "Act 2023", "Draft rules Jan 2025", "Rules Nov 2025", "Order Oct 2026". */
const tabLabel = (i: Instrument) => i.kind === 'ACT'
  ? `Act ${i.issued_on.slice(0, 4)}`
  : `${TAB_KIND[i.kind]} ${new Date(`${i.issued_on}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`

/** Light editorial frame shared by the law pages (same paper-on-leaves look as Terms and Privacy). */
export function LawShell({ site, instruments, children }: { site: LawSite; instruments: Instrument[]; children: ReactNode }) {
  const { me } = useAuth()
  const { pathname } = useLocation()
  const tabs = instruments.filter((i) => !listingFor(site, i.kind))
  return (
    <LawSiteContext.Provider value={site}>
    <div className="lt legal-page ed law">
      <div className="ed-frame">
        <Leaves className="ed-leaves top" />
        <Leaves className="ed-leaves bottom" />
        <article className="ed-paper">
          <header className="ed-top law-top">
            <LightLogo />
            <nav className="law-tabs" aria-label={`${site.short} versions`}>
              <NavLink to={site.base} end>Latest</NavLink>
              {tabs.map((i) => (
                <NavLink key={i.slug} to={`${site.base}/${i.slug}`} className={i.status === 'SUPERSEDED' ? 'old' : undefined} title={i.title}>
                  {tabLabel(i)}
                </NavLink>
              ))}
              {site.listings.filter((l) => instruments.some((i) => l.kinds.includes(i.kind))).map((l) => (
                <NavLink key={l.slug} to={`${site.base}/${l.slug}`} className={({ isActive }) => (isActive || instruments.some((i) => l.kinds.includes(i.kind) && pathname === `${site.base}/${i.slug}`) ? 'active' : undefined)}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
            <Link className="btn btn-secondary btn-sm law-app" to={me ? '/app' : '/register'}>{me ? 'Open BizGuard' : 'Check readiness'}</Link>
          </header>
          {children}
          <footer className="law-foot">
            <p><CircleAlert size={15} aria-hidden="true" /> <span><strong>Plain-language summaries in our own words, not the legal text.</strong> Drafts that still need expert review. <Disclaimer /> Always read the official text linked on each version page.</span></p>
            <p className="law-foot-links"><Link to="/terms">Terms of Use</Link> · <Link to="/privacy">Privacy Notice</Link></p>
          </footer>
        </article>
      </div>
    </div>
    </LawSiteContext.Provider>
  )
}

/**
 * The unique element: a dated rail of every DPDP milestone, with a "today" pin and the stretch
 * still to come shaded, so you can see at a glance where the law stands.
 */
export function PhaseRail({ events }: { events: LawEvent[] }) {
  const site = useLawSite()
  const today = todayIso()
  if (!events.length) return null
  const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
  const first = t(events[0]!.happened_on)
  const last = t(events[events.length - 1]!.happened_on)
  const span = Math.max(1, last - first)
  const linear = (iso: string) => Math.min(100, Math.max(0, ((t(iso) - first) / span) * 100))
  // Over many years a time scale bunches events together; then space them evenly and place
  // "today" between the events either side of it.
  const ordinal = span > 5 * 365 * 864e5 && events.length > 2
  const pos = (iso: string) => {
    if (!ordinal) return linear(iso)
    const n = events.length - 1
    const after = events.findIndex((e) => t(e.happened_on) >= t(iso))
    if (after < 0) return 100
    if (after === 0) return 0
    const a0 = t(events[after - 1]!.happened_on), a1 = t(events[after]!.happened_on)
    return ((after - 1 + (t(iso) - a0) / Math.max(1, a1 - a0)) / n) * 100
  }
  const todayPos = pos(today)
  return (
    <div className="law-rail" role="img" aria-label={`${site.short} timeline from ${fmtDate(events[0]!.happened_on)} to ${fmtDate(events[events.length - 1]!.happened_on)}; today is ${fmtDate(today)}`}>
      <div className="law-rail-track">
        <span className="law-rail-done" style={{ width: `${todayPos}%` }} />
        {events.map((e, i) => (
          <span key={e.event_id} className={`law-rail-node${e.happened_on <= today ? ' past' : ''}${i % 2 ? ' below' : ''}${e.verified ? '' : ' unverified'}`} style={{ left: `${pos(e.happened_on)}%` }}>
            <i aria-hidden="true" />
            <span className="law-rail-label"><b>{fmtDate(e.happened_on, 'short')}</b>{e.title}</span>
          </span>
        ))}
        <span className="law-rail-today" style={{ left: `${todayPos}%` }}><span>Today</span></span>
      </div>
    </div>
  )
}

/** Start-date badge: in force since a date, from a date (with countdown), or never in force. */
export function StartBadge({ p }: { p: Provision }) {
  if (!p.effective_on) return <span className="law-badge grey">Never in force</span>
  if (isInForce(p)) return <span className="law-badge ok">In force · since {fmtDate(p.effective_on, 'short')}</span>
  const d = daysUntil(p.effective_on)
  return <span className="law-badge soon">From {fmtDate(p.effective_on, 'short')} · in {d} day{d === 1 ? '' : 's'}</span>
}

export function ChangeChip({ type }: { type: Provision['change_type'] }) {
  if (!type) return null
  return <span className={`law-change ${type.toLowerCase()}`}>{CHANGE_LABEL[type]}</span>
}

/** Every version of one provision, oldest first: earlier versions it replaced, then later ones. */
export function historyOf(p: Provision, ix: LawIndex): Provision[] {
  const back: Provision[] = []
  let cur: Provision | undefined = p
  while (cur?.previous_provision_id != null) {
    cur = ix.provisionById.get(cur.previous_provision_id)
    if (cur) back.unshift(cur)
  }
  const forward: Provision[] = []
  const queue = [...(ix.successors.get(p.provision_id) ?? [])]
  while (queue.length) {
    const n = queue.shift()!
    forward.push(n)
    queue.push(...(ix.successors.get(n.provision_id) ?? []))
  }
  return [...back, p, ...forward]
}

function Summary({ text }: { text: string }) {
  const { intro, bullets } = splitBullets(text)
  return (
    <>
      {intro && <p className="law-summary">{intro}</p>}
      {bullets.length > 0 && <ul className="law-bullets">{bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
    </>
  )
}

/**
 * One section or rule. On the latest page it shows the whole history in a drawer; on a version
 * page it also links straight to the earlier and later versions.
 */
export function ProvisionCard({ p, ix, showInstrument, links }: { p: Provision; ix: LawIndex; showInstrument?: boolean; links?: boolean }) {
  const [open, setOpen] = useState(false)
  const inst = ix.instrumentById.get(p.instrument_id)!
  const history = historyOf(p, ix)
  const prev = p.previous_provision_id != null ? ix.provisionById.get(p.previous_provision_id) : undefined
  const next = ix.successors.get(p.provision_id) ?? []
  const site = useLawSite()
  const amendments = next.filter((n) => updatesOthers(ix.instrumentById.get(n.instrument_id)!.kind))
  const link = (x: Provision) => `${site.base}/${ix.instrumentById.get(x.instrument_id)!.slug}#${x.ref}`
  const refPrefix = inst.kind === 'ACT' ? 'Act' : inst.kind === 'RULES' ? 'Rules' : inst.short_title

  return (
    <article className={`law-card${inst.status === 'SUPERSEDED' ? ' superseded' : ''}`} id={links ? p.ref : undefined}>
      <div className="law-card-head">
        <span className="law-ref">{showInstrument ? `${refPrefix} · ` : ''}{p.label}</span>
        <StartBadge p={p} />
        {p.change_type && p.change_type !== 'UNCHANGED' && <ChangeChip type={p.change_type} />}
        {amendments.map((a) => {
          const ai = ix.instrumentById.get(a.instrument_id)!
          return <span key={a.provision_id} className="law-change amended">{UPDATE_CHIP[ai.kind] ?? 'Amended'} {fmtDate(ai.issued_on, 'short')}</span>
        })}
      </div>
      <h3>{p.title}</h3>
      <Summary text={p.summary} />
      {p.msme_note && (
        <p className="law-msme"><Store size={15} aria-hidden="true" /><span><b>For your business:</b> {p.msme_note}</span></p>
      )}
      {p.change_note && (
        <p className="law-diff"><span className="law-diff-k">{isAmending(inst.kind) ? (inst.kind === 'CORRIGENDUM' ? 'Correction' : 'Amendment') : prev ? `vs ${ix.instrumentById.get(prev.instrument_id)!.short_title}` : 'Change'}</span>{p.change_note}</p>
      )}

      {links && (prev || next.length > 0) && (
        <div className="law-links">
          {prev && (
            <Link to={link(prev)} className="law-link back">
              <ArrowLeft size={15} aria-hidden="true" />
              <span><small>Earlier · {ix.instrumentById.get(prev.instrument_id)!.short_title}</small>{prev.label}: {prev.title}</span>
            </Link>
          )}
          {next.map((n) => (
            <Link key={n.provision_id} to={link(n)} className="law-link fwd">
              <span><small>{SUCCESSOR_LABEL[ix.instrumentById.get(n.instrument_id)!.kind] ?? 'Became'} · {ix.instrumentById.get(n.instrument_id)!.short_title}</small>{n.label}: {n.title}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}

      <div className="law-card-foot">
        <span className="law-aud">{AUDIENCE_LABEL[p.applies_to] ?? p.applies_to}</span>
        {p.status === 'DRAFT_UNVERIFIED' && <span className="law-draft" title="Our summary has not been checked by an expert yet">Summary needs review</span>}
        {history.length > 1 && (
          <button type="button" className="law-hist-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            <History size={15} aria-hidden="true" /> {open ? 'Hide history' : `History · ${history.length} versions`} <ChevronDown size={14} className="chev" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ol className="law-history">
          {history.map((h) => {
            const hi = ix.instrumentById.get(h.instrument_id)!
            return (
              <li key={h.provision_id} className={h.provision_id === p.provision_id ? 'here' : undefined}>
                <span className="law-history-dot" aria-hidden="true" />
                <p className="law-history-when">{fmtDate(hi.issued_on, 'short')} · {KIND_LABEL[hi.kind]}</p>
                <p className="law-history-what">
                  <Link to={link(h)}>{hi.short_title} · {h.label}</Link> {h.change_type && <ChangeChip type={h.change_type} />}
                </p>
                <p className="law-history-text">{h.change_note ?? splitBullets(h.summary).intro}</p>
              </li>
            )
          })}
        </ol>
      )}
    </article>
  )
}

export function OfficialLink({ inst }: { inst: Instrument }) {
  if (!inst.source_url) return null
  const official = /^https:\/\/(www\.)?(meity\.gov\.in|static\.mygov\.in|egazette\.gov\.in|pib\.gov\.in|cert-in\.org\.in)\//.test(inst.source_url)
  const pdf = /\.pdf$/i.test(inst.source_url)
  return (
    <a className="law-source" href={inst.source_url} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={14} aria-hidden="true" /> {official ? (pdf ? 'Official text (PDF)' : 'Official page (lists the document)') : 'Source (secondary, official text not yet reviewed)'}
    </a>
  )
}

/** Scrolls to #ref once the content has loaded (the page renders after the fetch). */
export function useHashScroll(ready: boolean) {
  const { hash, pathname } = useLocation()
  const done = useRef(false)
  useEffect(() => {
    if (!ready) return
    const id = decodeURIComponent(hash.slice(1))
    if (!id) { window.scrollTo({ top: 0 }); done.current = true; return }
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ block: 'start' })
      el.classList.add('flash')
      setTimeout(() => el.classList.remove('flash'), 1800)
    }
    done.current = true
  }, [ready, hash, pathname])
}
