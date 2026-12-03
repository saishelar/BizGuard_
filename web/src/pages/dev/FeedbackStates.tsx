import { Route, Routes, Link } from 'react-router-dom'
import { ErrorCard, Notice } from '../../components/Feedback'
import { ERRORS } from '../../components/ErrorScreen'
import { LoadingScreen } from '../../components/LoadingScreen'
import { PublicError } from '../../components/PublicError'
import { LightBar } from '../../components/LightBits'
import { useTitle } from '../../components/hooks'
import { confirmDialog, toast, type ErrorKind } from '../../lib/feedback'

/**
 * Dev-only gallery (/states) of every error page, toast and dialog, so the whole feedback
 * system can be reviewed in one place. Not included in production builds.
 */
export default function FeedbackStates() {
  return (
    <Routes>
      <Route index element={<Gallery />} />
      <Route path="loading" element={<LoadingScreen />} />
      {(['404', '403', '500', '503'] as const).map((c) => (
        <Route key={c} path={c} element={<PublicError config={ERRORS[c]} onRetry={() => toast.info('Retry pressed', 'In the app this reloads the page.')} />} />
      ))}
    </Routes>
  )
}

const KINDS: { kind: ErrorKind; label: string; message?: string }[] = [
  { kind: 'validation', label: 'Validation', message: 'Enter a valid 15-character GSTIN, for example 27ABCDE1234F1Z5.' },
  { kind: 'auth', label: 'Authentication' },
  { kind: 'permission', label: 'Permission' },
  { kind: 'network', label: 'Network' },
  { kind: 'save', label: 'Save / update', message: 'We could not save the licence. Please try again.' },
  { kind: 'session', label: 'Session expired' },
]

function Gallery() {
  useTitle('Feedback states')
  const retry = { action: { label: 'Try again', onClick: () => toast.success('Saved', 'The second try worked.') } }
  return (
    <div className="lt err-page">
      <LightBar><Link to="/">Home</Link></LightBar>
      <main className="fb-gallery">
        <header><h1>Feedback states</h1><p>Every error page, toast and dialog BizGuard uses. Dev only.</p></header>

        <section className="fb-section">
          <h2>1 · Full-page errors</h2>
          <div className="fb-row">
            {(['404', '403', '500', '503'] as const).map((c) => (
              <Link key={c} className="btn btn-secondary btn-sm" to={`/states/${c}`}>{c} · {ERRORS[c].name}</Link>
            ))}
            <Link className="btn btn-secondary btn-sm" to="/states/loading">Loading screen</Link>
          </div>
        </section>

        <section className="fb-section">
          <h2>2 · Error toasts</h2>
          <div className="fb-row">
            {KINDS.map((k) => (
              <button key={k.kind} className="btn btn-secondary btn-sm"
                onClick={() => toast.kind(k.kind, k.message, k.kind === 'save' || k.kind === 'network' ? retry : undefined)}>{k.label}</button>
            ))}
          </div>
        </section>

        <section className="fb-section">
          <h2>3 · Common error component</h2>
          <ErrorCard message="We couldn't save the licence. Please try again." onRetry={() => toast.success('Licence saved')} />
        </section>

        <section className="fb-section">
          <h2>4 · Success, warning, information and confirm</h2>
          <div className="fb-row">
            <button className="btn btn-secondary btn-sm" onClick={() => toast.success('Licence added', 'Trade licence was added to your register.')}>Success</button>
            <button className="btn btn-secondary btn-sm" onClick={() => toast.warning('Licence expires soon', 'Your trade licence expires in 30 days.')}>Warning</button>
            <button className="btn btn-secondary btn-sm" onClick={() => toast.info('Potentially applicable', 'This requirement may apply based on your business profile. It needs review.')}>Information</button>
            <button className="btn btn-secondary btn-sm" onClick={async () => {
              const ok = await confirmDialog({ title: 'Delete this document?', message: 'This action cannot be undone.', confirmLabel: 'Delete', tone: 'danger' })
              if (ok) toast.success('Document deleted')
            }}>Confirm (delete)</button>
          </div>
          <Notice tone="warning" title="Renewal due">This licence expires in 30 days.</Notice>
          <Notice title="Needs review">This requirement is potentially applicable based on your business profile.</Notice>
        </section>
      </main>
    </div>
  )
}
