import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowLeft, ArrowRight, Check, CircleDashed, FileUp, ListChecks, Menu, ShieldCheck, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/dm-sans'
import { useAuth } from '../auth/context'
import './landing.css'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const ShieldScene = lazy(() => import('./three/ShieldScene'))
const DiscRow = lazy(() => import('./three/DiscRow'))

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** True while the element is near the viewport, so off-screen WebGL canvases stop rendering. */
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

export function Logo({ size = 'md', tone = 'deep' }: { size?: 'md' | 'xl'; tone?: 'deep' | 'mint' }) {
  return <span className={`lp-logo lp-logo-${size} lp-logo-${tone}`} aria-label="bizguard">bizguard</span>
}

const PROOF = ['GST', 'PAN', 'Udyam', 'DPDP', 'ISO', 'CERT-In']

const STEPS = [
  {
    tab: 'Profile', title: 'Tell us about your business',
    text: 'Sector, size, state and legal structure, plus two questions that change everything: do you handle personal data, and do you take online payments?',
    detail: 'Takes about five minutes. PAN, GSTIN and Udyam numbers are format-checked as you type.',
  },
  {
    tab: 'Applicability', title: 'See what may apply, and why',
    text: 'BizGuard runs your profile through a library of stored rules. Every framework comes back with a label and the plain reason behind it.',
    detail: 'Applicable · Potentially applicable · Needs review · Not applicable.',
  },
  {
    tab: 'Evidence', title: 'Attach the proof you already hold',
    text: 'Upload a document and link it to the requirement it backs up. Add a review or expiry date and BizGuard keeps track of it.',
    detail: 'Files stay in private storage, visible only to your business.',
  },
  {
    tab: 'Gaps', title: 'See exactly what is missing',
    text: 'Requirements without enough proof become a ranked gap list: the most important missing items come first.',
    detail: 'Turn any gap into a task with an owner, a due date and a priority.',
  },
  {
    tab: 'Score', title: 'Know where you stand',
    text: 'A readiness score per framework, from a published formula: weight × evidence score, divided by total weight.',
    detail: 'Verified 1.0 · Submitted 0.7 · Partial 0.4 · Missing 0.',
  },
]

const BARS = [
  { name: 'DPDP', value: 56, tone: 'mint' },
  { name: 'ISO 27001', value: 38, tone: 'teal' },
  { name: 'CERT-In', value: 72, tone: 'orange' },
]

const FRAMEWORKS = [
  { name: 'DPDP Act, 2023', kind: 'Legal obligation', text: "India's law on handling people's personal data.", tone: 'mint' },
  { name: 'CERT-In directions', kind: 'Legal obligation', text: 'Cybersecurity rules, such as reporting certain incidents quickly.', tone: 'teal' },
  { name: 'ISO/IEC 27001', kind: 'Voluntary standard', text: 'The international standard for managing information security.', tone: 'orange' },
  { name: 'MSME checklist', kind: 'Checklist', text: 'Udyam, GST, PAN and licences, as they apply to you.', tone: 'ink' },
]

function StepVisual({ index }: { index: number }) {
  if (index === 0)
    return (
      <div className="lp-vis lp-vis-profile">
        {[['Handles personal data', true], ['Accepts online payments', true], ['Udyam registered', false]].map(([label, on]) => (
          <div className="lp-toggle-row" key={String(label)}>
            <span>{label}</span>
            <span className={`lp-toggle${on ? ' on' : ''}`} aria-hidden="true"><i /></span>
          </div>
        ))}
      </div>
    )
  if (index === 1)
    return (
      <div className="lp-vis lp-vis-list">
        {[['DPDP Act', 'Potentially applicable', 'You handle personal data.'], ['CERT-In', 'Needs review', 'Confirm scope in the official text.'], ['MSME checklist', 'Applicable', 'Udyam is not recorded yet.']].map(([n, l, r]) => (
          <div className="lp-result" key={n}>
            <div><strong>{n}</strong><span>{r}</span></div>
            <em>{l}</em>
          </div>
        ))}
      </div>
    )
  if (index === 2)
    return (
      <div className="lp-vis lp-vis-stack">
        <div className="lp-doc d3"><FileUp size={18} /> Consent log export</div>
        <div className="lp-doc d2"><FileUp size={18} /> Breach response plan</div>
        <div className="lp-doc d1"><ShieldCheck size={18} /> Privacy notice <b>Verified</b></div>
      </div>
    )
  if (index === 3)
    return (
      <div className="lp-vis lp-vis-list">
        {[['Data correction procedure', 'Missing'], ['Breach response procedure', 'Partial'], ['Consent records', 'Submitted']].map(([n, s], i) => (
          <div className="lp-gap" key={n}>
            <span className="lp-gap-n">{i + 1}</span>
            <strong>{n}</strong>
            <em className={s.toLowerCase()}>{s === 'Missing' ? <CircleDashed size={14} /> : <Check size={14} />}{s}</em>
          </div>
        ))}
      </div>
    )
  return (
    <div className="lp-vis lp-vis-score">
      <div className="lp-score"><span>56</span><small>%</small></div>
      <p>DPDP readiness · <em>sample</em></p>
      <div className="lp-score-bar"><i style={{ width: '56%' }} /></div>
    </div>
  )
}

export default function Landing() {
  const { me } = useAuth()
  const root = useRef<HTMLDivElement>(null)
  const heroProgress = useRef(0)
  const discProgress = useRef(0)
  const [heroRef, heroNear] = useNearView<HTMLDivElement>()
  const [discRef, discNear] = useNearView<HTMLDivElement>()
  const [collected, setCollected] = useState(0)
  const [step, setStep] = useState(0)
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    document.title = 'BizGuard · MSME compliance readiness'
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useGSAP(
    () => {
      if (reducedMotion()) {
        heroProgress.current = 1
        setCollected(PROOF.length)
        gsap.set('.lp-reveal', { opacity: 1, y: 0 })
        gsap.set('.lp-bar-fill', { scaleY: (_i: number, el: HTMLElement) => Number(el.dataset.v) / 100 })
        return
      }
      const mm = gsap.matchMedia()

      // Hero: pin on larger screens while the tokens fly into the shield.
      mm.add('(min-width: 900px)', () => {
        ScrollTrigger.create({
          trigger: '.lp-hero',
          start: 'top top',
          end: '+=130%',
          pin: true,
          scrub: true,
          onUpdate: (self) => {
            heroProgress.current = self.progress
            setCollected(Math.min(PROOF.length, Math.floor(self.progress * 1.25 * PROOF.length)))
          },
        })
      })
      mm.add('(max-width: 899px)', () => {
        ScrollTrigger.create({
          trigger: '.lp-hero-stage',
          start: 'top 70%',
          end: 'bottom 20%',
          scrub: true,
          onUpdate: (self) => {
            heroProgress.current = self.progress
            setCollected(Math.min(PROOF.length, Math.floor(self.progress * 1.25 * PROOF.length)))
          },
        })
      })

      // Circular badge spins with scroll.
      gsap.to(".lp-badge-ring", { rotate: 360, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 } })

      // Disc row + giant marquee move in opposite directions.
      ScrollTrigger.create({
        trigger: '.lp-marquee',
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => { discProgress.current = self.progress },
      })
      gsap.fromTo('.lp-marquee-track', { xPercent: 0 }, { xPercent: -33.333, ease: 'none', scrollTrigger: { trigger: '.lp-marquee', start: 'top bottom', end: 'bottom top', scrub: true } })

      // Section reveals.
      gsap.utils.toArray<HTMLElement>('.lp-reveal').forEach((el) => {
        gsap.fromTo(el, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } })
      })

      // Readiness capsules fill as they enter.
      gsap.utils.toArray<HTMLElement>('.lp-bar-fill').forEach((el, i) => {
        gsap.fromTo(el, { scaleY: 0 }, { scaleY: Number(el.dataset.v) / 100, duration: 1.4, delay: i * 0.12, ease: 'power3.out', scrollTrigger: { trigger: '.lp-bars', start: 'top 75%' } })
      })
      gsap.utils.toArray<HTMLElement>('.lp-bar-num').forEach((el) => {
        const target = Number(el.dataset.v)
        const obj = { v: 0 }
        gsap.to(obj, { v: target, duration: 1.4, ease: 'power3.out', scrollTrigger: { trigger: '.lp-bars', start: 'top 75%' }, onUpdate: () => { el.textContent = `${Math.round(obj.v)}%` } })
      })

      // Framework cards fan out from a stack.
      gsap.fromTo('.lp-fw-card', { y: (i: number) => -i * 18, rotate: 0, x: 0 }, {
        y: 0, x: (i: number) => (i - 1.5) * 26, rotate: (i: number) => (i - 1.5) * 5, ease: 'power2.out',
        scrollTrigger: { trigger: '.lp-fw', start: 'top 70%', end: 'center 50%', scrub: 1 },
      })

      return () => mm.revert()
    },
    { scope: root },
  )

  return (
    <div className="lp" ref={root}>
      <a className="lp-skip" href="#main">Skip to content</a>
      <header className={`lp-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="lp-wrap lp-nav-inner">
          <Link to="/" aria-label="BizGuard home"><Logo /></Link>
          <nav className={`lp-links${menu ? ' open' : ''}`} aria-label="Sections" onClick={() => setMenu(false)}>
            <a href="#how">How it works</a>
            <a href="#score">Readiness score</a>
            <a href="#frameworks">Frameworks</a>
          </nav>
          <div className="lp-nav-cta">
            {me ? (
              <Link className="lp-btn lp-btn-ink" to="/app">Open BizGuard</Link>
            ) : (
              <>
                <Link className="lp-btn lp-btn-ghost lp-hide-sm" to="/sign-in">Sign in</Link>
                <Link className="lp-btn lp-btn-ink" to="/register">Get started</Link>
              </>
            )}
            <button className="lp-menu" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero: tokens drop into the shield as you scroll ---------- */}
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1>Compliance, <br />made <span className="lp-under">provable.</span></h1>
              <p>
                BizGuard shows your business which requirements may apply, what proof you already hold,
                and what to fix first. Every result comes with its reason.
              </p>
              <div className="lp-hero-actions">
                <Link className="lp-btn lp-btn-ink lp-btn-lg" to="/register">Check my readiness <ArrowRight size={18} /></Link>
                <a className="lp-link" href="#how">How it works</a>
              </div>
              <div className="lp-meter" aria-live="polite">
                <span className="lp-meter-label">Proof collected</span>
                <div className="lp-meter-chips">
                  {PROOF.map((p, i) => (
                    <span key={p} className={i < collected ? 'got' : undefined}>{i < collected && <Check size={12} />}{p}</span>
                  ))}
                </div>
              </div>

            </div>
            <div className="lp-hero-stage" ref={heroRef}>
              <Suspense fallback={<div className="lp-stage-fallback" />}>
                <ShieldScene progress={heroProgress} active={heroNear} />
              </Suspense>
              <div className="lp-badge" aria-hidden="true">
                <svg className="lp-badge-ring" viewBox="0 0 120 120">
                  <defs><path id="lp-circle" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" /></defs>
                  <text><textPath href="#lp-circle">readiness · not certification · readiness · not certification ·</textPath></text>
                </svg>
                <ShieldCheck className="lp-badge-icon" size={28} />
              </div>
              <span className="lp-scroll-hint" aria-hidden="true">Scroll to add proof</span>
            </div>
          </div>
        </section>

        {/* ---------- Disc row + giant marquee ---------- */}
        <section className="lp-marquee" aria-label="Know it, prove it, fix it">
          <div className="lp-discs" ref={discRef}>
            <Suspense fallback={null}>
              <DiscRow progress={discProgress} active={discNear} />
            </Suspense>
          </div>
          <div className="lp-marquee-text" aria-hidden="true">
            <div className="lp-marquee-track">
              {[0, 1, 2].map((k) => (
                <span key={k}>Know it <i>b</i> Prove it <i>b</i> Fix it <i>b</i> </span>
              ))}
            </div>
          </div>
          <p className="lp-facts lp-wrap">Set up in 10 minutes · Reasons for every result · Sources linked on every rule</p>
        </section>

        {/* ---------- How it works: pill carousel ---------- */}
        <section className="lp-section" id="how">
          <div className="lp-wrap">
            <h2 className="lp-reveal">One profile, five clear steps</h2>
            <div className="lp-pills lp-reveal" role="tablist" aria-label="How BizGuard works">
              <button className="lp-round" aria-label="Previous step" onClick={() => setStep((s) => (s + STEPS.length - 1) % STEPS.length)}><ArrowLeft size={18} /></button>
              <div className="lp-pill-track">
                <span className="lp-pill-fill" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
                {STEPS.map((s, i) => (
                  <button key={s.tab} role="tab" aria-selected={i === step} className={`lp-pill${i === step ? ' active' : ''}`} onClick={() => setStep(i)}>{s.tab}</button>
                ))}
              </div>
              <button className="lp-round" aria-label="Next step" onClick={() => setStep((s) => (s + 1) % STEPS.length)}><ArrowRight size={18} /></button>
            </div>
            <div className="lp-step lp-reveal" role="tabpanel" key={step}>
              <div className="lp-step-copy">
                <span className="lp-step-n">Step {step + 1} of {STEPS.length}</span>
                <h3>{STEPS[step]!.title}</h3>
                <p>{STEPS[step]!.text}</p>
                <p className="lp-step-detail">{STEPS[step]!.detail}</p>
              </div>
              <StepVisual index={step} />
            </div>
          </div>
        </section>

        {/* ---------- Readiness score: 3D capsules ---------- */}
        <section className="lp-section lp-section-card" id="score">
          <div className="lp-wrap lp-score-grid">
            <div className="lp-reveal">
              <h2>A score you can explain</h2>
              <p>Readiness is a weighted average of how well each requirement is backed by proof. The formula is published, so every number can be traced.</p>
              <ul className="lp-ticks">
                <li><Check size={16} /> Critical requirements count three times as much</li>
                <li><Check size={16} /> Expired documents stop counting automatically</li>
                <li><Check size={16} /> The biggest gap is always your next task</li>
              </ul>
              <Link className="lp-btn lp-btn-ink" to="/register">See my score <ArrowRight size={18} /></Link>
            </div>
            <div className="lp-bars" aria-label="Sample readiness by framework">
              {BARS.map((b) => (
                <div className={`lp-bar lp-bar-${b.tone}`} key={b.name}>
                  <span className="lp-bar-num" data-v={b.value}>{b.value}%</span>
                  <div className="lp-bar-tube"><div className="lp-bar-fill" data-v={b.value} /></div>
                  <span className="lp-bar-name">{b.name}</span>
                </div>
              ))}
              <span className="lp-sample">Sample business</span>
            </div>
          </div>
        </section>

        {/* ---------- Frameworks: fanned card stack ---------- */}
        <section className="lp-section" id="frameworks">
          <div className="lp-wrap lp-fw-grid">
            <div className="lp-reveal">
              <h2>Depth over breadth</h2>
              <p>Three frameworks covered properly, plus the registration basics. Every requirement links to its official source and shows when it was last checked.</p>
            </div>
            <div className="lp-fw">
              {FRAMEWORKS.map((f) => (
                <article className={`lp-fw-card lp-fw-${f.tone}`} key={f.name}>
                  <span className="lp-fw-kind">{f.kind}</span>
                  <h3>{f.name}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- CTA ---------- */}
        <section className="lp-cta">
          <div className="lp-wrap lp-reveal">
            <h2>Check your readiness today</h2>
            <p>Free for the demo · About 10 minutes · No documents needed to start</p>
            <Link className="lp-btn lp-btn-ink lp-btn-lg" to="/register">Get started <ArrowRight size={18} /></Link>
          </div>
          <div className="lp-wrap lp-cta-card lp-reveal">
            <div>
              <h3><ListChecks size={20} /> What you get</h3>
              <p>Applicable frameworks with reasons, a gap list and a readiness score.</p>
            </div>
            <div>
              <h3><ShieldCheck size={20} /> What it is not</h3>
              <p>BizGuard assesses readiness. It does not certify compliance and is not legal advice.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <Logo size="xl" tone="mint" />
          <div className="lp-foot-cols">
            <div><h4>Product</h4><a href="#how">How it works</a><a href="#score">Readiness score</a><a href="#frameworks">Frameworks</a></div>
            <div><h4>Account</h4><Link to="/sign-in">Sign in</Link><Link to="/register">Register a business</Link></div>
            <div><h4>About</h4><span>MCA final project</span><span>Built for Indian MSMEs</span></div>
          </div>
          <p className="lp-foot-note">Readiness assessment, not certification. Not legal advice. Rules are a curated sample; check each against its official source.</p>
        </div>
      </footer>
    </div>
  )
}
