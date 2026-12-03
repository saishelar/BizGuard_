import { ArrowLeft, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Disclaimer } from '../../components/Disclaimer'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { LoadingScreen } from '../../components/LoadingScreen'
import { useTitle } from '../../components/hooks'
import { daysText, fmtDate, LEVEL_LABEL, RESULT_META, STATUS_LABEL, type LicenceItem } from '../../lib/licences'
import { useOverview } from './LicencesHome'

const HELD = new Set(['ACTIVE', 'APPROVED', 'RENEWAL_DUE', 'RENEWAL_IN_PROGRESS'])

/**
 * One-page licence summary to share with a bank, investor or CA. "Save as PDF" uses the browser's
 * print dialog, so the file is made on the user's device. It describes readiness, never compliance.
 */
export function LicenceReport() {
  useTitle('Licence report')
  const { data, error, load } = useOverview()
  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  if (error) return <LoadError error={error} what="the report" onRetry={load} />
  if (!data) return <LoadingScreen inline label="Preparing your report" sub="Gathering licences and dates" />

  const flagged = data.items.filter((i) => i.result !== 'NOT_INDICATED' && !i.outOfArea)
  const held = data.items.filter((i) => i.instance && HELD.has(i.instance.status))
  const inProgress = data.items.filter((i) => i.instance && !HELD.has(i.instance.status))
  const missing = flagged.filter((i) => i.result === 'LIKELY_REQUIRED' && (!i.instance || !HELD.has(i.instance.status)))
  const docsShort = data.items.filter((i) => i.instance && i.instance.docsRequired > i.instance.docsDone)
  const s = data.summary
  const generated = new Date().toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <div className="lic-report">
      <div className="lic-report-bar no-print">
        <Link to="/app/licences" className="small-link"><ArrowLeft size={15} /> Licences</Link>
        <span className="grow" />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={16} /> Print or save as PDF</button>
      </div>

      <article className="card lic-report-page">
        <header className="lic-report-head">
          <div>
            <p className="lic-kicker">BizGuard licence readiness report</p>
            <h1>{data.business?.name ?? 'Your business'}</h1>
            <p className="muted">{[data.business?.city, data.business?.state].filter(Boolean).join(', ') || 'Location not set'}{data.business?.sector && ` · ${data.business.sector}`}</p>
          </div>
          <div className="lic-report-meta"><span>Generated {generated}</span><span>Coverage: central{data.coverage.coveredStates.length ? ` + ${data.coverage.coveredStates.join(', ')}` : ''}</span></div>
        </header>

        <section className="lic-report-stats" aria-label="Summary">
          <div><b>{s.likely}</b><span>likely required</span></div>
          <div><b>{s.potential}</b><span>potentially applicable</span></div>
          <div><b>{s.needsVerification}</b><span>need verification</span></div>
          <div><b>{held.length}</b><span>held (per your register)</span></div>
          <div><b>{missing.length}</b><span>likely required, not held</span></div>
        </section>

        <section>
          <h2>1. What may apply, and why</h2>
          {flagged.length === 0 ? <p className="muted">Nothing flagged for the current business answers.</p> : (
            <table className="lic-report-table">
              <thead><tr><th>Requirement</th><th>Result</th><th>Why BizGuard flagged it</th><th>Source</th></tr></thead>
              <tbody>{flagged.map((i) => (
                <tr key={i.code}>
                  <td><b>{i.name}</b><small>{i.authority?.name ?? '–'} · {LEVEL_LABEL[i.level]}</small></td>
                  <td>{RESULT_META[i.result].label}</td>
                  <td>{reason(i)}</td>
                  <td>{i.verification === 'VERIFIED' ? `Checked${i.lastVerifiedOn ? ` ${fmtDate(i.lastVerifiedOn)}` : ''}` : 'Needs verification'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>

        <section>
          <h2>2. What the business holds</h2>
          {held.length === 0 ? <p className="muted">No licences are recorded as held in the register.</p> : (
            <table className="lic-report-table">
              <thead><tr><th>Licence / registration</th><th>Number</th><th>Status</th><th>Expiry</th></tr></thead>
              <tbody>{held.map((i) => (
                <tr key={i.code}>
                  <td><b>{i.name}</b><small>{i.authority?.name ?? '–'}</small></td>
                  <td>{i.instance!.licenceNumber ?? '–'}</td>
                  <td>{STATUS_LABEL[i.instance!.status] ?? i.instance!.status}</td>
                  <td>{i.instance!.expiresOn ? <>{fmtDate(i.instance!.expiresOn)}<small>{daysText(i.instance!.expiry.daysLeft)}</small></> : 'No expiry recorded'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {inProgress.length > 0 && (
            <p className="lic-report-note"><b>Applications in progress:</b> {inProgress.map((i) => `${i.name} (${(STATUS_LABEL[i.instance!.status] ?? i.instance!.status).toLowerCase()})`).join('; ')}.</p>
          )}
        </section>

        <section>
          <h2>3. What is missing</h2>
          {missing.length === 0 && docsShort.length === 0 ? <p className="muted">Nothing likely required is missing from the register, and no checklist documents are outstanding.</p> : (
            <ul className="lic-report-list">
              {missing.map((i) => <li key={i.code}><b>{i.name}</b> is likely required and is {i.instance ? `at "${(STATUS_LABEL[i.instance.status] ?? i.instance.status).toLowerCase()}"` : 'not in the register'}.</li>)}
              {docsShort.map((i) => <li key={`d-${i.code}`}><b>{i.name}</b>: {i.instance!.docsDone} of {i.instance!.docsRequired} checklist documents added.</li>)}
            </ul>
          )}
        </section>

        <footer className="lic-report-foot">
          <p><b>About this report.</b> It is produced from the business's own answers and register entries, checked against BizGuard's rules for central requirements and the states listed above. Records marked "Needs verification" could not be confirmed against an official source. It is not legal advice and does not certify compliance; confirm every item with the issuing authority or a professional.</p>
          <Disclaimer />
        </footer>
      </article>
    </div>
  )
}

function reason(i: LicenceItem) {
  if (i.reasons[0]) return i.reasons[0].reason
  if (i.missing.length) return `More information needed: ${i.missing.join(', ')}.`
  return i.summary
}
