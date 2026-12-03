import { ArrowLeft, ExternalLink, Landmark, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { LoadingScreen } from '../../components/LoadingScreen'
import { SchemeCard, SchemeDisclaimer, SchemeTabs } from '../../components/SchemeBits'
import { Dropdown } from '../../components/form/Dropdown'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import type { SchemeList, SchemeOptions } from '../../lib/schemes'
import { useSchemeActions } from './SchemesHome'

/** Every state and UT, with what BizGuard holds for each; pick one to see its schemes. */
export function SchemeStates() {
  const { code } = useParams()
  useTitle(code ? 'State schemes' : 'Schemes by state')
  const navigate = useNavigate()
  const { me } = useAuth()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const [opts, setOpts] = useState<SchemeOptions | null>(null)
  const [list, setList] = useState<SchemeList | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [q, setQ] = useState('')

  const load = useCallback(() => {
    setError(null)
    setList(null)
    Promise.all([api<SchemeOptions>('/schemes/options'), code ? api<SchemeList>(`/schemes?state=${encodeURIComponent(code)}`) : Promise.resolve(null)])
      .then(([o, l]) => { setOpts(o); setList(l) })
      .catch(setError)
  }, [code])
  useEffect(load, [load])
  const { busy, track } = useSchemeActions(load)

  const states = useMemo(() => (opts?.states ?? []).filter((s) => !q.trim() || s.name.toLowerCase().includes(q.trim().toLowerCase())), [opts, q])
  const current = opts?.states.find((s) => s.code === code)
  const most = Math.max(1, ...(opts?.states ?? []).map((s) => s.schemes))
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [opts, list, q])

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page sch-page">
      <div className="page-head">
        <div>
          <h1>{current ? `${current.name}: schemes` : 'Schemes in every state and UT'}</h1>
          <p>{current ? 'State or UT schemes, compared with your answers. Central schemes apply here too.' : `All 28 states and 8 union territories. ${opts?.centralCount ?? ''} central schemes apply everywhere.`}</p>
        </div>
        {current && <Link className="btn btn-secondary btn-sm" to="/app/schemes/states"><ArrowLeft size={16} /> All states</Link>}
      </div>
      <SchemeTabs />

      {!!error && <LoadError error={error} what="schemes" onRetry={load} />}
      {!opts && !error && <LoadingScreen inline label="Loading states" sub="Gathering schemes for all 36 states and UTs" />}

      {opts && !code && (
        <>
          <div className="lic-toolbar sch-states-tools">
            <p className="sch-muted">Bars show how many of each state's own schemes BizGuard lists. Every state also gets the central schemes.</p>
            <label className="lic-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Search states</span>
              <input type="search" placeholder="Search a state or UT" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>
          {(['STATE', 'UT'] as const).map((kind) => {
            const group = states.filter((s) => s.kind === kind)
            if (!group.length) return null
            return (
              <section key={kind} className="sch-section">
                <h2>{kind === 'STATE' ? 'States' : 'Union territories'} <span>{group.length}</span></h2>
                <ul className="sch-states">
                  {group.map((s) => (
                    <li key={s.code} data-reveal>
                      <Link to={`/app/schemes/states/${s.code}`} className={`sch-state${s.schemes ? '' : ' none'}`}>
                        <span className="sch-state-name">{s.name}</span>
                        <span className="sch-state-bar" aria-hidden="true"><i style={{ width: `${(s.schemes / most) * 100}%` }} /></span>
                        <span className="sch-state-n">{s.schemes > 0 ? `${s.schemes} own scheme${s.schemes === 1 ? '' : 's'}` : 'Central schemes only'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}

      {opts && code && !current && <div className="card empty"><p>We could not find that state or UT.</p></div>}

      {opts && current && (
        <>
          <div className="lic-toolbar">
            <Dropdown compact hideLabel id="sch-state" label="State or UT" value={current.code} onChange={(v) => navigate(`/app/schemes/states/${v}`)}
              options={opts.states.map((s) => ({ value: s.code, label: s.name }))} />
          </div>
          {!list && <LoadingScreen inline label={`Loading ${current.name}`} />}
          {list && (
            <>
              {list.items.length === 0 && (
                <Notice tone="info" title={`No ${current.name}-specific scheme listed yet`}>
                  The central schemes apply here. {current.helpText}{' '}
                  {current.helpUrl && <a href={current.helpUrl} target="_blank" rel="noopener noreferrer">Official page <ExternalLink size={12} aria-hidden="true" /></a>}
                </Notice>
              )}
              {list.items.length > 0 && list.state && list.state !== current.code && (
                <Notice tone="info" title="Your business is in another state">
                  These schemes are for businesses in {current.name}. They show as "Other state" against your profile, which is in {list.stateName}.
                </Notice>
              )}
              <div className="sch-grid">{list.items.map((s) => <SchemeCard key={s.code} s={s} stateName={current.name} onTrack={track} busy={busy === s.code} canEdit={canEdit} />)}</div>
              <p className="sch-also"><Landmark size={16} aria-hidden="true" /> {opts.centralCount} central schemes also apply in {current.name}. <Link to="/app/schemes">See them in the finder</Link></p>
              <SchemeDisclaimer />
            </>
          )}
        </>
      )}
    </div>
  )
}
