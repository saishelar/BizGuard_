import { Briefcase, Check, CircleAlert, Copy, Link2, MailPlus, ShieldCheck, UserRound, UserRoundCog } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/context'
import { FieldError } from '../components/AuthBits'
import { Dropdown } from '../components/form/Dropdown'
import { ErrorScreen, fullPageError } from '../components/ErrorScreen'
import { LoadError } from '../components/Feedback'
import { useTitle } from '../components/hooks'
import { Badge } from '../components/StatusBadge'
import { api, ApiError, ROLE_LABEL, type Role } from '../lib/api'
import { confirmDialog, toast } from '../lib/feedback'
import { LoadingScreen } from '../components/LoadingScreen'

type CaStatus = 'none' | 'pending' | 'verified' | 'rejected'
interface Member { user_id: string; name: string; username: string | null; role: Role; ca_verification: CaStatus; created_at: string }
interface Invite { invite_id: string; email: string; role: Role; created_at: string; expires_at: string }
interface TeamData { members: Member[]; invites: Invite[]; me: { role: Role; caVerification: CaStatus } }

const INVITE_ROLES = [
  { value: 'COMPLIANCE_MANAGER', label: 'Compliance manager', hint: 'Can edit the business profile and manage tasks', icon: <UserRoundCog size={18} /> },
  { value: 'EMPLOYEE', label: 'Employee', hint: 'Works on assigned tasks and uploads evidence', icon: <UserRound size={18} /> },
  { value: 'CONSULTANT', label: 'CA / consultant', hint: 'Read-only: can view, cannot change anything', icon: <Briefcase size={18} /> },
]

const date = (s: string) => new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** Shown next to a consultant's name. "Verified CA" means an admin checked the ICAI number. */
export function CaBadge({ status }: { status: CaStatus }) {
  if (status === 'verified') return <Badge tone="ok"><ShieldCheck /> Verified CA</Badge>
  if (status === 'pending') return <Badge tone="review">CA check pending</Badge>
  return <Badge>Not verified</Badge>
}

export function Team() {
  useTitle('Team')
  const { me } = useAuth()
  const [data, setData] = useState<TeamData | null>(null)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(() => {
    setError(null)
    api<TeamData>('/team').then(setData, setError)
  }, [])
  useEffect(load, [load])

  if (!me) return null
  const isOwner = me.user.role === 'OWNER'

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team</h1>
          <p>
            {isOwner
              ? 'Invite the people who work on compliance with you. Only you can add or remove people.'
              : `People in ${me.organization?.name ?? 'this business'}. The business owner manages who has access.`}
          </p>
        </div>
      </div>

      {!!error && <LoadError error={error} what="your team" onRetry={load} />}

      {me.user.role === 'CONSULTANT' && data && <CaMembershipCard status={data.me.caVerification} onSaved={load} />}
      {isOwner && <InviteForm onSent={load} />}

      {!data && !error && <LoadingScreen inline label="Loading your team" sub="Members and pending invites" />}
      {data && (
        <>
          <h2 className="team-h2">Members <span className="muted">{data.members.length}</span></h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Role</th>
                  <th scope="col">Joined</th>
                  {isOwner && <th scope="col"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.members.map((m) => (
                  <tr key={m.user_id}>
                    <td>
                      {m.name}{m.user_id === me.user.userId && <span className="muted"> (you)</span>}
                      {m.username && <span className="sub">@{m.username}</span>}
                    </td>
                    <td>
                      <span className="team-role">
                        <Badge tone={m.role === 'OWNER' ? 'info' : 'neutral'}>{ROLE_LABEL[m.role]}</Badge>
                        {m.role === 'CONSULTANT' && <CaBadge status={m.ca_verification} />}
                      </span>
                    </td>
                    <td>{date(m.created_at)}</td>
                    {isOwner && (
                      <td className="num">
                        {m.role !== 'OWNER' && m.user_id !== me.user.userId && <RemoveButton member={m} onDone={load} />}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isOwner && (
            <>
              <h2 className="team-h2">Pending invites <span className="muted">{data.invites.length}</span></h2>
              {data.invites.length === 0 ? (
                <p className="muted">No open invites. Links expire after 7 days and work once.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Expires</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                    </thead>
                    <tbody>
                      {data.invites.map((i) => (
                        <tr key={i.invite_id}>
                          <td>{i.email}</td>
                          <td><Badge>{ROLE_LABEL[i.role]}</Badge></td>
                          <td>{date(i.expires_at)}</td>
                          <td className="num"><RevokeButton invite={i} onDone={load} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          <p className="team-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              CAs and consultants get read-only access: they can view the profile, evidence and tasks, but cannot change them.
              A "Verified CA" badge means a BizGuard admin checked their ICAI membership number. It is not an endorsement of their advice.
            </span>
          </p>
        </>
      )}
    </>
  )
}

/** Owner: invite by email. The link is shown once, to copy and send yourself. */
function InviteForm({ onSent }: { onSent: () => void }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('EMPLOYEE')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [sent, setSent] = useState<{ email: string; url: string; emailed: boolean } | null>(null)
  const [copied, setCopied] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const addr = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) return setFieldError('Enter a valid email')
    setFieldError(undefined)
    setBusy(true)
    try {
      const res = await api<{ inviteUrl: string; emailed?: boolean }>('/team/invites', { method: 'POST', body: JSON.stringify({ email: addr, role }) })
      setSent({ email: addr, url: res.inviteUrl, emailed: !!res.emailed })
      setCopied(false)
      setEmail('')
      onSent()
    } catch (err) {
      if (err instanceof ApiError && err.fields.length) setFieldError(err.fields[0]!.message)
      else setError(err instanceof Error ? err.message : 'Could not create the invite.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!sent) return
    try {
      await navigator.clipboard.writeText(sent.url)
      setCopied(true)
    } catch {
      setError('Copy failed. Select the link and copy it by hand.')
    }
  }

  return (
    <section className="card team-invite" aria-labelledby="invite-h">
      <div className="team-invite-head">
        <span className="team-icon" aria-hidden="true"><MailPlus size={20} /></span>
        <div>
          <h2 id="invite-h">Invite someone</h2>
          <p className="muted">They create their account from the link, using this email address.</p>
        </div>
      </div>
      {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}
      <form className="team-invite-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="invite-email">Email</label>
          <input id="invite-email" type="email" autoComplete="off" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? 'invite-email-error' : undefined} placeholder="name@business.in" />
          <FieldError id="invite-email-error" msg={fieldError} />
        </div>
        <Dropdown id="invite-role" label="Role" value={role} onChange={setRole} options={INVITE_ROLES} />
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create invite link'}</button>
      </form>

      {sent && (
        <div className="invite-link" role="status">
          <p><Link2 size={16} aria-hidden="true" /> {sent.emailed ? <>Invite emailed to <strong>{sent.email}</strong>. You can also copy the link: for security it is shown only once.</> : <>Invite link for <strong>{sent.email}</strong>. Copy it now and send it to them: for security it is shown only once. (Automatic invite emails start once SMTP is set up.)</>}</p>
          <div className="invite-link-row">
            <input readOnly value={sent.url} aria-label="Invite link" onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void copy()}>
              {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy</>}
            </button>
          </div>
          <p className="muted">Send it yourself by email or WhatsApp. It works once and expires in 7 days. Lost it? Create a new invite; the old link stops working.</p>
        </div>
      )}
    </section>
  )
}

/** Removing someone asks first in the shared confirm dialog; the result shows as a toast. */
function RemoveButton({ member, onDone }: { member: Member; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  async function remove() {
    const first = member.name.split(' ')[0]
    const ok = await confirmDialog({
      title: `Remove ${member.name}?`,
      message: `${first} loses access to this business straight away. You can invite them again later.`,
      confirmLabel: `Remove ${first}`, tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await api(`/team/members/${member.user_id}`, { method: 'DELETE' })
      toast.success(`${first} was removed`, 'They can no longer open this business.')
      onDone()
    } catch (err) {
      toast.fromError(err, { what: `remove ${first}`, retry: () => void remove() })
    } finally {
      setBusy(false)
    }
  }
  return <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove'}</button>
}

function RevokeButton({ invite, onDone }: { invite: Invite; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  async function revoke() {
    const ok = await confirmDialog({
      title: 'Revoke this invite?',
      message: 'The invite link stops working at once. You can send a new invite any time.',
      confirmLabel: 'Revoke invite', tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await api(`/team/invites/${invite.invite_id}`, { method: 'DELETE' })
      toast.success('Invite revoked', 'The link no longer works.')
      onDone()
    } catch (err) {
      toast.fromError(err, { what: 'revoke the invite', retry: () => void revoke() })
    } finally {
      setBusy(false)
    }
  }
  return <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void revoke()}>{busy ? 'Revoking…' : 'Revoke'}</button>
}

/** Consultant: submit the ICAI membership number so an admin can check it. */
function CaMembershipCard({ status, onSaved }: { status: CaStatus; onSaved: () => void }) {
  const [no, setNo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [editing, setEditing] = useState(status === 'none' || status === 'rejected')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(no)) return setError('Enter the 6-digit ICAI membership number')
    setBusy(true)
    setError(undefined)
    try {
      await api('/team/ca-membership', { method: 'PUT', body: JSON.stringify({ membershipNo: no }) })
      setEditing(false)
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError && err.fields.length ? err.fields[0]!.message : err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card team-invite" aria-labelledby="ca-h">
      <div className="team-invite-head">
        <span className="team-icon" aria-hidden="true"><ShieldCheck size={20} /></span>
        <div>
          <h2 id="ca-h">CA verification <CaBadge status={status} /></h2>
          <p className="muted">
            {status === 'verified' && 'A BizGuard admin checked your ICAI membership number. Clients see a "Verified CA" badge next to your name.'}
            {status === 'pending' && 'Thanks. A BizGuard admin will check your number against the ICAI member records. This is a manual check.'}
            {status === 'rejected' && 'We could not match that membership number. Check it and submit again.'}
            {status === 'none' && 'Optional. Add your ICAI membership number and a BizGuard admin will check it. Clients then see a "Verified CA" badge.'}
          </p>
        </div>
      </div>
      {editing ? (
        <form className="team-invite-form ca-form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor="icai">ICAI membership number</label>
            <input id="icai" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="6 digits" value={no}
              onChange={(e) => setNo(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-invalid={Boolean(error)} aria-describedby={error ? 'icai-error' : undefined} />
            <FieldError id="icai-error" msg={error} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit for checking'}</button>
        </form>
      ) : (
        status !== 'verified' && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>Change number</button>
      )}
    </section>
  )
}
