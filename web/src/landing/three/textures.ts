import * as THREE from 'three'

export const PALETTE = {
  bg: '#EAF8F1',
  ink: '#12213F',
  mint: '#4FDDA0',
  mintLight: '#8FEBC3',
  mintDeep: '#1B9C6B',
  teal: '#2BB6C4',
  orange: '#FF8A4C',
}

const cache = new Map<string, THREE.CanvasTexture>()

function finish(canvas: HTMLCanvasElement, key: string): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}

/** Face of a proof token: mint disc, inner ring, label in ink navy. */
export function tokenFace(label: string, tone: 'mint' | 'teal' | 'orange' = 'mint'): THREE.CanvasTexture {
  const key = `face:${label}:${tone}`
  const hit = cache.get(key)
  if (hit) return hit

  const s = 512
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  const fill = tone === 'teal' ? '#7FDCE5' : tone === 'orange' ? '#FFB98F' : PALETTE.mintLight

  // Soft radial shading so the face reads as slightly domed.
  const grad = g.createRadialGradient(s * 0.38, s * 0.34, s * 0.05, s / 2, s / 2, s / 2)
  grad.addColorStop(0, '#FFFFFF')
  grad.addColorStop(0.35, fill)
  grad.addColorStop(1, tone === 'mint' ? PALETTE.mint : fill)
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)

  g.strokeStyle = 'rgba(18,33,63,0.55)'
  g.lineWidth = 10
  g.beginPath()
  g.arc(s / 2, s / 2, s * 0.4, 0, Math.PI * 2)
  g.stroke()

  // Cylinder caps map the canvas a quarter-turn round; pre-rotate so labels read upright.
  g.translate(s / 2, s / 2)
  g.rotate(-Math.PI / 2)
  g.translate(-s / 2, -s / 2)
  g.fillStyle = PALETTE.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const size = label.length > 5 ? 92 : label.length > 3 ? 112 : 136
  g.font = `700 ${size}px "DM Sans Variable", "DM Sans", system-ui, sans-serif`
  g.fillText(label, s / 2, s / 2 + 6)
  return finish(c, key)
}

/** Marbled mint texture for the big discs in the marquee row. */
export function marble(seed = 1): THREE.CanvasTexture {
  const key = `marble:${seed}`
  const hit = cache.get(key)
  if (hit) return hit

  const s = 512
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = PALETTE.mint
  g.fillRect(0, 0, s, s)

  let r = seed * 9301 + 49297
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = i % 3 === 0 ? 'rgba(27,156,107,0.35)' : 'rgba(255,255,255,0.28)'
    g.lineWidth = 2 + rand() * 7
    g.beginPath()
    let x = rand() * s
    let y = rand() * s
    g.moveTo(x, y)
    for (let k = 0; k < 6; k++) {
      x += (rand() - 0.5) * 160
      y += (rand() - 0.5) * 160
      g.quadraticCurveTo(x + (rand() - 0.5) * 80, y + (rand() - 0.5) * 80, x, y)
    }
    g.stroke()
  }
  return finish(c, key)
}
