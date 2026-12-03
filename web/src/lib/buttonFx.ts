/**
 * Interactive button effects for the light pages (sign-in, sign-up, legal, onboarding):
 * a slow liquid ("venom") fill that seeps in from where the pointer enters and drains out where it
 * leaves (CSS vars --ex/--ey/--bw), a glow that follows the pointer (--mx/--my) and a ripple on click.
 * One delegated listener for the whole document; the look itself lives in styles/light.css.
 */
const SELECTOR = '.lt .btn, .lt .lt-fx'

function target(e: Event): HTMLElement | null {
  const el = (e.target as Element | null)?.closest?.(SELECTOR)
  return el instanceof HTMLElement && !(el as HTMLButtonElement).disabled ? el : null
}

export function installButtonFx() {
  if (typeof window === 'undefined' || (window as unknown as { __btnFx?: boolean }).__btnFx) return
  ;(window as unknown as { __btnFx?: boolean }).__btnFx = true
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  document.addEventListener('pointermove', (e) => {
    const el = target(e)
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
  }, { passive: true })

  // Entry and exit points: the fill grows from where the pointer came in and shrinks toward where it left.
  const anchor = (e: PointerEvent, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    el.style.setProperty('--ex', `${e.clientX - r.left}px`)
    el.style.setProperty('--ey', `${e.clientY - r.top}px`)
    el.style.setProperty('--bw', `${Math.ceil(Math.hypot(r.width, r.height))}px`)
  }
  document.addEventListener('pointerover', (e) => {
    const el = target(e)
    if (el && !el.contains(e.relatedTarget as Node | null)) anchor(e, el)
  }, { passive: true })
  document.addEventListener('pointerout', (e) => {
    const el = target(e)
    if (el && !el.contains(e.relatedTarget as Node | null)) anchor(e, el)
  }, { passive: true })

  document.addEventListener('pointerdown', (e) => {
    const el = target(e)
    if (!el || reduced.matches) return
    const r = el.getBoundingClientRect()
    const size = Math.max(r.width, r.height) * 2
    const ripple = document.createElement('span')
    ripple.className = 'btn-ripple'
    ripple.style.width = ripple.style.height = `${size}px`
    ripple.style.left = `${e.clientX - r.left - size / 2}px`
    ripple.style.top = `${e.clientY - r.top - size / 2}px`
    el.appendChild(ripple)
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
  }, { passive: true })
}
