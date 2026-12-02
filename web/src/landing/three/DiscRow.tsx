import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { marble, PALETTE } from './textures'

const COUNT = 9
const GAP = 2.45

function Discs({ progress }: { progress: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const mats = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const side = new THREE.MeshStandardMaterial({ color: PALETTE.mintDeep, roughness: 0.5 })
        const top = new THREE.MeshStandardMaterial({ map: marble(i + 3), roughness: 0.4 })
        return [side, top, top]
      }),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const g = group.current
    if (!g) return
    // Scroll drives the row sideways; a slow drift keeps it alive when the page is still.
    g.position.x = -progress.current * GAP * 3 + 1.2
    meshes.current.forEach((m, i) => {
      if (!m) return
      m.rotation.z = Math.sin(t * 0.6 + i * 0.8) * 0.06
      m.position.y = Math.sin(t * 0.9 + i * 0.6) * 0.05
    })
  })

  return (
    <group ref={group} rotation={[0.95, 0, 0]}>
      {mats.map((m, i) => (
        <mesh key={i} ref={(el) => { meshes.current[i] = el }} material={m} position={[(i - (COUNT - 1) / 2) * GAP, 0, 0]}>
          <cylinderGeometry args={[1.05, 1.05, 0.42, 72, 1]} />
        </mesh>
      ))}
    </group>
  )
}

/** A row of thick marbled discs that slides with scroll, above the big marquee headline. */
export default function DiscRow({ progress, active }: { progress: MutableRefObject<number>; active: boolean }) {
  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 9], fov: 32 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
    >
      <ambientLight intensity={1.1} />
      <directionalLight position={[-3, 6, 6]} intensity={1.4} />
      <directionalLight position={[4, -3, 3]} intensity={0.3} />
      <Discs progress={progress} />
    </Canvas>
  )
}
