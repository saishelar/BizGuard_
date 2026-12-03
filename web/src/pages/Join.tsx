import { CircleAlert, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { Divider, SecurityNote, SocialButtons } from '../components/AuthBits'
import { EntryLayout } from '../components/EntryLayout'
import { InviteBanner } from '../components/InviteBits'
import { useTitle } from '../components/hooks'
import { ApiError } from '../lib/api'
import { pendingInvite, previewInvite, savePendingInvite, tokenFromHash, type PendingInvite } from '../lib/invite'
import { LoadingScreen } from '../components/LoadingScreen'

type State = { kind: 'loading' } | { kind: 'invalid'; message: string } | { kind: 'ok'; invite: PendingInvite }

/**
 * Landing spot for an owner's invite link: /join#t=<token>. Shows which business and role
 * the invite is for, then sends the person to create an account (email or Google).
 */
export function Join() {
  useTitle('Join a business')
  const navigate = useNavigate()
  const { me, session, signInWithGoogle, signOut } = useAuth()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [error, setError] = useState<string | null>(null)
  // Read once on first render (effects may run twice in development).
  const [token] = useState(() => tokenFromHash(window.location.hash) ?? pendingInvite()?.token ?? null)

  useEffect(() => {
    // Take the token out of the address bar and history once it has been read.
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
    // A second invite link opened in this same tab only changes the hash: start over with it.
    const onHash = () => { if (tokenFromHash(window.location.hash)) window.location.reload() }
    window.addEventListener('hashchange', onHash)
    if (!token) {
      setState({ kind: 'invalid', message: 'This invite link is incomplete. Open the full link from your invite, or ask the business owner to send a new one.' })
      return () => window.removeEventListener('hashchange', onHash)
    }
    let live = true
    previewInvite(token)
      .then((preview) => {
        if (!live) return
        const invite = { token, preview }
        savePendingInvite(invite)
        setState({ kind: 'ok', invite })
      })
      .catch((err) => {
        if (!live) return
        setState({ kind: 'invalid', message: err instanceof ApiError && err.status !== 0 ? err.message : 'We could not check this invite right now. Try again in a moment.' })
      })
    return () => { live = false; window.removeEventListener('hashchange', onHash) }
  }, [token])

  async function onGoogle() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    }
  }

  if (state.kind === 'loading') return <LoadingScreen label="Checking your invite" sub="Making sure the link is valid." />

  if (state.kind === 'invalid') {
    return (
      <EntryLayout>
        <p className="step-label">Team invite</p>
        <h1>This invite can't be used</h1>
        <p className="form-error" role="alert"><CircleAlert size={16} /> {state.message}</p>
        <p className="intro">Invites work once and expire after 7 days. The business owner can send a fresh one from their Team page.</p>
        <Link className="btn btn-secondary" to="/">Back to BizGuard</Link>
      </EntryLayout>
    )
  }

  const { invite } = state
  return (
    <EntryLayout>
      <p className="step-label">Team invite</p>
      <h1>Join {invite.preview.orgName}</h1>
      <p className="intro">You've been invited to this business's BizGuard workspace. Create your account with the email the invite was sent to.</p>
      <InviteBanner invite={invite} />
      {error && <p className="form-error" role="alert"><CircleAlert size={16} /> {error}</p>}

      {session && me ? (
        <div className="notice warn" role="status">
          <CircleAlert size={16} />
          <div>
            You're signed in to an account that already belongs to {me.organization?.name ?? 'a business'}. For now each BizGuard account belongs to one business,
            so sign out and create a new account with the invited email.
            <p style={{ marginTop: '0.75rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button>
            </p>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/register')}>Create account with email</button>
          <Divider>or</Divider>
          <SocialButtons onGoogle={onGoogle} busy={false} />
          <p className="switch">The link stays in this tab only. If you close it, open the invite link again.</p>
        </>
      )}
      <SecurityNote />
    </EntryLayout>
  )
}
