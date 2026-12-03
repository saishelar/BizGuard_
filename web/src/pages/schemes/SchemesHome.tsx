import { ArrowRight, ClipboardList, Landmark, MapPinned, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { LoadingScreen } from '../../components/LoadingScreen'
import { SchemeCard, SchemeDisclaimer, SchemeTabs } from '../../components/SchemeBits'
import { Dropdown } from '../../components/form/Dropdown'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { toast } from '../../lib/feedback'
import { CATEGORY_LABEL, GROUP_LABEL, RESULT_META, type SchemeList, type SchemeListItem, type SchemeOptions, type SchemeResult } from '../../lib/schemes'

const FILTERS: (SchemeResult | 'ALL')[] = ['ALL', 'MAY_BE_ELIGIBLE', 'NEEDS_INFO', 'NOT_ELIGIBLE']

/** Shared by the finder and the state catalog. */
export function useSchemeActions(reload: () => void) {
  const [busy, setBusy] = useState<string | null>(null)
  const track = useCallback(async (s: SchemeListItem) => {
    setBusy(s.code)
    try {
      await api('/schemes/tracker', { method: 'POST', body: JSON.stringify({ schemeCode: s.code }) })
      toast.success('Saved to My applications', s.shortName ?? s.name)
      reload()
    } catch (err) {
      toast.fromError(err, { what: 'save this scheme' })
    } finally {
      setBusy(null)
    }
  }, [reload])
  return { busy, track }
}

/** Scheme finder: central schemes plus the business's own state, matched against its answers. */
export function SchemesHome() {
  useTitle('Government schemes')
  const { me } = useAuth()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const [data, setData] = useState<SchemeList | null>(null)
  const [opts, setOpts] = useState<SchemeOptions | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [filter, setFilter] = useState<SchemeResult | 'ALL'>('ALL')
  const [category, setCategory] = useState('ALL')
  const [group, setGroup] = useState('ALL')
  const [q, setQ] = useState('')

  const load = useCallback(() => {
    setError(null)
    Promise.all([api<SchemeList>('/schemes'), api<SchemeOptions>('/schemes/options')])
      .then(([list, o]) => { setData(list); setOpts(o) })
      .catch(setError)
  }, [])
  useEffect(load, [load])
  const { busy, track } = useSchemeActions(load)

  const items = data?.items ?? []
  const shown = useMemo(() => items.filter((s) =>
    (filter === 'ALL' || s.result === filter)
    && (category === 'ALL' || s.category === category)
    && (group === 'ALL' || s.targetGroups.includes(group))
    && (!q.trim() || `${s.name} ${s.shortName ?? ''} ${s.summary} ${s.authority}`.toLowerCase().includes(q.trim().toLowerCase())),
  ), [items, filter, category, group, q])
  const own = shown.filter((s) => s.level !== 'CENTRAL')
  const central = shown.filter((s) => s.level === 'CENTRAL')
  const ownState = opts?.states.find((st) => st.code === data?.state)

  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [data, filter, category, group, q])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page sch-page">
      <div className="page-head">
        <div>
          <h1>Government schemes</h1>
          <p>Loans, subsidies, grants and support you may be eligible for, with the reason for every check.</p>
        </div>
        {canEdit && <Link className="btn btn-primary btn-sm" to="/app/schemes/quiz"><ClipboardList size={16} /> {data?.quizDone ? 'Update my answers' : 'Answer a few questions'}</Link>}
      </div>
      <SchemeTabs />

      {!!error && <LoadError error={error} what="schemes" onRetry={load} />}
      {!data && !error && <LoadingScreen inline label="Matching schemes" sub="Checking your profile against each scheme's criteria" />}

      {data && (
        <>
          <div className="lic-kpis sch-kpis">
            {(['MAY_BE_ELIGIBLE', 'NEEDS_INFO', 'NOT_ELIGIBLE'] as SchemeResult[]).map((r) => (
              <button key={r} type="button" className={`card lic-kpi sch-kpi${filter === r ? ' on' : ''}`} onClick={() => setFilter(filter === r ? 'ALL' : r)} aria-pressed={filter === r}>
                <span className={`lic-kpi-icon ${r === 'MAY_BE_ELIGIBLE' ? 'ok' : r === 'NEEDS_INFO' ? 'warn' : ''}`}><Landmark size={18} /></span>
                <span className="lic-kpi-n">{data.counts[r] ?? 0}</span>
                <span className="lic-kpi-l">{RESULT_META[r].label}</span>
              </button>
            ))}
            <Link className="card lic-kpi" to="/app/schemes/states">
              <span className="lic-kpi-icon"><MapPinned size={18} /></span>
              <span className="lic-kpi-n">36</span>
              <span className="lic-kpi-l">States & UTs to browse</span>
            </Link>
          </div>

          {!data.state && (
            <Notice tone="info" title="Add your state to see state schemes">
              Only central schemes are shown until your business profile has a state. {canEdit && <Link to="/app/licences/setup">Add it in Set up my business</Link>}
            </Notice>
          )}
          {data.askNext.length > 0 && (
            <div className="sch-ask card" role="note">
              <div>
                <strong>Answer {data.askNext.length === 1 ? 'one question' : 'a few questions'} to settle {data.counts.NEEDS_INFO} scheme{data.counts.NEEDS_INFO === 1 ? '' : 's'}</strong>
                <p>{data.askNext.map((a) => a.label).join(' · ')}</p>
              </div>
              {canEdit && <Link className="btn btn-secondary btn-sm" to="/app/schemes/quiz">Answer now <ArrowRight size={15} /></Link>}
            </div>
          )}

          <div className="lic-toolbar" role="search">
            <div className="lic-chips" role="group" aria-label="Filter by result">
              {FILTERS.map((f) => (
                <button key={f} type="button" className={`lic-chip${filter === f ? ' on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f === 'ALL' ? 'All' : RESULT_META[f].label} <span>{f === 'ALL' ? items.length : data.counts[f] ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="lic-tools">
              <label className="lic-search">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">Search schemes</span>
                <input type="search" placeholder="Search scheme or department" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <Dropdown compact hideLabel id="sch-cat" label="Type of support" value={category} onChange={setCategory}
                options={[{ value: 'ALL', label: 'All types' }, ...(opts?.categories ?? []).map((c) => ({ value: c, label: CATEGORY_LABEL[c] ?? c }))]} />
              <Dropdown compact hideLabel id="sch-group" label="For" value={group} onChange={setGroup}
                options={[{ value: 'ALL', label: 'Everyone' }, ...(opts?.groups ?? []).map((g) => ({ value: g, label: GROUP_LABEL[g] ?? g }))]} />
            </div>
          </div>

          {shown.length === 0 && <div className="card empty"><p>No schemes match these filters.</p></div>}

          {own.length > 0 && (
            <section className="sch-section">
              <h2>{data.stateName} schemes <span>{own.length}</span></h2>
              <div className="sch-grid">{own.map((s) => <SchemeCard key={s.code} s={s} stateName={data.stateName} onTrack={track} busy={busy === s.code} canEdit={canEdit} />)}</div>
            </section>
          )}
          {data.state && ownState?.coverage === 'CENTRAL_ONLY' && (
            <Notice tone="info" title={`No ${ownState.name} scheme listed yet`}>
              Central schemes below apply across India. {ownState.helpText}{' '}
              {ownState.helpUrl && <a href={ownState.helpUrl} target="_blank" rel="noopener noreferrer">Official page</a>}
            </Notice>
          )}
          {central.length > 0 && (
            <section className="sch-section">
              <h2>Central schemes <span>{central.length}</span></h2>
              <div className="sch-grid">{central.map((s) => <SchemeCard key={s.code} s={s} onTrack={track} busy={busy === s.code} canEdit={canEdit} />)}</div>
            </section>
          )}
          <SchemeDisclaimer />
        </>
      )}
    </div>
  )
}
