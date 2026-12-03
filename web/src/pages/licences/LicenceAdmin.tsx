import { CircleAlert, Plus, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError, Notice } from '../../components/Feedback'
import { VerificationBadge } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { api, ApiError } from '../../lib/api'
import { confirmDialog, toast } from '../../lib/feedback'
import { fmtDate } from '../../lib/licences'

interface AdminReq {
  requirement_id: number; code: string; version: number; name: string; kind: string; category: string; level: string; jurisdiction: string
  stage: string; obligation: string; summary: string; verification: 'VERIFIED' | 'NEEDS_VERIFICATION'; last_verified_on: string | null; status: string
  source_url: string | null; application_url: string | null; authority: { code: string; name: string } | null; change_reason: string | null
}
interface AdminRule { rule_code: string; requirement_code: string; condition: unknown; result: string; reason_text: string; next_step: string | null; active: boolean }
interface AdminData { requirements: AdminReq[]; rules: AdminRule[]; docCounts: [string, number][]; jurisdictions: { code: string; name: string; kind: string; coverage: string }[] }

const EMPTY_RULE = { ruleCode: '', requirementCode: '', result: 'POTENTIALLY_APPLICABLE', reasonText: '', nextStep: '', condition: '{\n  "all": [\n    { "field": "employees", "op": "gte", "value": 10 }\n  ]\n}' }

/**
 * Admin: the licence dataset (requirements, versions, rules, verification). Adding a rule or a new
 * version needs no code change; edits create a new version so history is kept.
 */
export function LicenceAdmin() {
  useTitle('Licence data')
  const [d, setD] = useState<AdminData | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [q, setQ] = useState('')
  const [rule, setRule] = useState(EMPTY_RULE)
  const [ruleErr, setRuleErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => { setError(null); api<AdminData>('/licences/admin').then(setD, setError) }, [])
  useEffect(load, [load])

  const live = useMemo(() => (d?.requirements ?? []).filter((r) => r.status === 'ACTIVE' || r.status === 'UNDER_REVIEW'), [d])
  const rows = live.filter((r) => !q.trim() || `${r.code} ${r.name} ${r.authority?.name ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  const docs = new Map(d?.docCounts ?? [])
  const ruleCount = (code: string) => (d?.rules ?? []).filter((x) => x.requirement_code === code && x.active).length
  const verified = live.filter((r) => r.verification === 'VERIFIED').length

  async function stamp(r: AdminReq, verification: 'VERIFIED' | 'NEEDS_VERIFICATION') {
    const ok = await confirmDialog({
      title: verification === 'VERIFIED' ? `Mark ${r.code} as checked today?` : `Mark ${r.code} as needing verification?`,
      message: verification === 'VERIFIED' ? 'Only do this after opening the official source and confirming the authority and links.' : 'Users will see "Source needs verification" on this record.',
      confirmLabel: 'Confirm',
    })
    if (!ok) return
    try {
      await api(`/licences/admin/requirements/${r.code}/verify`, { method: 'POST', body: JSON.stringify({ verification, note: verification === 'VERIFIED' ? `Re-checked by admin on ${new Date().toISOString().slice(0, 10)}` : 'Marked for re-verification by admin' }) })
      toast.success('Verification updated', r.code)
      load()
    } catch (err) { toast.fromError(err, { what: 'update verification' }) }
  }

  async function toggleRule(x: AdminRule) {
    try {
      await api(`/licences/admin/rules/${x.rule_code}/active`, { method: 'PUT', body: JSON.stringify({ active: !x.active }) })
      load()
    } catch (err) { toast.fromError(err, { what: 'change the rule' }) }
  }

  async function addRule(ev: FormEvent) {
    ev.preventDefault()
    let condition: unknown
    try { condition = JSON.parse(rule.condition) } catch { setRuleErr({ condition: 'The condition is not valid JSON' }); return }
    setBusy(true)
    setRuleErr({})
    try {
      await api('/licences/admin/rules', { method: 'POST', body: JSON.stringify({ ruleCode: rule.ruleCode.trim(), requirementCode: rule.requirementCode, condition, result: rule.result, reasonText: rule.reasonText.trim(), nextStep: rule.nextStep.trim() || null }) })
      toast.success('Rule added', 'It applies on the next evaluation; no deploy needed.')
      setRule(EMPTY_RULE)
      load()
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setRuleErr(Object.fromEntries(err.fields.map((f) => [f.field.split('.')[0], f.message])))
      toast.fromError(err, { what: 'add the rule' })
    } finally { setBusy(false) }
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Licence data</h1>
          <p>Requirements, versions, applicability rules and source verification. Changes here need no code change.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={load}><RefreshCw size={16} /> Refresh</button>
      </div>
      <Notice tone="info" title="Data quality rules">Never enter guessed links, fees, validity periods or document lists. If an official source cannot be confirmed, leave the field empty and keep the record at "Needs verification". Your account needs two-step verification for changes to save.</Notice>

      {!!error && <LoadError error={error} what="the licence data" onRetry={load} />}
      {!d && !error && <div className="skeleton ap-skel" />}

      {d && (
        <>
          <div className="lic-kpis lic-kpis-4">
            <div className="card lic-kpi"><span className="lic-kpi-n">{live.length}</span><span className="lic-kpi-l">Live requirements</span></div>
            <div className="card lic-kpi"><span className="lic-kpi-n">{verified}</span><span className="lic-kpi-l">Source-verified</span></div>
            <div className="card lic-kpi"><span className="lic-kpi-n">{d.rules.filter((r) => r.active).length}</span><span className="lic-kpi-l">Active rules</span></div>
            <div className="card lic-kpi"><span className="lic-kpi-n">{d.jurisdictions.filter((j) => j.coverage !== 'NOT_COVERED').length} / {d.jurisdictions.length}</span><span className="lic-kpi-l">Jurisdictions with coverage</span></div>
          </div>

          <section className="ap-group" aria-labelledby="adm-reqs">
            <div className="lic-panel-head">
              <h2 id="adm-reqs">Requirements</h2>
              <label className="lic-search"><span className="sr-only">Search requirements</span><input type="search" placeholder="Search code, name or authority" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Requirement</th><th scope="col">Where</th><th scope="col">Version</th><th scope="col">Source</th><th scope="col">Rules / docs</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.requirement_id}>
                      <td><Link to={`/app/licences/r/${r.code}`}>{r.name}</Link><span className="sub"><span className="code">{r.code}</span> · {r.authority?.name}</span></td>
                      <td className="muted">{r.jurisdiction} · {r.level.toLowerCase()}</td>
                      <td>v{r.version}{r.status === 'UNDER_REVIEW' && <span className="sub">Under review</span>}</td>
                      <td><VerificationBadge verification={r.verification} /><span className="sub">{r.last_verified_on ? `Checked ${fmtDate(r.last_verified_on)}` : 'Never checked'}</span></td>
                      <td>{ruleCount(r.code)} / {docs.get(r.code) ?? 0}</td>
                      <td className="lic-actions">
                        {r.source_url && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void stamp(r, 'VERIFIED')}><ShieldCheck size={15} /> Checked today</button>}
                        {r.verification === 'VERIFIED' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void stamp(r, 'NEEDS_VERIFICATION')}>Flag</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted lic-small">To change a requirement's content, publish a new version through POST /api/licences/admin/requirements: the old version is marked superseded and kept.</p>
          </section>

          <section className="ap-group" aria-labelledby="adm-rules">
            <h2 id="adm-rules">Applicability rules</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Rule</th><th scope="col">Requirement</th><th scope="col">Result</th><th scope="col">Reason</th><th scope="col">Active</th></tr></thead>
                <tbody>
                  {d.rules.map((x) => (
                    <tr key={x.rule_code}>
                      <td><span className="code">{x.rule_code}</span><details className="lic-cond"><summary>Condition</summary><pre>{JSON.stringify(x.condition, null, 2)}</pre></details></td>
                      <td className="muted">{x.requirement_code}</td>
                      <td>{x.result.replace(/_/g, ' ').toLowerCase()}</td>
                      <td className="lic-reason-cell">{x.reason_text}</td>
                      <td><button type="button" className={`lic-chip${x.active ? ' on' : ''}`} aria-pressed={x.active} onClick={() => void toggleRule(x)}>{x.active ? 'On' : 'Off'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card lic-panel" aria-labelledby="adm-add">
            <h2 id="adm-add" className="lic-side-h"><Plus size={17} aria-hidden="true" /> Add a rule</h2>
            <p className="muted lic-small">Conditions use all / any / not and leaves of {'{ field, op, value }'}. Fields are business profile columns; ops: equals, in, gte, gt, lte, lt, contains, contains_any, exists. A missing answer makes a leaf unknown, which shows as Needs verification.</p>
            <form className="form-grid" onSubmit={addRule} noValidate>
              <div className="field"><label htmlFor="r-code">Rule code</label><input id="r-code" placeholder="L50" value={rule.ruleCode} onChange={(e) => setRule({ ...rule, ruleCode: e.target.value })} aria-invalid={!!ruleErr.ruleCode} />{ruleErr.ruleCode && <p className="field-error">{ruleErr.ruleCode}</p>}</div>
              <div className="field"><label htmlFor="r-req">Requirement</label>
                <select id="r-req" value={rule.requirementCode} onChange={(e) => setRule({ ...rule, requirementCode: e.target.value })}>
                  <option value="">Choose…</option>
                  {live.map((r) => <option key={r.code} value={r.code}>{r.code} · {r.name}</option>)}
                </select>{ruleErr.requirementCode && <p className="field-error">{ruleErr.requirementCode}</p>}
              </div>
              <div className="field"><label htmlFor="r-res">Result when the condition holds</label>
                <select id="r-res" value={rule.result} onChange={(e) => setRule({ ...rule, result: e.target.value })}>
                  <option value="LIKELY_REQUIRED">Likely required</option><option value="POTENTIALLY_APPLICABLE">Potentially applicable</option><option value="NEEDS_VERIFICATION">Needs verification</option>
                </select>
              </div>
              <div className="field"><label htmlFor="r-next">Next step (optional)</label><input id="r-next" value={rule.nextStep} onChange={(e) => setRule({ ...rule, nextStep: e.target.value })} maxLength={300} /></div>
              <div className="field span-2"><label htmlFor="r-reason">Reason shown to the business (own words, hedged)</label><textarea id="r-reason" rows={2} value={rule.reasonText} onChange={(e) => setRule({ ...rule, reasonText: e.target.value })} maxLength={600} />{ruleErr.reasonText && <p className="field-error">{ruleErr.reasonText}</p>}</div>
              <div className="field span-2"><label htmlFor="r-cond">Condition (JSON)</label><textarea id="r-cond" className="lic-code" rows={7} spellCheck={false} value={rule.condition} onChange={(e) => setRule({ ...rule, condition: e.target.value })} />{ruleErr.condition && <p className="field-error"><CircleAlert size={14} /> {ruleErr.condition}</p>}</div>
              <div className="span-2 lic-form-actions"><button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Adding…' : 'Add rule'}</button></div>
            </form>
          </section>
        </>
      )}
    </>
  )
}
