import { ArrowUp, BadgeCheck, Ban, FileLock2, Lock, ShieldCheck, Trash2, UserCheck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Leaves, LightLogo } from '../components/LightBits'
import { useTitle } from '../components/hooks'

/** Keep in sync with server/src/legal.ts; bump both when the text changes materially. */
export const TERMS_VERSION = '2026-12-03'
export const PRIVACY_VERSION = '2026-12-03.2'

/** Placeholder until a real contact is set up. Replace before real users sign up. */
const CONTACT = 'privacy@your-bizguard-domain (to be set up before launch)'

interface TocItem { id: string; text: string; n: string }

/**
 * Editorial layout: a paper card on a botanical frame, a faint grid, a large ghost number,
 * a record column (status, version) with a contents list that follows your reading,
 * a reading-progress line and sections that fade in.
 */
function LegalPage({ title, version, index, summary, children }: {
  title: string; version: string; index: string; summary: { icon: ReactNode; text: string }[]; children: ReactNode
}) {
  const article = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [toc, setToc] = useState<TocItem[]>([])
  const [active, setActive] = useState<string>('')
  const [progress, setProgress] = useState(0)
  const [showTop, setShowTop] = useState(false)
  const [menu, setMenu] = useState(false)

  // Give every section heading an id and build the contents list from them.
  useEffect(() => {
    const root = article.current
    if (!root) return
    const heads = [...root.querySelectorAll('h2')]
    heads.forEach((h) => { h.id = h.id || (h.textContent ?? '').toLowerCase().replace(/^[0-9.\s]+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') })
    setToc(heads.map((h, i) => ({ id: h.id, text: (h.textContent ?? '').replace(/^[0-9]+\.\s*/, ''), n: String(i + 1).padStart(2, '0') })))

    // Reveal blocks as they scroll into view.
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target) } })
    }, { threshold: 0.08 })
    ;[...root.children].forEach((el) => { el.classList.add('legal-reveal'); reveal.observe(el) })

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0)
      setShowTop(window.scrollY > 600)
      // Active section: the last heading above 30% of the viewport; at the very bottom, the last one.
      const atEnd = max > 0 && window.scrollY >= max - 4
      let current = heads[0]?.id ?? ''
      for (const h of heads) if (h.getBoundingClientRect().top <= window.innerHeight * 0.3) current = h.id
      setActive(atEnd ? heads[heads.length - 1]?.id ?? current : current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { reveal.disconnect(); window.removeEventListener('scroll', onScroll) }
  }, [])

  useEffect(() => {
    if (!menu) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [menu])

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    setActive(id)
  }

  return (
    <div className="lt legal-page ed">
      <div className="legal-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <div className="ed-frame">
        <Leaves className="ed-leaves top" />
        <Leaves className="ed-leaves bottom" />
        <article className="ed-paper">
          <header className="ed-top">
            <LightLogo />
            <div className="ed-menu" ref={menuRef}>
              <button type="button" className="ed-menu-btn lt-fx" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                {menu ? 'Close' : 'Menu'}
              </button>
              {menu && (
                <nav className="ed-menu-pop" role="menu" aria-label="Site">
                  <Link role="menuitem" to="/">Home</Link>
                  <Link role="menuitem" to="/terms">Terms of Use</Link>
                  <Link role="menuitem" to="/privacy">Privacy Notice</Link>
                  <Link role="menuitem" to="/sign-in">Sign in</Link>
                  <Link role="menuitem" to="/register">Create account</Link>
                </nav>
              )}
            </div>
          </header>

          <div className="ed-hero">
            <span className="ed-ghost" aria-hidden="true">{index}</span>
            <p className="ed-eyebrow"><span className="ed-rule" aria-hidden="true" />BG / {index}</p>
            <h1>{title}</h1>
          </div>

          <div className="ed-body">
            <aside className="ed-side">
              <dl className="ed-record">
                <div><dt>Record status</dt><dd><span className="ed-dot" aria-hidden="true" />Draft</dd></div>
                <div><dt>Version</dt><dd>{version}</dd></div>
                <div><dt>Applies to</dt><dd>India · DPDP Act 2023</dd></div>
              </dl>
              <nav className="ed-toc" aria-label="On this page">
                <p className="ed-label">On this page</p>
                <ol>
                  {toc.map((t) => (
                    <li key={t.id}>
                      <button type="button" className={active === t.id ? 'on' : undefined} onClick={() => go(t.id)} aria-current={active === t.id ? 'true' : undefined}>
                        <span className="ed-n">{t.n}</span>{t.text}
                      </button>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            <div className="ed-main">
              <section className="ed-short" aria-label="In short">
                <p className="ed-label">In short</p>
                <ul>
                  {summary.map((s) => <li key={s.text}><span className="ed-icon">{s.icon}</span><span>{s.text}</span></li>)}
                </ul>
              </section>
              <p className="ed-note">
                A draft written for a student project. Have it reviewed by a qualified professional before BizGuard is offered to real customers.
              </p>
              <div className="legal-article ed-article" ref={article}>{children}</div>
              <footer className="ed-foot">
                <Link to="/terms" className="btn btn-secondary btn-sm">Terms of Use</Link>
                <Link to="/privacy" className="btn btn-secondary btn-sm">Privacy Notice</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Create account</Link>
              </footer>
            </div>
          </div>
        </article>
      </div>
      <button type="button" className={`btn btn-primary legal-top${showTop ? ' show' : ''}`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top">
        <ArrowUp size={18} />
      </button>
    </div>
  )
}

export function Terms() {
  useTitle('Terms of Use')
  return (
    <LegalPage title="Terms of Use" version={TERMS_VERSION} index="01" summary={[
      { icon: <BadgeCheck size={18} />, text: 'BizGuard shows what may apply and how ready you are. It does not certify compliance or give legal advice.' },
      { icon: <UserCheck size={18} />, text: 'You must be 18+ and allowed to act for your business. Keep your password private.' },
      { icon: <FileLock2 size={18} />, text: 'Your documents stay yours. We only use them to run BizGuard for you.' },
      { icon: <Ban size={18} />, text: "Don't try to break the security or see another business's data." },
    ]}>
      <h2>1. What BizGuard is</h2>
      <p>
        BizGuard helps micro, small and medium enterprises in India see which compliance requirements and government
        schemes <strong>may</strong> apply to them, keep proof (documents) against those requirements, and track gaps and
        tasks. Results come from a curated set of rules and a published scoring formula.
      </p>
      <h2>2. What BizGuard is not</h2>
      <ul>
        <li>BizGuard gives a <strong>readiness assessment</strong>. It does not certify that your business is compliant with any law or standard.</li>
        <li>It is not legal, tax or financial advice, and does not replace a chartered accountant, lawyer or auditor.</li>
        <li>Rules are a curated sample written in plain language. Always confirm important decisions against the official source and with a professional.</li>
      </ul>
      <h2>3. Your account</h2>
      <ul>
        <li>You must be at least 18 and authorised to act for the business you register.</li>
        <li>Give accurate information and keep your password private. Tell us straight away if you think someone else has accessed your account.</li>
        <li>You are responsible for what happens under your account and for the people you invite to your workspace.</li>
      </ul>
      <h2>4. Your data and documents</h2>
      <ul>
        <li>You keep ownership of the information and documents you add. You allow us to store and process them only to provide BizGuard to you.</li>
        <li>Only upload documents you are entitled to share. Do not upload other people's personal data unless you have a lawful basis to do so.</li>
        <li>How we handle personal data is explained in the <Link to="/privacy">Privacy Notice</Link>.</li>
      </ul>
      <h2>5. Acceptable use</h2>
      <p>Do not try to break, overload, probe or bypass the security of BizGuard; access another business's data; upload malware; or use the service for anything unlawful. We may suspend accounts that do.</p>
      <h2>6. Availability and changes</h2>
      <p>This is a project build and may change, pause or lose data. Keep your own copies of important documents. We may update these terms; if the change is material, we will ask you to accept the new version.</p>
      <h2>7. Liability</h2>
      <p>To the extent the law allows, BizGuard is provided "as is", and we are not liable for decisions you make based on its results, or for indirect losses.</p>
      <h2>8. Ending your account</h2>
      <p>You can stop using BizGuard and ask us to delete your account at any time (see the Privacy Notice). We may close accounts that break these terms.</p>
      <h2>9. Law</h2>
      <p>These terms are governed by the laws of India.</p>
      <h2>10. Contact</h2>
      <p>Questions about these terms: {CONTACT}.</p>
    </LegalPage>
  )
}

export function Privacy() {
  useTitle('Privacy Notice')
  return (
    <LegalPage title="Privacy Notice" version={PRIVACY_VERSION} index="02" summary={[
      { icon: <ShieldCheck size={18} />, text: 'We collect only what we need to check your readiness, and never sell your data.' },
      { icon: <Lock size={18} />, text: 'Encrypted connections, hashed passwords, and each business sealed off from the others.' },
      { icon: <UserCheck size={18} />, text: 'Sensitive details like social category are optional and used only to match schemes.' },
      { icon: <Trash2 size={18} />, text: 'Ask to see, correct or delete your data at any time.' },
    ]}>
      <p>
        This notice explains what personal data BizGuard collects, why, and your rights, in line with India's Digital
        Personal Data Protection Act, 2023. When you agree to it at sign-up, we record the version and the time.
      </p>
      <h2>1. Who is responsible</h2>
      <p>BizGuard (an MCA student project) decides how your personal data is used. Contact for privacy questions and grievances: {CONTACT}.</p>
      <h2>2. What we collect</h2>
      <table className="legal-table">
        <thead><tr><th scope="col">Data</th><th scope="col">Why</th><th scope="col">Required?</th></tr></thead>
        <tbody>
          <tr><td>Name, username, email, password</td><td>To create and secure your account. The password is stored only as a secure hash by our sign-in provider.</td><td>Yes</td></tr>
          <tr><td>Business details: name, sector, legal structure, location, size, establishment date</td><td>To work out which requirements may apply and to calculate readiness.</td><td>Yes</td></tr>
          <tr><td>Business phone number</td><td>To contact you about your account and important reminders. Never sold or used for marketing calls.</td><td>Yes</td></tr>
          <tr><td>How the business handles data and systems (yes/no answers)</td><td>To check data-protection and cybersecurity requirements.</td><td>Yes</td></tr>
          <tr><td>Turnover and investment ranges, registrations, certifications</td><td>To estimate your MSME class and match schemes.</td><td>No (can skip)</td></tr>
          <tr><td>Women-led, social category</td><td>Only to match schemes that depend on them. Never shown to others.</td><td>No ("Prefer not to say")</td></tr>
          <tr><td>PAN, GSTIN, Udyam number</td><td>Format checks and scheme readiness. Added on your profile page only if you choose.</td><td>No</td></tr>
          <tr><td>Documents you upload</td><td>As proof against requirements.</td><td>No</td></tr>
          <tr><td>Sign-in and activity records (time, action)</td><td>Security, preventing misuse, and an audit trail.</td><td>Automatic</td></tr>
        </tbody>
      </table>
      <p>If you sign in with Google, we receive your name and email from Google. We do not get your Google password.</p>
      <h2>3. Who can see it</h2>
      <ul>
        <li>Only members of your own business workspace, according to their role. Each business's data is separated in the database itself.</li>
        <li>Our service providers that run the platform for us (hosting, database, file storage, sign-in, email), under their security terms.</li>
        <li>We do not sell personal data or use it for advertising.</li>
      </ul>
      <h2>4. How we protect it</h2>
      <ul>
        <li>Encrypted connections (HTTPS) everywhere; passwords stored only as hashes.</li>
        <li>Database rules that stop one business from reading another's records; documents in private storage.</li>
        <li>Strict checks on everything sent to our server, limits on repeated sign-in attempts, and activity logs.</li>
      </ul>
      <h2>5. How long we keep it</h2>
      <p>For as long as your account is active. If you delete your account, we delete or anonymise your personal data within 30 days, except records we must keep by law or to resolve disputes.</p>
      <h2>6. Your rights</h2>
      <ul>
        <li>Get a summary of the personal data we hold about you.</li>
        <li>Correct, complete or update it.</li>
        <li>Withdraw consent and ask for deletion (this will close your account).</li>
        <li>Raise a grievance, and if not resolved, approach the Data Protection Board of India.</li>
        <li>Nominate someone to exercise these rights if you are unable to.</li>
      </ul>
      <p>To use any of these rights, write to {CONTACT}. Optional details (such as social category or product emails) can be changed or withdrawn at any time without closing your account.</p>
      <h2>7. Children</h2>
      <p>BizGuard is for adults acting for a business. We do not knowingly collect children's data for our own purposes. If your business handles children's data, BizGuard only records that fact, not the data itself.</p>
      <h2>8. Changes</h2>
      <p>If we change this notice materially, we will show the new version and ask for your agreement again.</p>
    </LegalPage>
  )
}
