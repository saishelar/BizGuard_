import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { marble, ridges } from './textures'

const R = 1.12
const GAP = R * 2 * 1.1
const COUNT = 8
/** Discs on screen should be about this share of the canvas width each, like the reference. */
const DISC_SHARE = 0.215

/** Orthographic zoom so every disc looks identical (no perspective skew at the edges). */
function FitCamera() {
  const { camera, size } = useThree()
  useLayoutEffect(() => {
    const cam = camera as THREE.OrthographicCamera
    cam.zoom = (size.width * DISC_SHARE) / (R * 2)
    cam.updateProjectionMatrix()
  }, [camera, size])
  return null
}

function Discs({ shift }: { shift: MutableRefObject<number> }) {
  const { camera } = useThree()
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ map: ridges(), roughness: 0.7 })
    return Array.from({ length: COUNT }, (_, i) => {
      const top = new THREE.MeshStandardMaterial({ map: marble(i + 3), roughness: 0.6 })
      return [side, top, top]
    })
  }, [])

  useFrame(() => {
    // shift is in CSS pixels; convert to world units and wrap so the row never runs out.
    const units = shift.current / (camera as THREE.OrthographicCamera).zoom
    const span = COUNT * GAP
    meshes.current.forEach((m, i) => {
      if (!m) return
      let x = (i * GAP - units) % span
      if (x < 0) x += span
      m.position.x = x - span / 2
      m.rotation.y = -units / R + i // the marble turns as the disc rolls
    })
  })

  return (
    <group rotation={[0.68, 0, 0]}>
      {mats.map((m, i) => (
        <mesh key={i} ref={(el) => { meshes.current[i] = el }} material={m}>
          <cylinderGeometry args={[R, R, 0.36, 96, 1]} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Row of thick marbled discs. Always drifting; scrolling speeds it up or reverses it.
 * `shift` (px) is driven by the page's motion loop.
 */
export default function DiscRow({ shift, active }: { shift: MutableRefObject<number>; active: boolean }) {
  return (
    <Canvas
      flat
      orthographic
      dpr={[1, 1.75]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 20], zoom: 100 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
    >
      <FitCamera />
      <ambientLight intensity={1.9} />
      <directionalLight position={[-3, 8, 6]} intensity={0.7} />
      <Discs shift={shift} />
    </Canvas>
  )
}
