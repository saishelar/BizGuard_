import { ArrowRight, CalendarClock, CircleAlert, FileText, GitCompareArrows, Scroll, Search, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTitle } from '../../components/hooks'
import {
  CERTIN_SITE, daysUntil, DPDP_SITE, fetchLaw, fmtDate, indexLaw, isAmending, isInForce, KIND_LABEL, listingFor,
  STATUS_LABEL, todayIso, type Instrument, type LawIndex, type LawLibrary, type LawListing, type LawSite, type Provision,
} from '../../lib/laws'
import { LawShell, OfficialLink, PhaseRail, ProvisionCard, useHashScroll } from './LawBits'
import { LoadingScreen } from '../../components/LoadingScreen'

/**
 * The law library pages, shared by DPDP (/dpdp) and CERT-In (/cert-in). Everything that differs
 * between the two is in their LawSite config (lib/laws.ts); the content comes from GET /api/laws/:code.
 */

/** Loads one law's library once per page visit. */
function useLaw(code: string) {
  const [lib, setLib] = useState<LawLibrary | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setLib(null)
    fetchLaw(code).then((d) => live && setLib(d), (e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [code])
  return { lib, error }
}

function Loading({ site, error }: { site: LawSite; error: string | null }) {
  return (
    <div className="lt legal-page ed law">
      <div className="ed-frame"><article className="ed-paper">
        {error
          ? <p className="form-error" role="alert"><CircleAlert size={16} /> Couldn't load the {site.short} library. {error}</p>
          : <LoadingScreen inline label={site.loading} sub={site.loadingSub} />}
      </article></div>
    </div>
  )
}

type Filter = 'business' | 'all'
const CHANGED = ['CHANGED', 'SPLIT', 'NEW']

/**
 * The law as it stands today: the current Act, Rules, Directions and guidelines (as the site lists
 * them), grouped by topic, each linked to what it said before and when it starts to apply.
 */
function LawLatest({ site }: { site: LawSite }) {
  useTitle(`${site.short}: the law today`)
  const { lib, error } = useLaw(site.code)
  const [audience, setAudience] = useState<Filter>('business')
  const [onlyChanged, setOnlyChanged] = useState(false)
  const [query, setQuery] = useState('')
  const ix = useMemo(() => (lib ? indexLaw(lib) : null), [lib])
  useHashScroll(Boolean(lib))

  const current = useMemo(() => {
    if (!lib || !ix) return [] as Provision[]
    return lib.provisions.filter((p) => {
      const inst = ix.instrumentById.get(p.instrument_id)!
      return inst.is_current && site.latestKinds.includes(inst.kind)
    })
  }, [lib, ix, site])

  const shown = useMemo(() => {
    if (!ix) return []
    const q = query.trim().toLowerCase()
    return current.filter((p) => {
      if (audience === 'business' && !site.businessAudience.includes(p.applies_to)) return false
      if (onlyChanged) {
        const amended = (ix.successors.get(p.provision_id) ?? []).length > 0
        if (!amended && !CHANGED.includes(p.change_type ?? '')) return false
      }
      return !q || `${p.label} ${p.title} ${p.summary} ${p.msme_note ?? ''}`.toLowerCase().includes(q)
    })
  }, [current, ix, audience, onlyChanged, query, site])

  if (!lib || !ix) return <Loading site={site} error={error} />

  const today = todayIso()
  const headline = lib.instruments.filter((i) => i.kind === site.headlineKind && i.is_current).at(-1)
  const order = lib.instruments.find((i) => i.kind === 'ORDER')
  const latestChange = lib.instruments.filter((i) => i.is_current).map((i) => i.issued_on).sort().at(-1)
  const tabs = lib.instruments.filter((i) => !listingFor(site, i.kind))
  const nextEvent = lib.events.find((e) => e.happened_on > today)
  const lastEvent = lib.events.filter((e) => e.happened_on <= today).at(-1)
  const inForceCount = current.filter((p) => isInForce(p, today)).length
  const rank = (p: Provision) => {
    const r = site.kindOrder.indexOf(ix.instrumentById.get(p.instrument_id)!.kind)
    return r < 0 ? site.kindOrder.length : r
  }
  const groups = site.topics.map((t) => ({ ...t, items: shown.filter((p) => p.topic === t.id) })).filter((g) => g.items.length)
  const headlineBase = headline?.replaces_slug ? ix.bySlug.get(headline.replaces_slug)?.short_title : undefined

  return (
    <LawShell site={site} instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">{site.ghost}</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / {site.short} · Latest · as of {fmtDate(today)}</p>
        <h1>{site.heroTitle}<em>{site.heroEm}</em></h1>
        <p className="law-lede">{site.lede}</p>
      </div>

      <section className="law-status" aria-label="Where the law stands">
        <div className="law-count">
          <CalendarClock size={18} aria-hidden="true" />
          {nextEvent ? (
            <>
              <span className="law-count-n">{daysUntil(nextEvent.happened_on, today)}</span>
              <span className="law-count-t">days until <b>{nextEvent.title}</b> on {fmtDate(nextEvent.happened_on)}</span>
            </>
          ) : lastEvent && site.code !== 'dpdp'
            ? <span className="law-count-t">Everything below is in force. Latest milestone: <b>{lastEvent.title}</b> on {fmtDate(lastEvent.happened_on)}.</span>
            : <span className="law-count-t">All phases are in force.</span>}
        </div>
        <dl className="law-stats">
          <div><dt>In force today</dt><dd>{inForceCount} <small>of {current.length}</small></dd></div>
          <div><dt>{site.changedLabel}</dt><dd>{current.filter((p) => CHANGED.includes(p.change_type ?? '')).length}</dd></div>
          <div><dt>Latest change</dt><dd>{latestChange ? fmtDate(latestChange, 'short') : '—'}</dd></div>
        </dl>
      </section>

      <PhaseRail events={lib.events} />

      <section className="law-versions" aria-label="Versions">
        {tabs.map((i) => (
          <Link key={i.slug} to={`${site.base}/${i.slug}`} className={`law-version ${i.status.toLowerCase()}`}>
            <span className="law-version-kind">{KIND_LABEL[i.kind]} · {fmtDate(i.issued_on, 'short')}</span>
            <strong>{i.short_title}</strong>
            <span className="law-version-status">{STATUS_LABEL[i.status]}</span>
            <ArrowRight size={16} className="law-version-go" aria-hidden="true" />
          </Link>
        ))}
        {site.listings.map((l) => {
          const n = lib.instruments.filter((i) => l.kinds.includes(i.kind)).length
          return n > 0 && (
            <Link key={l.slug} to={`${site.base}/${l.slug}`} className="law-version in_effect">
              <span className="law-version-kind">{l.eyebrow} · {n} documents</span>
              <strong>{l.cardTitle}</strong>
              <span className="law-version-status">{l.cardSub}</span>
              <ArrowRight size={16} className="law-version-go" aria-hidden="true" />
            </Link>
          )
        })}
      </section>

      {headline?.what_changed && (
        <section className="law-whatsnew">
          <p className="ed-label"><Sparkles size={13} aria-hidden="true" /> {headlineBase ? `What changed from the ${headlineBase}` : `What the ${headline.short_title} changed`}</p>
          <p>{headline.what_changed}</p>
          {order?.what_changed && <p><b>Since then ({fmtDate(order.issued_on, 'short')}):</b> {order.what_changed}</p>}
          <Link to={`${site.base}/${headline.slug}`} className="law-more">{headlineBase ? 'Compare rule by rule' : 'Read it item by item'} <GitCompareArrows size={15} aria-hidden="true" /></Link>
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
          <input type="search" placeholder={site.searchHint} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search the law" />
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
                .sort((a, b) => rank(a) - rank(b) || ix.instrumentById.get(a.instrument_id)!.sort - ix.instrumentById.get(b.instrument_id)!.sort || a.sort - b.sort)
                .map((p) => <ProvisionCard key={p.provision_id} p={p} ix={ix} showInstrument />)}
            </section>
          ))}
        </div>
      </div>
    </LawShell>
  )
}

/** How a version page splits its items into sections. */
function sectionsOf(inst: Instrument, items: Provision[]) {
  const byChapter = () => [...new Set(items.map((p) => p.chapter ?? ''))].map((c) => ({ title: c || 'Contents', items: items.filter((p) => (p.chapter ?? '') === c) }))
  switch (inst.kind) {
    case 'ACT':
    case 'GUIDELINES':
      return byChapter()
    case 'RULES':
    case 'DRAFT_RULES':
      return [{ title: 'Rules', items: items.filter((p) => p.ref.startsWith('r-')) },
              { title: 'Schedules and annexures', items: items.filter((p) => !p.ref.startsWith('r-')) }].filter((s) => s.items.length)
    case 'DIRECTIONS':
      return [{ title: 'Directions', items: items.filter((p) => !p.ref.startsWith('annex')) },
              { title: 'Annexures', items: items.filter((p) => p.ref.startsWith('annex')) }].filter((s) => s.items.length)
    default:
      return [{ title: ({ NOTIFICATION: 'What it says', ORDER: 'Changes', CORRIGENDUM: 'Corrections', FAQ: 'Answers', FORM: 'The form' } as Record<string, string>)[inst.kind] ?? 'Contents', items }]
  }
}

/** One version (an Act, Rules, Directions, an Order, a guideline…), item by item, or a listing page. */
function LawVersion({ site }: { site: LawSite }) {
  const { slug = '' } = useParams()
  const { lib, error } = useLaw(site.code)
  const ix = useMemo(() => (lib ? indexLaw(lib) : null), [lib])
  const inst = ix?.bySlug.get(slug)
  const listing = site.listings.find((l) => l.slug === slug)
  useTitle(inst ? inst.short_title : listing ? `${site.short} ${listing.label.toLowerCase()}` : site.short)
  useHashScroll(Boolean(inst))

  if (!lib || !ix) return <Loading site={site} error={error} />
  if (listing) return <LawListingPage site={site} listing={listing} lib={lib} ix={ix} />
  if (!inst) {
    return (
      <LawShell site={site} instruments={lib.instruments}>
        <div className="ed-hero"><h1>Version not found</h1></div>
        <Link className="btn btn-primary" to={site.base}>See the latest {site.short} law</Link>
      </LawShell>
    )
  }

  const items = lib.provisions.filter((p) => p.instrument_id === inst.instrument_id)
  const replaced = inst.replaces_slug ? ix.bySlug.get(inst.replaces_slug) : undefined
  const replacedBy = lib.instruments.find((i) => i.replaces_slug === inst.slug && !isAmending(i.kind))
  const changed = items.filter((p) => ['CHANGED', 'SPLIT', 'NEW', 'AMENDED'].includes(p.change_type ?? '')).length
  const sections = sectionsOf(inst, items)
  const home = listingFor(site, inst.kind)

  return (
    <LawShell site={site} instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">{inst.issued_on.slice(2, 4)}</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / {site.short} · {KIND_LABEL[inst.kind]} · {fmtDate(inst.issued_on)}</p>
        <h1>{inst.title}</h1>
        <p className="law-lede">{inst.summary}</p>
      </div>

      {inst.status === 'SUPERSEDED' && (
        <p className="law-banner old"><CircleAlert size={16} aria-hidden="true" /><span>
          {inst.kind === 'DRAFT_RULES' ? 'This draft was never in force.' : 'This version has been replaced.'}{' '}
          {replacedBy ? <>It was replaced by the <Link to={`${site.base}/${replacedBy.slug}`}>{replacedBy.short_title}</Link>. Each item below links to what it became.</> : null}
        </span></p>
      )}
      {inst.status === 'ARCHIVED' && (
        <p className="law-banner old"><CircleAlert size={16} aria-hidden="true" /><span>
          Older guidance, kept for reference. Newer guidelines are on the <Link to={`${site.base}/${home?.slug ?? ''}`}>{home?.label ?? 'guidelines'} page</Link>.
        </span></p>
      )}

      <div className="ed-body law-body">
        <aside className="ed-side">
          <dl className="ed-record">
            <div><dt>Status</dt><dd><span className={`ed-dot law-dot ${inst.status.toLowerCase()}`} aria-hidden="true" />{STATUS_LABEL[inst.status]}</dd></div>
            <div><dt>Issued</dt><dd>{fmtDate(inst.issued_on)}</dd></div>
            {inst.gazette_ref && <div><dt>Reference</dt><dd>{inst.gazette_ref}</dd></div>}
            <div><dt>Items</dt><dd>{items.length}{changed ? ` · ${changed} changed` : ''}</dd></div>
            {replaced && <div><dt>{inst.kind === 'ORDER' ? 'Amends' : inst.kind === 'CORRIGENDUM' ? 'Corrects' : 'Replaces'}</dt><dd><Link to={`${site.base}/${replaced.slug}`}>{replaced.short_title}</Link></dd></div>}
            {home && <div><dt>Listed in</dt><dd><Link to={`${site.base}/${home.slug}#${inst.slug}`}>{home.cardTitle}</Link></dd></div>}
          </dl>
          <OfficialLink inst={inst} />
          <nav className="ed-toc law-toc" aria-label="Contents">
            <p className="ed-label">Contents</p>
            {sections.map((s) => (
              <div key={s.title}>
                {sections.length > 1 && <p className="law-toc-h">{s.title}</p>}
                <ol>
                  {s.items.map((p) => <li key={p.ref}><a href={`#${p.ref}`}><span className="ed-n">{p.label.replace(/^(Section|Rule|Paragraph|Control) /, '')}</span>{p.title}</a></li>)}
                </ol>
              </div>
            ))}
          </nav>
        </aside>

        <div className="ed-main">
          {inst.what_changed && (
            <section className="law-whatsnew">
              <p className="ed-label"><GitCompareArrows size={13} aria-hidden="true" /> {isAmending(inst.kind) ? 'What it changes' : replaced ? `What changed from the ${replaced.short_title}` : 'What is new'}</p>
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

/** A listing page (DPDP notifications, CERT-In guidelines, CERT-In supporting documents). */
function LawListingPage({ site, listing, lib, ix }: { site: LawSite; listing: LawListing; lib: LawLibrary; ix: LawIndex }) {
  useHashScroll(true)
  // Supporting documents read oldest first (they follow the law's story); guidelines newest first.
  const newestFirst = listing.kinds.includes('GUIDELINES')
  const docs = lib.instruments
    .filter((i) => listing.kinds.includes(i.kind))
    .sort((a, b) => (newestFirst ? b.issued_on.localeCompare(a.issued_on) : a.issued_on.localeCompare(b.issued_on)) || a.sort - b.sort)
  return (
    <LawShell site={site} instruments={lib.instruments}>
      <div className="ed-hero law-hero">
        <span className="ed-ghost" aria-hidden="true">{listing.ghost}</span>
        <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / {site.short} · {listing.eyebrow}</p>
        <h1>{listing.title}<em>{listing.titleEm}</em></h1>
        <p className="law-lede">{listing.lede}</p>
      </div>
      <div className="law-docs">
        {docs.map((d) => {
          const items = lib.provisions.filter((p) => p.instrument_id === d.instrument_id)
          const target = d.replaces_slug ? ix.bySlug.get(d.replaces_slug) : undefined
          const shownItems = items.slice(0, 8)
          return (
            <article key={d.slug} className={`law-doc${d.status === 'SUPERSEDED' || d.status === 'ARCHIVED' ? ' old' : ''}`} id={d.slug}>
              <div className="law-doc-head">
                <span className="law-doc-icon" aria-hidden="true"><Scroll size={18} /></span>
                <div>
                  <p className="law-version-kind">{KIND_LABEL[d.kind]}{d.gazette_ref ? ` · ${d.gazette_ref}` : ''} · {fmtDate(d.issued_on, 'short')}{d.status !== 'IN_EFFECT' && d.status !== 'IN_FORCE' ? ` · ${STATUS_LABEL[d.status]}` : ''}</p>
                  <h2><Link to={`${site.base}/${d.slug}`}>{d.title}</Link></h2>
                </div>
              </div>
              <p className="law-summary">{d.summary}</p>
              <ul className="law-doc-items">
                {shownItems.map((p) => (
                  <li key={p.ref}>
                    <b>{p.label}</b> {p.title}
                    {p.previous_provision_id != null && (() => {
                      const prev = ix.provisionById.get(p.previous_provision_id)
                      const pi = prev && ix.instrumentById.get(prev.instrument_id)
                      return prev && pi ? <> · <Link to={`${site.base}/${pi.slug}#${prev.ref}`}>see {pi.short_title}, {prev.label}</Link></> : null
                    })()}
                  </li>
                ))}
                {items.length > shownItems.length && <li><Link to={`${site.base}/${d.slug}`}>and {items.length - shownItems.length} more</Link></li>}
              </ul>
              <div className="law-doc-foot">
                {target && <span>{d.kind === 'CORRIGENDUM' ? 'Corrects' : d.kind === 'ORDER' ? 'Amends' : 'Replaces'} <Link to={`${site.base}/${target.slug}`}>{target.short_title}</Link></span>}
                <OfficialLink inst={d} />
                <Link className="law-more" to={`${site.base}/${d.slug}`}>Open <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </article>
          )
        })}
      </div>
    </LawShell>
  )
}

/** /dpdp */
export const DpdpLatest = () => <LawLatest site={DPDP_SITE} />
/** /dpdp/:slug (a version, or /dpdp/notifications) */
export const DpdpVersion = () => <LawVersion site={DPDP_SITE} />
/** /cert-in */
export const CertInLatest = () => <LawLatest site={CERTIN_SITE} />
/** /cert-in/:slug (a version, or /cert-in/guidelines, /cert-in/documents) */
export const CertInVersion = () => <LawVersion site={CERTIN_SITE} />
