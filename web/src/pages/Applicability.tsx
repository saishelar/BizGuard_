import { ArrowRight, ExternalLink, FileSearch, Info, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { Disclaimer } from '../components/Disclaimer'
import { HexPattern } from '../components/Honeycomb'
import { Badge, StatusBadge } from '../components/StatusBadge'
import { ErrorScreen, fullPageError } from '../components/ErrorScreen'
import { LoadError } from '../components/Feedback'
import { useTitle } from '../components/hooks'
import { api } from '../lib/api'
import { requirementRows, resultParts, type ApplicabilityResponse, type FrameworkResult, type Label } from '../lib/applicability'
import { RankedBars, SegmentedBar } from '../components/charts'
import { LoadingScreen } from '../components/LoadingScreen'

const TYPE_LABEL: Record<FrameworkResult['type'], string> = {
  LEGAL: 'Legal obligation', VOLUNTARY: 'Voluntary standard', CHECKLIST: 'Checklist',
}

const GROUPS: { labels: Label[]; title: string; sub: string }[] = [
  { labels: ['APPLICABLE', 'POTENTIALLY_APPLICABLE'], title: 'Likely to matter for you', sub: 'Your answers match the conditions for these. Check the reasons, then read the requirements.' },
  { labels: ['NEEDS_REVIEW'], title: 'Needs a closer look', sub: 'Whether these apply depends on details we did not ask about. Confirm with the official text or an adviser.' },
]

const fmt = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** FR: applicability results with reasons. Rules are data; this page only shows what the engine returned. */
export function Applicability() {
  useTitle('Applicability')
  const { me } = useAuth()
  const [data, setData] = useState<ApplicabilityResponse | null>(null)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(() => {
    setError(null)
    setData(null)
    api<ApplicabilityResponse>('/applicability').then(setData, setError)
  }, [])
  useEffect(load, [load])

  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const flagged = data?.results.filter((r) => r.label !== 'NOT_APPLICABLE') ?? []
  const notApplicable = data?.results.filter((r) => r.label === 'NOT_APPLICABLE') ?? []
  const count = (l: Label[]) => data?.results.filter((r) => l.includes(r.label)).length ?? 0

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  return (
    <>
      <div className="page-head">
        <div>
          <h1>What may apply to your business</h1>
          <p>Based on your business profile. Every result shows the rule and reason behind it.</p>
        </div>
        {data && <button className="btn btn-secondary btn-sm" onClick={load}><RotateCw size={16} /> Check again</button>}
      </div>

      {!!error && <LoadError error={error} what="your results" onRetry={load} />}

      {!data && !error && <LoadingScreen inline label="Checking what may apply" sub="Running your answers through the rules" />}

      {data && !data.profileComplete && (
        <div className="card empty">
          <HexPattern />
          <div className="icon-tile"><FileSearch size={20} /></div>
          <p>Finish your business profile first. The rules look at how you handle data, your legal structure and registrations.</p>
          {canEdit
            ? <Link className="btn btn-primary btn-sm" to="/app/onboarding">Continue profile <ArrowRight size={16} /></Link>
            : <p>Ask the business owner to complete the profile.</p>}
        </div>
      )}

      {data && data.profileComplete && (
        <>
          <div className="ch-grid">
            <section className="card ch-card" aria-labelledby="ap-split">
              <div className="ch-card-head">
                <div>
                  <h2 id="ap-split">How your frameworks split</h2>
                  <p>{data.results.length} frameworks checked against your profile.</p>
                </div>
              </div>
              <div className="ch-hero"><b>{count(['APPLICABLE', 'POTENTIALLY_APPLICABLE'])}</b><span>likely to matter for your business</span></div>
              <SegmentedBar parts={resultParts(data.results)} unit="framework" label="Applicability results" />
            </section>
            <section className="card ch-card" aria-labelledby="ap-reqs">
              <div className="ch-card-head">
                <div>
                  <h2 id="ap-reqs">Requirements to check</h2>
                  <p>Per framework that may matter or needs review.</p>
                </div>
              </div>
              <RankedBars rows={requirementRows(data.results)} empty="No framework is flagged yet." />
            </section>
          </div>

          {flagged.length === 0 && (
            <div className="card empty">
              <HexPattern />
              <p>No rule flagged a framework for your current profile. That is not a confirmation that nothing applies: check your answers and the framework library.</p>
            </div>
          )}

          {GROUPS.map((g) => {
            const items = flagged.filter((r) => g.labels.includes(r.label))
            if (!items.length) return null
            return (
              <section key={g.title} className="ap-group" aria-labelledby={`ap-${g.labels[0]}`}>
                <h2 id={`ap-${g.labels[0]}`}>{g.title}</h2>
                <p className="ap-group-sub">{g.sub}</p>
                <div className="ap-list">
                  {items.map((r) => <ResultCard key={r.code} r={r} />)}
                </div>
              </section>
            )
          })}

          {notApplicable.length > 0 && (
            <section className="ap-group" aria-labelledby="ap-none">
              <h2 id="ap-none">Not flagged by your answers</h2>
              <p className="ap-group-sub">No rule matched your profile for these. If your business changes, update your profile and check again.</p>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">Framework</th><th scope="col">Type</th><th scope="col">Result</th></tr></thead>
                  <tbody>
                    {notApplicable.map((r) => (
                      <tr key={r.code}>
                        <td>{r.name}<span className="sub">{r.category}</span></td>
                        <td className="muted">{TYPE_LABEL[r.type]}</td>
                        <td><StatusBadge status={r.label} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <p className="ap-foot">
            <Info size={15} aria-hidden="true" />
            <span>
              <strong><Disclaimer /></strong> Results come from stored rules that are still being reviewed, so treat them as a starting point.
              Checked {fmt(data.evaluatedAt)}{data.profileUpdatedAt && <>, using your profile from {fmt(data.profileUpdatedAt)}</>}.
              {canEdit && <> <Link to="/app/onboarding">Update your profile</Link>.</>}
            </span>
          </p>
        </>
      )}
    </>
  )
}

function ResultCard({ r }: { r: FrameworkResult }) {
  return (
    <article className="card ap-card">
      <div className="ap-card-head">
        <div>
          <h3>{r.name}</h3>
          <p className="ap-meta">{r.category} · {TYPE_LABEL[r.type]}{r.placeholder && ' · Placeholder, not assessed yet'}</p>
        </div>
        <StatusBadge status={r.label} />
      </div>
      {r.description && <p className="ap-desc">{r.description}</p>}

      <div className="ap-why">
        <p className="ap-why-k">Why this showed up</p>
        <ul>
          {r.reasons.map((x) => (
            <li key={x.ruleCode}>
              <span className="code">{x.ruleCode}</span>
              <span>{x.reason}</span>
              {x.sourceUrl && (
                <a href={x.sourceUrl} target="_blank" rel="noopener noreferrer" className="ap-src" aria-label={`Source for rule ${x.ruleCode} (opens in a new tab)`}>
                  Source <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="ap-actions">
        {r.requirementCount > 0
          ? <Badge tone="neutral">{r.requirementCount} requirement{r.requirementCount === 1 ? '' : 's'} to check</Badge>
          : <Badge tone="neutral">Requirements not added yet</Badge>}
        {r.lawPath && <Link className="btn btn-secondary btn-sm" to={r.lawPath}>Read the law in plain language <ArrowRight size={15} /></Link>}
        <Link className="btn btn-ghost btn-sm" to="/app/library">See in library</Link>
      </div>
    </article>
  )
}
