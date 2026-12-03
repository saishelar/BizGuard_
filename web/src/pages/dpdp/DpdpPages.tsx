import { ArrowRight, CalendarClock, CircleAlert, FileText, GitCompareArrows, Scroll, Search, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTitle } from '../../components/hooks'
import {
  BUSINESS_AUDIENCE, daysUntil, fetchLaw, fmtDate, indexLaw, isAmending, isInForce, isSupporting, KIND_LABEL, NOTIFICATIONS_SLUG,
  STATUS_LABEL, TOPICS, todayIso, type LawIndex, type LawLibrary, type Provision,
} from '../../lib/laws'
import { LawShell, OfficialLink, PhaseRail, ProvisionCard, useHashScroll } from './LawBits'
import { LoadingScreen } from '../../components/LoadingScreen'

/** Loads the DPDP library once per page visit. */
function useDpdp() {
  const [lib, setLib] = useState<LawLibrary | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    fetchLaw('dpdp').then((d) => live && setLib(d), (e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [])
  return { lib, error }
}

function Loading({ error }: { error: string | null }) {
  return (
    <div className="lt legal-page ed law">
      <div className="ed-frame"><article className="ed-paper">
        {error
          ? <p className="form-error" role="alert"><CircleAlert size={16} /> Couldn't load the DPDP library. {error}</p>
          : <LoadingScreen inline label="Opening the DPDP library" sub="Loading the Act, the Rules and what changed" />}
      </article></div>
    </div>
  )
}

type Filter = 'business' | 'all'

/**
 * /dpdp — the law as it stands today: the Act (with later amendments) and the final Rules,
 * grouped by topic, each linked to what it said before and when it starts to apply.
 */
export function DpdpLatest() {
  useTitle('DPDP: the law today')
  const { lib, error } = useDpdp()
  const [audience, setAudience] = useState<Filter>('business')
  const [onlyChanged, setOnlyChanged] = useState(false)
  const [query, setQuery] = useState('')
  const ix = useMemo(() => (lib ? indexLaw(lib) : null), [lib])
  useHashScroll(Boolean(lib))

  const current = useMemo(() => {
    if (!lib || !ix) return [] as Provision[]
    return lib.provisions.filter((p) => {
      const inst = ix.instrumentById.get(p.instrument_id)!
      return inst.is_current && (inst.kind === 'ACT' || inst.kind === 'RULES')
    })
  }, [lib, ix])

  const shown = useMemo(() => {
    if (!ix) return []
    const q = query.trim().toLowerCase()
    return current.filter((p) => {
      if (audience === 'business' && !BUSINESS_AUDIENCE.includes(p.applies_to)) return false
      if (onlyChanged) {
        const amended = (ix.successors.get(p.provision_id) ?? []).length > 0
        if (!amended && !['CHANGED', 'SPLIT', 'NEW'].includes(p.change_type ?? '')) return false
      }
      return !q || `${p.label} ${p.title} ${p.summary} ${p.msme_note ?? ''}`.toLowerCase().includes(q)
    })
  }, [current, ix, audience, onlyChanged, query])

  if (!lib || !ix) return <Loading error={error} />

  const today = todayIso()
  const rules = lib.instruments.filter((i) => i.kind === 'RULES' && i.is_current).at(-1)
  const order = lib.instruments.find((i) => i.kind === 'ORDER')
  const latestChange = lib.instruments.filter((i) => i.is_current).map((i) => i.issued_on).sort().at(-1)
  const supporting = lib.instruments.filter((i) => isSupporting(i.kind))
  const nextEvent = lib.events.find((e) => e.happened_on > today)
  const inForceCount = current.filter((p) => isInForce(p, today)).length
  const groups = TOPICS.map((t) => ({ ...t, items: shown.filter((p) => p.topic === t.id) })).filter((g) => g.items.length)

  return (
    <LawShell instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">DP</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / DPDP · Latest · as of {fmtDate(today)}</p>
        <h1>The DPDP law, <em>as it stands today</em></h1>
        <p className="law-lede">
          India's Digital Personal Data Protection Act, 2023 and its Rules, 2025 in plain language. Each section and rule shows
          when it starts, what it means for a small business, and what it said before it changed.
        </p>
      </div>

      <section className="law-status" aria-label="Where the law stands">
        <div className="law-count">
          <CalendarClock size={18} aria-hidden="true" />
          {nextEvent ? (
            <>
              <span className="law-count-n">{daysUntil(nextEvent.happened_on, today)}</span>
              <span className="law-count-t">days until <b>{nextEvent.title}</b> on {fmtDate(nextEvent.happened_on)}</span>
            </>
          ) : <span className="law-count-t">All phases are in force.</span>}
        </div>
        <dl className="law-stats">
          <div><dt>In force today</dt><dd>{inForceCount} <small>of {current.length}</small></dd></div>
          <div><dt>Changed from the draft</dt><dd>{current.filter((p) => ['CHANGED', 'SPLIT', 'NEW'].includes(p.change_type ?? '')).length}</dd></div>
          <div><dt>Latest change</dt><dd>{latestChange ? fmtDate(latestChange, 'short') : '—'}</dd></div>
        </dl>
      </section>

      <PhaseRail events={lib.events} />

      <section className="law-versions" aria-label="Versions">
        {lib.instruments.filter((i) => !isSupporting(i.kind)).map((i) => (
          <Link key={i.slug} to={`/dpdp/${i.slug}`} className={`law-version ${i.status.toLowerCase()}`}>
            <span className="law-version-kind">{KIND_LABEL[i.kind]} · {fmtDate(i.issued_on, 'short')}</span>
            <strong>{i.short_title}</strong>
            <span className="law-version-status">{STATUS_LABEL[i.status]}</span>
            <ArrowRight size={16} className="law-version-go" aria-hidden="true" />
          </Link>
        ))}
        {supporting.length > 0 && (
          <Link to={`/dpdp/${NOTIFICATIONS_SLUG}`} className="law-version in_effect">
            <span className="law-version-kind">Supporting · {supporting.length} documents</span>
            <strong>Notifications and corrigendum</strong>
            <span className="law-version-status">Start dates, the Board, corrections</span>
            <ArrowRight size={16} className="law-version-go" aria-hidden="true" />
          </Link>
        )}
      </section>

      {rules?.what_changed && (
        <section className="law-whatsnew">
          <p className="ed-label"><Sparkles size={13} aria-hidden="true" /> What changed from the {ix.bySlug.get(rules.replaces_slug ?? '')?.short_title ?? 'draft'}</p>
          <p>{rules.what_changed}</p>
          {order?.what_changed && <p><b>Since then ({fmtDate(order.issued_on, 'short')}):</b> {order.what_changed}</p>}
          <Link to={`/dpdp/${rules.slug}`} className="law-more">Compare rule by rule <GitCompareArrows size={15} aria-hidden="true" /></Link>
        </section>
      )}

      <div className="law-toolbar" role="search">
        <div className="law-seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={audience === 'business'} onClick={() => setAudience('business')}>For businesses</button>
          <button type="button" aria-pressed={audience === 'all'} onClick={() => setAudience('all')}>Everything</button>
        </div>
        <label className="law-toggle"><input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} /> Only what changed</label>
        <label className="law-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" placeholder="Search: breach, consent, 72 hours…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search sections and rules" />
        </label>
      </div>

      <div className="law-layout">
        <nav className="law-topics" aria-label="Topics">
          <p className="ed-label">Topics</p>
          {groups.map((g) => <a key={g.id} href={`#t-${g.id}`}>{g.label}<span>{g.items.length}</span></a>)}
        </nav>
        <div className="law-list">
          {groups.length === 0 && <p className="law-empty">Nothing matches. Try "Everything" or clear the search.</p>}
          {groups.map((g) => (
            <section key={g.id} id={`t-${g.id}`} className="law-group" aria-labelledby={`h-${g.id}`}>
              <h2 id={`h-${g.id}`}>{g.label}</h2>
              {g.items
                .slice()
                .sort((a, b) => Number(ix.instrumentById.get(b.instrument_id)!.kind === 'RULES') - Number(ix.instrumentById.get(a.instrument_id)!.kind === 'RULES') || a.sort - b.sort)
                .map((p) => <ProvisionCard key={p.provision_id} p={p} ix={ix} showInstrument />)}
            </section>
          ))}
        </div>
      </div>
    </LawShell>
  )
}

/** /dpdp/:slug — one version (the Act, the draft Rules, the final Rules or an Order), item by item. */
export function DpdpVersion() {
  const { slug = '' } = useParams()
  const { lib, error } = useDpdp()
  const ix = useMemo(() => (lib ? indexLaw(lib) : null), [lib])
  const inst = ix?.bySlug.get(slug)
  useTitle(inst ? inst.short_title : slug === NOTIFICATIONS_SLUG ? 'DPDP notifications' : 'DPDP')
  useHashScroll(Boolean(inst))

  if (!lib || !ix) return <Loading error={error} />
  if (slug === NOTIFICATIONS_SLUG) return <DpdpNotifications lib={lib} ix={ix} />
  if (!inst) {
    return (
      <LawShell instruments={lib.instruments}>
        <div className="ed-hero"><h1>Version not found</h1></div>
        <Link className="btn btn-primary" to="/dpdp">See the latest DPDP law</Link>
      </LawShell>
    )
  }

  const items = lib.provisions.filter((p) => p.instrument_id === inst.instrument_id)
  const replaced = inst.replaces_slug ? ix.bySlug.get(inst.replaces_slug) : undefined
  const replacedBy = lib.instruments.find((i) => i.replaces_slug === inst.slug && !isAmending(i.kind))
  const changed = items.filter((p) => ['CHANGED', 'SPLIT', 'NEW', 'AMENDED'].includes(p.change_type ?? '')).length
  const sections = inst.kind === 'ACT'
    ? [...new Set(items.map((p) => p.chapter ?? ''))].map((c) => ({ title: c, items: items.filter((p) => (p.chapter ?? '') === c) }))
    : inst.kind === 'NOTIFICATION' || inst.kind === 'ORDER' || inst.kind === 'CORRIGENDUM'
      ? [{ title: ({ NOTIFICATION: 'What it says', ORDER: 'Changes', CORRIGENDUM: 'Corrections' } as Record<string, string>)[inst.kind]!, items }]
      : [{ title: 'Rules', items: items.filter((p) => p.ref.startsWith('r-')) },
         { title: 'Schedules', items: items.filter((p) => p.ref.startsWith('sch')) }].filter((s) => s.items.length)

  return (
    <LawShell instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">{inst.issued_on.slice(2, 4)}</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / DPDP · {KIND_LABEL[inst.kind]} · {fmtDate(inst.issued_on)}</p>
        <h1>{inst.title}</h1>
        <p className="law-lede">{inst.summary}</p>
      </div>

      {inst.status === 'SUPERSEDED' && (
        <p className="law-banner old"><CircleAlert size={16} aria-hidden="true" /><span>
          This draft was never in force. {replacedBy ? <>It was replaced by the <Link to={`/dpdp/${replacedBy.slug}`}>{replacedBy.short_title}</Link>. Each rule below links to what it became.</> : null}
        </span></p>
      )}

      <div className="ed-body law-body">
        <aside className="ed-side">
          <dl className="ed-record">
            <div><dt>Status</dt><dd><span className={`ed-dot law-dot ${inst.status.toLowerCase()}`} aria-hidden="true" />{STATUS_LABEL[inst.status]}</dd></div>
            <div><dt>Issued</dt><dd>{fmtDate(inst.issued_on)}</dd></div>
            {inst.gazette_ref && <div><dt>Reference</dt><dd>{inst.gazette_ref}</dd></div>}
            <div><dt>Items</dt><dd>{items.length}{changed ? ` · ${changed} changed` : ''}</dd></div>
            {replaced && <div><dt>{inst.kind === 'ORDER' ? 'Amends' : inst.kind === 'CORRIGENDUM' ? 'Corrects' : 'Replaces'}</dt><dd><Link to={`/dpdp/${replaced.slug}`}>{replaced.short_title}</Link></dd></div>}
          </dl>
          <OfficialLink inst={inst} />
          <nav className="ed-toc law-toc" aria-label="Contents">
            <p className="ed-label">Contents</p>
            {sections.map((s) => (
              <div key={s.title}>
                {sections.length > 1 && <p className="law-toc-h">{s.title}</p>}
                <ol>
                  {s.items.map((p) => <li key={p.ref}><a href={`#${p.ref}`}><span className="ed-n">{p.label.replace(/^(Section|Rule) /, '')}</span>{p.title}</a></li>)}
                </ol>
              </div>
            ))}
          </nav>
        </aside>

        <div className="ed-main">
          {inst.what_changed && (
            <section className="law-whatsnew">
              <p className="ed-label"><GitCompareArrows size={13} aria-hidden="true" /> {isAmending(inst.kind) ? 'What it changes' : `What changed from the ${replaced?.short_title ?? 'earlier version'}`}</p>
              <p>{inst.what_changed}</p>
            </section>
          )}
          {sections.map((s) => (
            <section key={s.title} className="law-group">
              <h2><FileText size={18} aria-hidden="true" /> {s.title}</h2>
              {s.items.map((p) => <ProvisionCard key={p.provision_id} p={p} ix={ix} links />)}
            </section>
          ))}
        </div>
      </div>
    </LawShell>
  )
}

/** /dpdp/notifications — the smaller official documents that support the Act and Rules. */
function DpdpNotifications({ lib, ix }: { lib: LawLibrary; ix: LawIndex }) {
  useHashScroll(true)
  const docs = lib.instruments.filter((i) => isSupporting(i.kind)).sort((a, b) => a.issued_on.localeCompare(b.issued_on) || a.sort - b.sort)
  return (
    <LawShell instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">GS</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / DPDP · Supporting documents</p>
        <h1>Notifications <em>and corrections</em></h1>
        <p className="law-lede">
          The shorter official documents issued alongside the Act and Rules: when each part starts, how the Data Protection
          Board is set up, and printing corrections. Each links to its Gazette copy.
        </p>
      </div>
      <div className="law-docs">
        {docs.map((d) => {
          const items = lib.provisions.filter((p) => p.instrument_id === d.instrument_id)
          const target = d.replaces_slug ? ix.bySlug.get(d.replaces_slug) : undefined
          return (
            <article key={d.slug} className="law-doc" id={d.slug}>
              <div className="law-doc-head">
                <span className="law-doc-icon" aria-hidden="true"><Scroll size={18} /></span>
                <div>
                  <p className="law-version-kind">{KIND_LABEL[d.kind]} · {d.gazette_ref} · {fmtDate(d.issued_on, 'short')}</p>
                  <h2><Link to={`/dpdp/${d.slug}`}>{d.title}</Link></h2>
                </div>
              </div>
              <p className="law-summary">{d.summary}</p>
              <ul className="law-doc-items">
                {items.map((p) => (
                  <li key={p.ref}>
                    <b>{p.label}</b> {p.title}
                    {p.previous_provision_id != null && (() => {
                      const prev = ix.provisionById.get(p.previous_provision_id)
                      const pi = prev && ix.instrumentById.get(prev.instrument_id)
                      return prev && pi ? <> · <Link to={`/dpdp/${pi.slug}#${prev.ref}`}>see {pi.short_title}, {prev.label}</Link></> : null
                    })()}
                  </li>
                ))}
              </ul>
              <div className="law-doc-foot">
                {target && <span>Corrects <Link to={`/dpdp/${target.slug}`}>{target.short_title}</Link></span>}
                <OfficialLink inst={d} />
                <Link className="law-more" to={`/dpdp/${d.slug}`}>Open <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </article>
          )
        })}
      </div>
    </LawShell>
  )
}
