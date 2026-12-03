import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { coinFace, PALETTE } from './textures'

/**
 * Hero scene, matching the reference: a flat bright-mint shape that coins drop into, one by one,
 * as the visitor scrolls, until they pile up and fill it. Our shape is a shield and the coins are
 * Indian business registrations and proofs.
 */

const R = 0.5
const THICK = 0.14

// Pile, filled bottom-up. [x, y, final spin, label]
const PILE: [number, number, number, string][] = [
  [-0.55, -1.72, 0.2, 'GST'],
  [0.55, -1.7, -0.5, 'PAN'],
  [-1.62, -0.92, 0.1, 'Udyam'],
  [-0.52, -0.84, 0.7, 'DPDP'],
  [0.56, -0.88, -0.15, 'ISO'],
  [1.66, -0.94, 1.4, 'TAN'],
  [-1.85, 0.02, -0.6, 'EPF'],
  [-0.78, 0.08, 0.3, 'CERT-In'],
  [0.32, 0.05, -1.3, 'ESIC'],
  [1.42, 0.1, 0.4, 'FSSAI'],
  [-1.3, 0.98, 0.9, 'IEC'],
  [-0.2, 1.0, -0.2, 'ITR'],
  [0.92, 0.95, 1.2, 'Licence'],
  [1.95, 0.9, -0.4, 'Consent'],
  [-0.62, 1.86, 0.5, 'Policy'],
]

function shieldShape(): THREE.Shape {
  const s = new THREE.Shape()
  const w = 2.45
  s.moveTo(0, 2.75)
  s.lineTo(w, 1.95)
  s.lineTo(w, -0.35)
  s.quadraticCurveTo(w, -2.0, 0, -2.75)
  s.quadraticCurveTo(-w, -2.0, -w, -0.35)
  s.lineTo(-w, 1.95)
  s.closePath()
  return s
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t))
function bounceOut(t: number): number {
  const n = 7.5625
  const d = 2.75
  if (t < 1 / d) return n * t * t
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375
  return n * (t -= 2.625 / d) * t + 0.984375
}

function Coin({ index, progress }: { index: number; progress: MutableRefObject<number> }) {
  const [x, y, spin, label] = PILE[index]!
  const ref = useRef<THREE.Mesh>(null)
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: PALETTE.coinEdge, roughness: 0.6 })
    const face = new THREE.MeshBasicMaterial({ map: coinFace(label) })
    return [side, face, face]
  }, [label])
  // Each coin drops in turn; the shield starts empty.
  const start = (index / PILE.length) * 0.86
  const fromX = x + (index % 2 ? 0.6 : -0.5)
  const fromSpin = spin + (index % 3) - 1.4
  const tiltX = ((index * 37) % 7) / 7 - 0.5

  useFrame(() => {
    const m = ref.current
    if (!m) return
    const p = clamp01((progress.current - start) / 0.14)
    const b = bounceOut(p)
    m.visible = p > 0
    m.position.set(fromX + (x - fromX) * b, 6.5 + (y - 6.5) * b, 0.3 + index * 0.012)
    // Spin about the coin's own axis (local Y); tip slightly toward the camera while falling.
    m.rotation.set(Math.PI / 2 + tiltX * 0.5 * (1 - p) + tiltX * 0.1, fromSpin + (spin - fromSpin) * b, 0)
  })

  return (
    <mesh ref={ref} material={materials} rotation={[Math.PI / 2, spin, 0]} visible={false}>
      <cylinderGeometry args={[R, R, THICK, 64, 1]} />
    </mesh>
  )
}

/** Keeps the shield the same apparent size as the canvas resizes (orthographic camera). */
function FitCamera() {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.OrthographicCamera
    cam.zoom = Math.min(size.height / 6.4, size.width / 5.6)
    cam.updateProjectionMatrix()
  }, [camera, size])
  return null
}

/**
 * Plays the drop on its own: progress runs 0 to 1 over a few seconds from the first frame the
 * scene draws. Real time is used (not frame counts), so throttled frames cannot slow it down.
 */
function AutoDrop({ progress }: { progress: MutableRefObject<number> }) {
  const t0 = useRef<number | null>(null)
  useFrame(() => {
    const now = performance.now()
    if (t0.current === null) t0.current = now
    progress.current = clamp01((now - t0.current - 400) / 4200)
  })
  return null
}

export interface ShieldSceneProps {
  progress: MutableRefObject<number>
  active: boolean
  /** Drop the coins automatically when the scene appears (off for reduced motion). */
  autoplay?: boolean
}

export default function ShieldScene({ progress, active, autoplay = true }: ShieldSceneProps) {
  const geo = useMemo(() => new THREE.ShapeGeometry(shieldShape(), 48), [])
  return (
    <Canvas
      flat
      orthographic
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 20], zoom: 90 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
    >
      <FitCamera />
      {autoplay && <AutoDrop progress={progress} />}
      <ambientLight intensity={2.2} />
      <directionalLight position={[-3, 5, 8]} intensity={0.9} />
      <mesh geometry={geo}>
        <meshBasicMaterial color={PALETTE.mint} />
      </mesh>
      {PILE.map((_, i) => (
        <Coin key={i} index={i} progress={progress} />
      ))}
    </Canvas>
  )
}
