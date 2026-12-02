import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { PALETTE, tokenFace } from './textures'

type Tone = 'mint' | 'teal' | 'orange'
interface TokenDef {
  label: string
  tone: Tone
  start: [number, number, number]
  end: [number, number, number]
  endTilt: number
}

/**
 * Six proof tokens. They float around the shield at the top of the page and drop into it as the
 * visitor scrolls: "attach the proof you already hold".
 */
const TOKENS: TokenDef[] = [
  { label: 'GST', tone: 'mint', start: [-2.1, 1.7, 0.6], end: [-0.68, 0.72, 0.62], endTilt: 0.12 },
  { label: 'PAN', tone: 'mint', start: [2.15, 1.95, 0.4], end: [0.7, 0.78, 0.66], endTilt: -0.18 },
  { label: 'Udyam', tone: 'teal', start: [2.1, -1.15, 0.8], end: [-0.72, -0.28, 0.7], endTilt: -0.06 },
  { label: 'DPDP', tone: 'mint', start: [-2.15, -0.85, 0.5], end: [0.72, -0.22, 0.74], endTilt: 0.2 },
  { label: 'ISO', tone: 'orange', start: [0.65, 2.55, 0.3], end: [0.02, -1.08, 0.78], endTilt: 0.08 },
  { label: 'CERT-In', tone: 'mint', start: [-0.95, 2.6, 0.7], end: [0.0, 1.62, 0.6], endTilt: -0.1 },
]

const RADIUS = 0.56
const THICK = 0.17

function shieldGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 2.05)
  s.lineTo(1.7, 1.45)
  s.lineTo(1.7, 0.15)
  s.quadraticCurveTo(1.62, -1.35, 0, -2.05)
  s.quadraticCurveTo(-1.62, -1.35, -1.7, 0.15)
  s.lineTo(-1.7, 1.45)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 8, curveSegments: 32 })
  geo.center()
  return geo
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

function Token({ def, index, progress }: { def: TokenDef; index: number; progress: MutableRefObject<number> }) {
  const ref = useRef<THREE.Mesh>(null)
  const materials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: def.tone === 'orange' ? '#E8763C' : def.tone === 'teal' ? '#1E9AA7' : PALETTE.mintDeep, roughness: 0.45, metalness: 0.05 })
    const face = new THREE.MeshStandardMaterial({ map: tokenFace(def.label, def.tone), roughness: 0.35, metalness: 0.02 })
    return [side, face, face]
  }, [def.label, def.tone])

  // Tumbled start orientation; flat, facing the camera at the end with a small resting tilt.
  const qStart = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + 0.5 - index * 0.17, 0.6 - index * 0.21, index * 0.4 - 0.9)), [index])
  const qEnd = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, def.endTilt)), [def.endTilt])
  const start = useMemo(() => new THREE.Vector3(...def.start), [def.start])
  const end = useMemo(() => new THREE.Vector3(...def.end), [def.end])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const qTmp = useMemo(() => new THREE.Quaternion(), [])
  const spin = useMemo(() => new THREE.Quaternion(), [])

  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const t = clock.getElapsedTime()
    const p = ease(clamp01((progress.current - index * 0.085) / 0.5))
    const float = 1 - p

    tmp.lerpVectors(start, end, p)
    tmp.y += Math.sin(p * Math.PI) * 0.55 // arc on the way in
    tmp.y += Math.sin(t * 1.1 + index * 1.7) * 0.09 * float
    m.position.copy(tmp)

    qTmp.copy(qStart).slerp(qEnd, p)
    spin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t * 0.7 + index) * 0.35 * float)
    m.quaternion.copy(spin.multiply(qTmp))
    const s = 0.9 + 0.1 * p
    m.scale.setScalar(s)
  })

  return (
    <mesh ref={ref} material={materials} castShadow>
      <cylinderGeometry args={[RADIUS, RADIUS, THICK, 64, 1]} />
    </mesh>
  )
}

function Shield({ progress }: { progress: MutableRefObject<number> }) {
  const geo = useMemo(shieldGeometry, [])
  const ref = useRef<THREE.Mesh>(null)
  const inner = useMemo(shieldGeometry, [])
  const plate = useRef<THREE.MeshStandardMaterial>(null)
  const dim = useMemo(() => new THREE.Color('#7FE8BC'), [])
  const lit = useMemo(() => new THREE.Color('#B8F5DA'), [])
  useFrame(() => {
    plate.current?.color.lerpColors(dim, lit, clamp01(progress.current * 1.2))
  })
  return (
    <group>
      <mesh ref={ref} geometry={geo} receiveShadow>
        <meshStandardMaterial color={PALETTE.mint} roughness={0.55} metalness={0.02} />
      </mesh>
      {/* Raised inner plate: gives the shield a rim, and brightens as proof arrives. */}
      <mesh geometry={inner} position={[0, 0.02, 0.2]} scale={[0.84, 0.84, 0.5]}>
        <meshStandardMaterial ref={plate} color="#7FE8BC" roughness={0.5} />
      </mesh>
    </group>
  )
}

function Rig({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const { pointer } = useThree()
  useFrame(() => {
    const g = group.current
    if (!g) return
    g.rotation.y += (pointer.x * 0.22 - g.rotation.y) * 0.05
    g.rotation.x += (-pointer.y * 0.12 - g.rotation.x) * 0.05
  })
  return <group ref={group}>{children}</group>
}

export interface ShieldSceneProps {
  progress: MutableRefObject<number>
  active: boolean
}

/** The hero's real-3D scene. Rendering pauses when it is off screen. */
export default function ShieldScene({ progress, active }: ShieldSceneProps) {
  return (
    <Canvas
      flat
      shadows
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 13], fov: 36 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#ffffff', '#bfe9d6', 0.6]} />
      <directionalLight position={[-4, 6, 8]} intensity={1.9} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[5, -2, 4]} intensity={0.35} color="#d8f7ea" />
      <Rig>
        <Shield progress={progress} />
        {TOKENS.map((t, i) => (
          <Token key={t.label} def={t} index={i} progress={progress} />
        ))}
      </Rig>
    </Canvas>
  )
}
