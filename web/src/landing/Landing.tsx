import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowLeft, ArrowRight, ChevronDown, Menu, Plus, ShieldCheck, Star, X, Zap } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/dm-sans'
import { useAuth } from '../auth/context'
import './landing.css'
import { TrackSlider } from './TrackSlider'
import { FooterLogo } from './FooterLogo'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const ShieldScene = lazy(() => import('./three/ShieldScene'))
const DiscRow = lazy(() => import('./three/DiscRow'))

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function useNearView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setNear(e?.isIntersecting ?? false), { rootMargin: '200px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, near] as const
}

function Logo({ size = 'md' }: { size?: 'md' | 'xl' }) {
  return <span className={`lp-logo lp-logo-${size}`} aria-label="bizguard">bizguard</span>
}

/** Small pale-mint coin, like the ones in the reference cards. */
function Coin({ label }: { label: string }) {
  return <span className="lp-coin">{label}</span>
}

/* ---------------- Content ---------------- */

const TONE_COLOR: Record<string, string> = { green: '#2A996F', purple: '#481264', orange: '#EF8C55', teal: '#4BA8B8' }

const CARDS = [
  {
    tab: 'Applicability', tone: 'green', title: 'See what applies',
    points: ['Results in minutes from one business profile', 'Every result shows the reason behind it', 'Sourced rules for DPDP, CERT-In and ISO 27001'],
    cta: 'Check what applies', fine: 'Results show what may apply to your business. They are a readiness check, not a legal opinion.',
    coins: ['GST', 'PAN', 'DPDP', 'ISO'],
  },
  {
    tab: 'Evidence', tone: 'purple', title: 'Keep your proof',
    points: ['Upload documents against each requirement', 'Track review and expiry dates', 'Private storage for your business only'],
    cta: 'Add your proof', fine: 'Files are stored privately and are visible only to members of your business.',
    coins: ['Policy', 'Consent', 'Udyam', 'TAN'],
  },
  {
    tab: 'Gaps', tone: 'orange', title: 'Close your gaps',
    points: ['Missing proof becomes a ranked to-do list', 'Assign owners, due dates and priorities', 'Biggest gaps always come first'],
    cta: 'See my gaps', fine: 'Gaps are ranked by requirement weight and how much proof is missing.',
    coins: ['EPF', 'ESIC', 'IEC', 'ITR'],
  },
  {
    tab: 'Score', tone: 'teal', title: 'Know your score',
    points: ['A readiness score for each framework', 'Published formula you can explain', 'Watch it rise as you add proof'],
    cta: 'Get my score', fine: 'Readiness = Σ(weight × evidence score) ÷ Σ weight × 100.',
    coins: ['56%', '72%', '38%', '90%'],
  },
]

const FEATURES = [
  { bg: '#D6F3FB', title: 'Applicability, explained', points: ['One profile, every framework checked', 'A plain reason beside every result', 'Rules stored as data, never guessed'], cta: 'Check eligibility', vis: 'tile' },
  { bg: '#D7FFE9', title: 'Proof in one place,\nnot ten folders', points: ['Link each document to a requirement', 'Review and expiry dates tracked for you', 'Private storage per business'], cta: 'Get started', vis: 'docs' },
  { bg: '#DEFFD4', title: 'Gaps, ranked for you', points: ['See exactly what proof is missing', 'Most important gaps come first', 'Turn any gap into a task'], cta: 'See my gaps', vis: 'pills' },
  { bg: '#E4ECFB', title: 'A score you can explain', points: ['Weighted by how critical each requirement is', 'Expired documents stop counting', 'Watch the bars rise as you add proof'], cta: 'See my score', vis: 'bars' },
  { bg: '#FBF9D6', title: 'Deadlines, zero surprises', points: ['Review and renewal dates in one view', 'Reminders before documents expire', 'A clear owner for every task'], cta: 'Plan my tasks', vis: 'ring' },
]

const STORIES = [
  {
    name: 'Sharma Traders', place: 'Pune, Maharashtra',
    quote: '“Sharma Traders thought GST and Udyam were enough. BizGuard showed two more frameworks that may apply, and why.”',
    body: 'Sharma Traders is a 12-person retail business that takes UPI and card payments and keeps a customer list for its loyalty scheme. Its profile flagged the DPDP Act as potentially applicable because it handles personal data, and CERT-In directions for review. The gap list put a missing data-correction procedure first. After adding three documents, its DPDP readiness moved from 32% to 56%.',
  },
  {
    name: 'Asha Textiles', place: 'Surat, Gujarat',
    quote: '“Asha Textiles found its Udyam registration was never recorded, and fixed it the same week.”',
    body: 'Asha Textiles is a family-run manufacturer with 40 workers. Its profile showed Udyam registration as not recorded, so the MSME checklist came back as Applicable with that reason. The owner uploaded the certificate, assigned the remaining EPF and ESIC proofs to the office manager, and watched the checklist reach 100% in a week.',
  },
  {
    name: 'Kiran Foods', place: 'Kochi, Kerala',
    quote: '“Kiran Foods used its readiness score to prepare before meeting its CA, not after.”',
    body: 'Kiran Foods runs a small online store for packaged snacks. Because it accepts online payments and stores customer addresses, its results included payment security for review and DPDP as potentially applicable. Its owner exported the gap list and walked into the CA meeting with a clear plan and the right documents.',
  },
]

const PLAN = [
  { day: 1, title: 'Create your profile', text: 'Answer a few questions about your business. PAN, GSTIN and Udyam numbers are format-checked as you go.' },
  { day: 2, title: 'Review what applies', text: 'Read each framework’s result and its reason. Anything marked “Needs review” gets a note to confirm with your CA.' },
  { day: 4, title: 'Upload your first proof', text: 'Start with what you already have: registrations, policies and certificates. Each one is linked to a requirement.' },
  { day: 7, title: 'Assign the gaps', text: 'Turn missing proof into tasks with owners, due dates and priorities, so nothing depends on one person’s memory.' },
  { day: 10, title: 'Fill the critical gaps', text: 'Critical requirements count three times as much, so closing them moves your score the most.' },
  { day: 13, title: 'Check expiry dates', text: 'Make sure nothing is about to expire. Expired documents stop counting toward readiness.' },
  { day: 15, title: 'Readiness review', text: 'Your score, your gaps and your proof in one place, ready to take to your CA or auditor. Well done.' },
]

const QUICK = [
  { title: 'Check readiness', text: 'Answer a few questions and see what may apply, with reasons.', cta: 'Start', to: '/register' },
  { title: 'Upload proof', text: 'Link documents to requirements and track expiry dates.', cta: 'Get started', to: '/register' },
  { title: 'See your score', text: 'A published formula, so every number can be explained.', cta: 'Learn more', to: '/register' },
  { title: 'Sign in', text: 'Already registered? Pick up where your team left off.', cta: 'Sign in', to: '/sign-in' },
]

/* ---------------- Feature visuals ---------------- */

function FeatureVisual({ kind }: { kind: string }) {
  if (kind === 'tile')
    return (
      <div className="lp-fv lp-fv-tile">
        <div className="lp-tile marble-blue"><span className="lp-tile-mini">b</span><i className="lp-dot d1" /><i className="lp-dot d2" /><i className="lp-dot d3" /></div>
      </div>
    )
  if (kind === 'docs')
    return (
      <div className="lp-fv lp-fv-docs">
        <div className="lp-dcard c1"><b>Privacy notice</b><span>DPDP</span><span>Verified</span></div>
        <div className="lp-dcard c2"><b>Udyam cert</b><span>MSME</span><span>Submitted</span></div>
        <div className="lp-dcard c3"><b>Consent log</b><span>DPDP</span><span>Partial</span></div>
        <div className="lp-dcard c4"><b>Backup test</b><span>ISO</span><span>Missing</span></div>
      </div>
    )
  if (kind === 'pills')
    return (
      <div className="lp-fv lp-fv-pills marble-green">
        {[['Missing', 'Biggest gap', 'p1'], ['Partial', 'Needs more', 'p2'], ['Submitted', 'Awaiting check', 'p3'], ['Verified', 'Fully counted', 'p4']].map(([a, b, c]) => (
          <div className={`lp-pillrow ${c}`} key={a}><b>{a}</b><span>{b}</span></div>
        ))}
        <span className="lp-pill-b">b</span>
      </div>
    )
  if (kind === 'bars')
    return (
      <div className="lp-fv lp-fv-bars">
        {['purple', 'orange', 'teal'].map((t, i) => (
          <div className={`lp-cap lp-cap-${t}`} key={t}>
            <div className="lp-cap-fill marble" style={{ height: `${[48, 64, 86][i]}%` }} />
            {i === 2 && <span className="lp-cap-plus"><Plus size={22} /></span>}
          </div>
        ))}
      </div>
    )
  return (
    <div className="lp-fv lp-fv-ring">
      <div className="lp-ring marble-yellow"><i className="o" /><i className="p" /></div>
      <i className="lp-ring-dot t1" /><i className="lp-ring-dot t2" />
    </div>
  )
}

/* ---------------- Page ---------------- */

export default function Landing() {
  const { me } = useAuth()
  const root = useRef<HTMLDivElement>(null)
  const heroProgress = useRef(0)
  const discShift = useRef(0)
  const marqueeRef = useRef<HTMLDivElement>(null)
  const [heroRef, heroNear] = useNearView<HTMLDivElement>()
  const [discRef, discNear] = useNearView<HTMLDivElement>()
  const [card, setCard] = useState(0)
  const [story, setStory] = useState(0)
  const [plan, setPlan] = useState(0)
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    document.title = 'BizGuard · MSME compliance readiness'
  }, [])

  // Discs and the giant headline are always moving; scroll speed pushes them faster, and
  // scrolling up reverses them, easing back to the gentle drift when scrolling stops.
  useEffect(() => {
    if (reducedMotion()) return
    let raf = 0
    let last = performance.now()
    let lastY = window.scrollY
    let boost = 0
    let x = 0
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      const y = window.scrollY
      const v = dt > 0 ? (y - lastY) / dt : 0
      lastY = y
      boost += (Math.max(-2500, Math.min(2500, v)) - boost) * 0.1
      x += (55 + boost * 0.55) * dt
      const track = marqueeRef.current
      const seg = (track?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0
      if (track && seg > 0) {
        const off = ((x % seg) + seg) % seg
        track.style.transform = `translate3d(${-off}px, 0, 0)`
      }
      discShift.current = -x * 0.75
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Scale the whole desktop layout with the window, like the reference: at 1280px wide the page
  // uses 76% of its base sizes; at 1920px about 1.14x. Phones keep their own layout (k = 1).
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const apply = () => {
      const w = window.innerWidth
      const k = w < 900 ? 1 : Math.min(1.3, Math.max(0.66, (w / 1280) * 0.76))
      el.style.setProperty('--k', k.toFixed(4))
    }
    apply()
    window.addEventListener('resize', apply)
    return () => window.removeEventListener('resize', apply)
  }, [])

  useGSAP(
    () => {
      if (reducedMotion()) {
        heroProgress.current = 1
        return
      }
      const mm = gsap.matchMedia()

      // Badge ring spins with scroll.
      gsap.to('.lp-badge-ring', { rotate: 360, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 } })

      // Feature card (pinned): the visuals scroll up as one column, the text crossfades and the
      // background blends between the five colours, all tied to scroll position.
      const card = document.querySelector<HTMLElement>('.lp-fcard')
      const col = document.querySelector<HTMLElement>('.lp-fcard-col')
      const win = document.querySelector<HTMLElement>('.lp-fcard-window')
      const texts = gsap.utils.toArray<HTMLElement>('.lp-fcard-copy')
      const colour = gsap.utils.interpolate(FEATURES.map((x) => x.bg))
      const last = FEATURES.length - 1
      const paint = (pr: number) => {
        const pos = pr * last
        if (col && win) col.style.transform = `translate3d(0, ${-pos * win.clientHeight}px, 0)`
        if (card) card.style.backgroundColor = colour(pr)
        texts.forEach((el, i) => {
          const o = Math.max(0, Math.min(1, 1 - Math.abs(pos - i) * 1.4))
          el.style.opacity = String(o)
          el.style.transform = `translate3d(0, ${(i - pos) * 24}px, 0)`
          el.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
          el.setAttribute('aria-hidden', String(o <= 0.5))
          el.querySelector('a')?.setAttribute('tabindex', o > 0.5 ? '0' : '-1')
        })
      }
      ScrollTrigger.create({
        trigger: '.lp-features', start: 'top top', end: `+=${FEATURES.length * 80}%`, pin: true, scrub: true,
        onUpdate: (st) => paint(st.progress),
        onRefresh: (st) => paint(st.progress),
      })

      // Gentle rise-in for blocks below the fold.
      gsap.utils.toArray<HTMLElement>('.lp-rise').forEach((el) => {
        gsap.fromTo(el, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } })
      })

      // Web fonts can arrive after the first layout and change section heights; re-measure
      // every scroll trigger once they are ready so pins and reveals line up.
      document.fonts?.ready.then(() => ScrollTrigger.refresh())

      return () => mm.revert()
    },
    { scope: root },
  )

  const active = CARDS[card]!
  const s = STORIES[story]!
  const p = PLAN[plan]!

  return (
    <div className="lp" ref={root}>
      <a className="lp-skip" href="#main">Skip to content</a>

      {/* ---------- Nav ---------- */}
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-inner">
          <Link to="/" aria-label="BizGuard home" className="lp-nav-logo"><Logo /></Link>
          <nav className={`lp-links${menu ? ' open' : ''}`} aria-label="Sections" onClick={() => setMenu(false)}>
            <a href="#how">How it works <ChevronDown size={14} /></a>
            <a href="#features">Features <ChevronDown size={14} /></a>
            <a href="#stories">Stories <ChevronDown size={14} /></a>
            <a href="#plan">15-day plan <ChevronDown size={14} /></a>
            <a href="#start">Get started <ChevronDown size={14} /></a>
          </nav>
          <div className="lp-nav-cta">
            {me ? (
              <Link className="lp-btn" to="/app">Open BizGuard</Link>
            ) : (
              <>
                <Link className="lp-btn lp-hide-sm" to="/sign-in">Sign in</Link>
                <Link className="lp-btn" to="/register">Check readiness</Link>
              </>
            )}
            <button className="lp-menu" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero: coins drop into the shield ---------- */}
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1>Compliance without the guesswork!</h1>
              <p>See what applies to your business, with proof and zero legal jargon.</p>
              <Link className="lp-btn" to="/register">Check readiness <ArrowRight size={16} /></Link>
              <div className="lp-badge" aria-hidden="true">
                <svg className="lp-badge-ring" viewBox="0 0 120 120">
                  <defs><path id="lp-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
                  <text><textPath href="#lp-circle">Readiness, not certification • Readiness, not certification •</textPath></text>
                </svg>
                <ShieldCheck className="lp-badge-icon" size={26} strokeWidth={2.2} />
              </div>
            </div>
            <div className="lp-hero-stage" ref={heroRef}>
              <Suspense fallback={<div className="lp-stage-fallback" />}>
                <ShieldScene progress={heroProgress} active={heroNear} autoplay={!reducedMotion()} />
              </Suspense>
            </div>
          </div>
        </section>

        {/* ---------- Stacked card carousel ---------- */}
        <section className="lp-stack" id="how">
          <div className="lp-wrap">
            <div className="lp-stack-cards lp-rise">
              {CARDS.map((c, i) => {
                const offset = (i - card + CARDS.length) % CARDS.length
                return <div key={c.tab} className={`lp-scard lp-scard-${c.tone}`} style={{ ['--o' as string]: offset }} aria-hidden={offset !== 0} />
              })}
              <article className={`lp-scard-front lp-scard-${active.tone}`} key={card}>
                <div className="lp-scard-vis">
                  <div className="lp-dash-circle">
                    {active.coins.map((c) => <Coin key={c} label={c} />)}
                  </div>
                </div>
                <div className="lp-scard-copy">
                  <h2>{active.title}</h2>
                  <ul>{active.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                  <Link className="lp-btn lp-btn-sm" to="/register">{active.cta}</Link>
                  <p className="lp-fine">{active.fine}</p>
                  <a className="lp-fine-link" href="#features">See how it works</a>
                </div>
              </article>
            </div>
            <TrackSlider
              label="What BizGuard does"
              items={CARDS.map((c) => ({ label: c.tab, color: TONE_COLOR[c.tone]! }))}
              index={card}
              onChange={setCard}
            />
                    </div>
        </section>

        {/* ---------- Discs + marquee ---------- */}
        <section className="lp-marquee" aria-label="Prove your readiness with bizguard">
          <div className="lp-discs" ref={discRef}>
            <Suspense fallback={null}>
              <DiscRow shift={discShift} active={discNear} />
            </Suspense>
          </div>
          <div className="lp-marquee-text" aria-hidden="true">
            <div className="lp-marquee-track" ref={marqueeRef}>
              {[0, 1, 2, 3].map((k) => (
                <span key={k}>Prove your readiness with bizguard <i>b</i> </span>
              ))}
            </div>
          </div>
          <p className="lp-facts">Set up in 10 minutes&nbsp; • &nbsp;Results with reasons&nbsp; • &nbsp;Readiness in 15 days</p>
        </section>

        {/* ---------- Pinned feature card: visuals scroll up as one column, text crossfades ---------- */}
        <section className="lp-features" id="features">
          <div className="lp-fcard" style={{ background: FEATURES[0]!.bg }}>
            <div className="lp-fcard-texts">
              {FEATURES.map((x, i) => (
                <div className="lp-fcard-copy" key={x.title} style={{ opacity: i === 0 ? 1 : 0 }} aria-hidden={i !== 0}>
                  <h2>{x.title.split('\n').map((l, j) => <span key={j}>{l}<br /></span>)}</h2>
                  <ul>{x.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                  <Link className="lp-btn" to="/register" tabIndex={i === 0 ? 0 : -1}>{x.cta}</Link>
                </div>
              ))}
            </div>
            <div className="lp-fcard-window" aria-hidden="true">
              <div className="lp-fcard-col">
                {FEATURES.map((x) => (
                  <div className="lp-fcard-slot" key={x.title}><FeatureVisual kind={x.vis} /></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Stories ---------- */}
        <section className="lp-stories" id="stories">
          <div className="lp-wrap">
            <h2 className="lp-rise">Every business has a story</h2>
            <div className="lp-rise lp-story-track">
              <TrackSlider
                label="Sample stories"
                light
                items={STORIES.map((x) => ({ label: x.name.split(' ')[0]!, color: '#65FBA8' }))}
                index={story}
                onChange={setStory}
              />
            </div>
            <div className="lp-story" key={story}>
              <div>
                <p className="lp-quote">{s.quote}</p>
                <p className="lp-story-body">{s.body}</p>
                <p className="lp-sample-note">Illustrative example, not a real customer.</p>
              </div>
              <div className="lp-story-cards">
                <div className="lp-sc lp-sc-green" />
                <div className="lp-sc lp-sc-coral" />
                <div className="lp-sc lp-sc-dark" />
                <div className="lp-sc lp-sc-front">
                  <div className="lp-sc-photo"><span>{s.name.split(' ').map((w) => w[0]).join('')}</span></div>
                  <div className="lp-sc-foot">
                    <div><b>{s.name}</b><span>{s.place}</span></div>
                    <div className="lp-sc-stars"><span className="lp-stars-row">{[0, 1, 2, 3, 4].map((k) => <Star key={k} size={12} fill="currentColor" />)}</span><span className="lp-sc-logo">bizguard</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Start today + comparison ---------- */}
        <section className="lp-apply" id="start">
          <div className="lp-apply-band">
            <h2>Start Today</h2>
            <p>Get your first results in about 10 minutes*</p>
          </div>
          <div className="lp-apply-panel">
            <div className="lp-wrap lp-apply-grid">
              <div className="lp-apply-art" aria-hidden="true">
                <div className="lp-apply-shield" />
                <div className="lp-apply-badge marble-orange"><Zap size={34} /><span>Readiness checked</span></div>
                <div className="lp-apply-coins"><i /><i /><i /></div>
              </div>
              <table className="lp-compare">
                <thead>
                  <tr><th scope="col">What BizGuard does</th><th scope="col">What stays with your CA</th></tr>
                </thead>
                <tbody>
                  <tr><td>Finds what may apply</td><td>Confirms legal applicability</td></tr>
                  <tr><td>Collects and tracks your proof</td><td>Reviews documents in depth</td></tr>
                  <tr><td>Ranks gaps and assigns tasks</td><td>Advises on remedies</td></tr>
                  <tr><td>Scores readiness with a published formula</td><td>Certifies or files on your behalf</td></tr>
                </tbody>
              </table>
            </div>

            {/* ---------- 15-day plan ---------- */}
            <div className="lp-wrap" id="plan">
              <div className="lp-plan">
                <div className="lp-plan-copy">
                  <h2>Ready in 15 days</h2>
                  <p>Getting organised shouldn’t take months. Follow this plan and you’ll have your proof, your gaps and your score in one place in 15 days or less.</p>
                  <div className="lp-plan-step" key={plan}>
                    <h3>{p.title}</h3>
                    <p>{p.text}</p>
                  </div>
                  <div className="lp-plan-nav">
                    <button className="lp-round" aria-label="Previous step" onClick={() => setPlan((v) => Math.max(0, v - 1))}><ArrowLeft size={16} /></button>
                    <button className="lp-round" aria-label="Next step" onClick={() => setPlan((v) => Math.min(PLAN.length - 1, v + 1))}><ArrowRight size={16} /></button>
                  </div>
                </div>
                <div className="lp-cal">
                  <div className="lp-cal-head">Profile-to-Readiness Timeline</div>
                  <div className="lp-cal-grid marble-cal">
                    {Array.from({ length: 15 }, (_, i) => i + 1).map((d) => {
                      const idx = PLAN.findIndex((x) => x.day === d)
                      return (
                        <button
                          key={d}
                          className={`lp-day${idx >= 0 ? ' key' : ''}${PLAN[plan]!.day === d ? ' on' : ''}`}
                          disabled={idx < 0}
                          onClick={() => idx >= 0 && setPlan(idx)}
                          aria-label={idx >= 0 ? `Day ${d}: ${PLAN[idx]!.title}` : `Day ${d}`}
                        >{d}</button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- Footer ---------- */}
      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-foot-logo"><FooterLogo /></div>
          <div className="lp-quick">
            {QUICK.map((q) => (
              <Link key={q.title} to={q.to} className="lp-quick-card">
                <h4>{q.title}</h4>
                <p>{q.text}</p>
                <span className="lp-quick-cta">{q.cta}</span>
              </Link>
            ))}
          </div>
          <div className="lp-foot-cols">
            <div><h4>Frameworks</h4><span>DPDP Act, 2023</span><span>CERT-In directions</span><span>ISO/IEC 27001</span><span>MSME checklist</span></div>
            <div><h4>Product</h4><a href="#how">How it works</a><a href="#features">Features</a><a href="#plan">15-day plan</a></div>
            <div><h4>Registrations</h4><span>Udyam</span><span>GST</span><span>PAN</span><span>Licences</span></div>
            <div><h4>Account</h4><Link to="/register">Register a business</Link><Link to="/sign-in">Sign in</Link></div>
            <div><h4>About</h4><span>MCA final project</span><span>Built for Indian MSMEs</span><Link to="/terms">Terms of Use</Link><Link to="/privacy">Privacy Notice</Link></div>
          </div>
          <div className="lp-foot-bottom">
            <span>Readiness assessment, not certification. Not legal advice.</span>
            <span>Rules are a curated sample; check each against its official source.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
