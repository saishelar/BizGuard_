import { useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Small motion helpers for the app pages. Everything respects prefers-reduced-motion:
 * content is shown at once and numbers jump to their value.
 */
export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Scroll reveal: every `[data-reveal]` element inside `root` fades and rises into place the first
 * time it enters the viewport. Siblings stagger through the `--rv-i` index. Content is hidden only
 * after the hook marks the root ready, so a script failure never leaves the page blank.
 */
export function useReveal(root: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const nodes = Array.from(el.querySelectorAll<HTMLElement>('[data-reveal]:not(.rv-in)'))
    if (reducedMotion() || !('IntersectionObserver' in window)) { nodes.forEach((n) => n.classList.add('rv-in')); return }
    el.classList.add('rv-ready')
    // Stagger siblings that share a parent.
    const seen = new Map<Element, number>()
    for (const n of nodes) {
      const p = n.parentElement as Element
      const i = seen.get(p) ?? 0
      seen.set(p, i + 1)
      n.style.setProperty('--rv-i', String(Math.min(i, 8)))
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('rv-in'); io.unobserve(e.target) }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    nodes.forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}

/** A number that counts up from its previous value when it first becomes visible or changes. */
export function CountUp({ value, duration = 900, className }: { value: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const seen = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const show = (v: number) => { shown.current = v; el.textContent = String(v) }
    if (reducedMotion()) { show(value); return }
    let raf = 0
    const from = shown.current
    const run = () => {
      const t0 = performance.now()
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration)
        show(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    // First time: wait until it scrolls into view. Later changes animate straight away.
    if (seen.current) { run(); return () => cancelAnimationFrame(raf) }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.current = true; run(); io.disconnect() } }, { threshold: 0.3 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [value, duration])
  // The visible number is written only by the effect (React renders a constant "0" there, so a
  // re-render mid-animation cannot freeze it on an in-between value). Screen readers get the final value.
  return <span className={className}><span ref={ref} aria-hidden="true">0</span><span className="sr-only">{value}</span></span>
}

/**
 * Writes how far `target` has scrolled through the viewport (0 to 1) into the CSS variable
 * `--scroll` on that element, without re-rendering React. Used for the timeline fill.
 */
export function useScrollProgress(target: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = target.current
    if (!el) return
    if (reducedMotion()) { el.style.setProperty('--scroll', '1'); return }
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const mid = window.innerHeight * 0.55
      const p = Math.max(0, Math.min(1, (mid - r.top) / Math.max(1, r.height)))
      el.style.setProperty('--scroll', p.toFixed(4))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Which of the given section ids is currently at the reading line (for a sticky section nav). */
export function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  const key = ids.join('|')
  useEffect(() => {
    if (!ids.length) return
    let raf = 0
    const update = () => {
      raf = 0
      const line = window.innerHeight * 0.35
      let cur = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) cur = id
      }
      setActive(cur)
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return active
}

/** Smooth-scrolls to a section, leaving room for the sticky app header. */
export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - 140
  window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' })
}
