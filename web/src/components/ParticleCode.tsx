import { useEffect, useRef } from 'react'

interface P { x: number; y: number; vx: number; vy: number; tx: number; ty: number; a: number }

/**
 * An error code drawn as a field of dots. The dots fly in, scatter away from the pointer,
 * and every few seconds swirl into `alt` (for example "?") and back. Click to switch now.
 * With reduced motion the code is drawn once and stays still. Decorative: the page states the code in text.
 */
export function ParticleCode({ text, alt, color = '--mint', className }: { text: string; alt?: string; color?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const fill = getComputedStyle(canvas).getPropertyValue(color).trim() || '#3beba8'
    let w = 0, h = 0, step = 6, dot = 3
    let parts: P[] = []
    let shapes: [number, number][][] = []
    let shape = 0
    let raf = 0, morphTimer = 0, visible = true
    const mouse = { x: -9999, y: -9999 }

    /** Grid points that fall inside `s` drawn as large bold text. */
    function sample(s: string): [number, number][] {
      const off = document.createElement('canvas')
      off.width = w; off.height = h
      const o = off.getContext('2d')!
      const family = `'DM Sans Variable', Inter, system-ui, sans-serif`
      // Measure at a reference size, then scale so the text fills ~84% of the width and never overflows.
      o.font = `700 100px ${family}`
      const ref = o.measureText(s).width || 100
      const size = Math.min(h * 0.62, (w * 0.84 * 100) / ref)
      o.font = `700 ${size}px ${family}`
      o.textAlign = 'center'; o.textBaseline = 'middle'
      o.fillStyle = '#000'
      o.fillText(s, w / 2, h / 2 + size * 0.03)
      const data = o.getImageData(0, 0, w, h).data
      const pts: [number, number][] = []
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          if (data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3]! > 140) pts.push([x, y])
        }
      }
      return pts
    }

    function assign(i: number) {
      const pts = shapes[i]!
      // Shuffle-free spread: walk the points with a stride so dots travel across the shape when it changes.
      const stride = 7919
      parts.forEach((p, k) => {
        const [tx, ty] = pts[(k * stride) % pts.length]!
        p.tx = tx; p.ty = ty
      })
    }

    function setup() {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight)
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      step = Math.max(4, Math.round(Math.min(h, w / 2.4) / 46))
      dot = Math.max(1.6, step * 0.5)
      shapes = [sample(text), ...(alt ? [sample(alt)] : [])]
      const n = Math.max(...shapes.map((s) => s.length))
      const old = parts
      parts = Array.from({ length: n }, (_, k) => old[k] ?? {
        x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0, tx: 0, ty: 0, a: 0.55 + Math.random() * 0.45,
      })
      if (shape >= shapes.length) shape = 0
      assign(shape)
      if (still) { for (const p of parts) { p.x = p.tx; p.y = p.ty } draw() }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = fill
      for (const p of parts) {
        ctx.globalAlpha = p.a
        ctx.fillRect(p.x - dot / 2, p.y - dot / 2, dot, dot)
      }
      ctx.globalAlpha = 1
    }

    function tick() {
      const r = Math.max(70, h * 0.22)
      for (const p of parts) {
        let ax = (p.tx - p.x) * 0.018, ay = (p.ty - p.y) * 0.018
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy)
        if (d < r && d > 0.01) { const f = (1 - d / r) * 2.6; ax += (dx / d) * f; ay += (dy / d) * f }
        p.vx = (p.vx + ax) * 0.88; p.vy = (p.vy + ay) * 0.88
        p.x += p.vx; p.y += p.vy
      }
      draw()
      raf = visible ? requestAnimationFrame(tick) : 0
    }

    function morph() {
      if (shapes.length < 2) return
      shape = (shape + 1) % shapes.length
      // A sideways kick so the change reads as a swirl rather than a fade.
      for (const p of parts) { p.vx += (Math.random() - 0.3) * 9; p.vy += (Math.random() - 0.5) * 7 }
      assign(shape)
      // Rest longer on the code itself than on the alternate glyph.
      window.clearTimeout(morphTimer)
      morphTimer = window.setTimeout(morph, shape === 0 ? 6500 : 2600)
    }

    const move = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top }
    const leave = () => { mouse.x = mouse.y = -9999 }
    const click = () => morph()

    setup()
    void document.fonts?.ready.then(() => setup())
    const ro = new ResizeObserver(() => setup())
    ro.observe(canvas)
    if (still) return () => ro.disconnect()

    // Stop drawing when the canvas is off screen or the tab is hidden.
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting && !document.hidden
      if (visible && !raf) raf = requestAnimationFrame(tick)
    })
    io.observe(canvas)
    const onVis = () => { visible = !document.hidden; if (visible && !raf) raf = requestAnimationFrame(tick) }
    document.addEventListener('visibilitychange', onVis)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('click', click)
    raf = requestAnimationFrame(tick)
    morphTimer = window.setTimeout(morph, 6500)

    return () => {
      cancelAnimationFrame(raf); window.clearTimeout(morphTimer)
      ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('click', click)
    }
  }, [text, alt, color])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
