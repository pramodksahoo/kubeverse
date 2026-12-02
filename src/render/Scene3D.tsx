import { Component, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import type { OrthographicCamera } from 'three'

type NodeView = { name: string; online: boolean; pods: number }
export type SceneProps = {
  nodes: NodeView[]
  onSelect: (name: string) => void
  onFallback: () => void
}

class RenderBoundary extends Component<{ children: ReactNode; onFallback: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFallback() }
  render() { return this.state.failed ? null : this.props.children }
}

function Viewport({ count, onFallback }: { count: number; onFallback: () => void }) {
  const { camera, gl, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const ortho = camera as OrthographicCamera
    ortho.zoom = Math.min(size.width / Math.max(10, count * 4.4), size.height / 6.7)
    ortho.lookAt(0, 0.45, 0)
    ortho.updateProjectionMatrix()
    invalidate()
  }, [camera, size, count, invalidate])
  useEffect(() => {
    const surface = gl.domElement
    surface.addEventListener('webglcontextlost', onFallback)
    return () => surface.removeEventListener('webglcontextlost', onFallback)
  }, [gl, onFallback])
  return null
}

function Platform({ radius = 1.95, accent }: { radius?: number; accent: string }) {
  return <>
    <mesh position-y={-0.37}>
      <cylinderGeometry args={[radius, radius * 0.78, 0.64, 6]} />
      <meshStandardMaterial color="#253949" flatShading />
    </mesh>
    <mesh position-y={-0.05}>
      <cylinderGeometry args={[radius, radius, 0.12, 6]} />
      <meshStandardMaterial color={accent} />
    </mesh>
    <mesh position-y={0.04}>
      <cylinderGeometry args={[radius * 0.98, radius * 0.98, 0.13, 6]} />
      <meshStandardMaterial color="#364b59" />
    </mesh>
  </>
}

function Tower({ x, z, height, color }: { x: number; z: number; height: number; color: string }) {
  return <group position={[x, 0.12, z]}>
    <mesh position-y={height / 2}>
      <boxGeometry args={[0.42, height, 0.46]} />
      <meshStandardMaterial color={color} />
    </mesh>
    <mesh position-y={height + 0.025}>
      <boxGeometry args={[0.48, 0.07, 0.52]} />
      <meshStandardMaterial color="#cadbcc" />
    </mesh>
    <mesh position={[0, height * 0.58, 0.235]}>
      <boxGeometry args={[0.31, 0.13, 0.025]} />
      <meshStandardMaterial color="#293b46" />
    </mesh>
    <mesh position={[0, height * 0.65, 0.245]}>
      <boxGeometry args={[0.23, 0.025, 0.025]} />
      <meshStandardMaterial color="#d8f6e3" />
    </mesh>
  </group>
}

function WorkerIsland({ node, x, onSelect }: { node: NodeView; x: number; onSelect: SceneProps['onSelect'] }) {
  const accent = node.online ? '#62dcc3' : '#f98f69'
  return <group position={[x, 0, 1.25]} onClick={event => { event.stopPropagation(); onSelect(node.name) }}>
    <Platform accent={accent} />
    <mesh position={[-0.95, 0.6, -0.4]}>
      <boxGeometry args={[0.6, 1, 0.8]} />
      <meshStandardMaterial color={node.online ? '#769fb6' : '#795d58'} />
    </mesh>
    <mesh position={[-0.95, 1.18, -0.4]}>
      {node.online ? <octahedronGeometry args={[0.19]} /> : <coneGeometry args={[0.19, 0.27, 3]} />}
      <meshStandardMaterial color={accent} />
    </mesh>
    {[0.36, 0.57, 0.78].map(y =>
      <mesh key={y} position={[-0.95, y, 0.015]}>
        <boxGeometry args={[0.45, 0.075, 0.045]} />
        <meshStandardMaterial color="#364654" />
      </mesh>)}
    <mesh position={[0.1, 0.12, 0.09]}>
      <boxGeometry args={[1.86, 0.03, 1.87]} />
      <meshStandardMaterial color="#263d4a" />
    </mesh>
    {Array.from({ length: Math.min(node.pods, 9) }, (_, slot) =>
      <Tower key={slot} x={-0.44 + slot % 3 * 0.56} z={-0.62 + Math.floor(slot / 3) * 0.58} height={0.64} color={accent} />)}
  </group>
}

function Observatory() {
  return <group position={[0, 0, -2.2]}>
    <Platform radius={1.35} accent="#a998db" />
    <mesh position-y={0.62}>
      <cylinderGeometry args={[0.49, 0.73, 1.02, 8]} />
      <meshStandardMaterial color="#788ba7" flatShading />
    </mesh>
    <mesh position-y={1.38}>
      <octahedronGeometry args={[0.56]} />
      <meshStandardMaterial color="#a99be4" flatShading />
    </mesh>
  </group>
}

/** Scene selection references the same worker names as the accessible inspector. */
export default function Scene3D({ nodes, onSelect, onFallback }: SceneProps) {
  return <RenderBoundary onFallback={onFallback}>
    <Canvas orthographic frameloop="demand" dpr={[1, 1.5]} camera={{ position: [7, 6, 10], near: 0.1, far: 100 }}
      aria-label="Orthographic cluster. Raised towers show assigned Pods, up to nine per island."
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}>
      <Viewport count={nodes.length} onFallback={onFallback} />
      <ambientLight intensity={1.45} />
      <directionalLight position={[-4, 9, 6]} intensity={3.1} color="#fef1ca" />
      <directionalLight position={[4, 3, -6]} intensity={2} color="#9bbcff" />
      <Observatory />
      {nodes.map((node, i) => <WorkerIsland key={node.name} node={node}
        x={(i - (nodes.length - 1) / 2) * 4.15} onSelect={onSelect} />)}
    </Canvas>
  </RenderBoundary>
}
