import { MailPlus, Users } from 'lucide-react'
import type { PendingInvite } from '../lib/invite'
import { roleLabel } from '../lib/invite'

/** "You're joining X as Y": shown on the join, register and finish-account pages. */
export function InviteBanner({ invite }: { invite: PendingInvite }) {
  const { orgName, role, inviterName, emailHint } = invite.preview
  return (
    <div className="invite-card" role="note">
      <span className="invite-icon" aria-hidden="true"><Users size={20} /></span>
      <div>
        <p className="invite-kicker">Invite{inviterName ? ` from ${inviterName}` : ''}</p>
        <p className="invite-org">{orgName}</p>
        <p className="invite-meta">Joining as <strong>{roleLabel(role)}</strong> · sent to <strong>{emailHint}</strong></p>
      </div>
    </div>
  )
}

/** Shown when someone picks Employee or CA without an invite: those accounts are created by invite only. */
export function InviteOnlyNotice({ consultant }: { consultant: boolean }) {
  return (
    <div className="notice warn invite-only" role="status">
      <MailPlus size={16} />
      <div>
        <strong>Ask your business owner to invite you.</strong>{' '}
        {consultant
          ? 'A CA or consultant works inside a client’s workspace, so the business you advise sends you a link from its Team page.'
          : 'Employees join their business’s existing workspace. The owner sends you a link from the Team page, and you create your account from that link.'}
      </div>
    </div>
  )
}
