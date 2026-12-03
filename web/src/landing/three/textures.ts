import * as THREE from 'three'

/** Colours sampled from the reference video. */
export const PALETTE = {
  bg: '#D8FFE5',
  mint: '#65FBA8',
  coin: '#93FFCD',
  coinEdge: '#5ED89B',
  coinInk: '#219262',
  disc: '#7CF0B0',
  discSide: '#52C98C',
  purple: '#481264',
  green: '#2A996F',
}

const cache = new Map<string, THREE.CanvasTexture>()

function finish(canvas: HTMLCanvasElement, key: string): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}

/** Coin face: pale mint, thin darker ring, label in a green serif (like the "$5K" coins). */
export function coinFace(label: string): THREE.CanvasTexture {
  const key = `coin:${label}`
  const hit = cache.get(key)
  if (hit) return hit

  const s = 512
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = PALETTE.coin
  g.fillRect(0, 0, s, s)

  g.strokeStyle = 'rgba(33,146,98,0.35)'
  g.lineWidth = 6
  g.beginPath()
  g.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2)
  g.stroke()

  // Cylinder caps map the canvas a quarter-turn round; pre-rotate so labels read upright.
  g.translate(s / 2, s / 2)
  g.rotate(-Math.PI / 2)
  g.translate(-s / 2, -s / 2)
  g.fillStyle = PALETTE.coinInk
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const size = label.length > 6 ? 96 : label.length > 4 ? 118 : 150
  g.font = `600 ${size}px "Fraunces Variable", "Fraunces", Georgia, serif`
  g.fillText(label, s / 2, s / 2 + 8)
  return finish(c, key)
}

/** Marbled mint texture for the big discs. */
export function marble(seed = 1): THREE.CanvasTexture {
  const key = `marble:${seed}`
  const hit = cache.get(key)
  if (hit) return hit

  const s = 512
  const c = document.createElement('canvas')
  c.width = c.height = s
  const g = c.getContext('2d')!
  g.fillStyle = PALETTE.disc
  g.fillRect(0, 0, s, s)

  let r = seed * 9301 + 49297
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280)

  // Soft cloudy base: large blurred light and dark patches.
  g.filter = 'blur(18px)'
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(200,255,226,0.35)' : 'rgba(60,190,130,0.22)'
    g.beginPath()
    g.ellipse(rand() * s, rand() * s, 30 + rand() * 90, 20 + rand() * 60, rand() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  // A few long, smooth veins, faint and slightly blurred, like the reference stone.
  g.filter = 'blur(1.2px)'
  for (let i = 0; i < 9; i++) {
    g.strokeStyle = i % 3 === 0 ? 'rgba(30,130,90,0.28)' : 'rgba(235,255,244,0.45)'
    g.lineWidth = 1.5 + rand() * 2.5
    g.beginPath()
    let x = rand() * s
    let y = rand() * s
    g.moveTo(x, y)
    for (let k = 0; k < 3; k++) {
      const nx = x + (rand() - 0.3) * 260
      const ny = y + (rand() - 0.5) * 200
      g.bezierCurveTo(x + (rand() - 0.5) * 140, y + (rand() - 0.5) * 140, nx + (rand() - 0.5) * 140, ny + (rand() - 0.5) * 140, nx, ny)
      x = nx
      y = ny
    }
    g.stroke()
  }
  g.filter = 'none'
  return finish(c, key)
}

/** Fine vertical ridges for the disc edges. */
export function ridges(): THREE.CanvasTexture {
  const key = 'ridges'
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 16
  const g = c.getContext('2d')!
  g.fillStyle = PALETTE.discSide
  g.fillRect(0, 0, 512, 16)
  g.fillStyle = 'rgba(25,110,70,0.35)'
  for (let x = 0; x < 512; x += 5) g.fillRect(x, 0, 1.5, 16)
  const tex = finish(c, key)
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(10, 1)
  return tex
}
