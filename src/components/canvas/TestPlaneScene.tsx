'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import type { GameEngine } from '@/engine/GameEngine';

interface TestPlaneSceneProps {
  engine: GameEngine;
}

export function TestPlaneScene({ engine }: TestPlaneSceneProps) {
  const cubeRef = useRef<Mesh | null>(null);
  const groundSize = engine.scene.getGroundPlaneSize();

  useFrame(() => {
    const mesh = cubeRef.current;
    if (!mesh) return;

    const transform = engine.rendering.getTestCubeTransformRef();
    mesh.position.set(
      transform.position.x,
      transform.position.y,
      transform.position.z,
    );
    mesh.quaternion.set(
      transform.rotation.x,
      transform.rotation.y,
      transform.rotation.z,
      transform.rotation.w,
    );
  });

  return (
    <>
      <color attach="background" args={['#7dd3fc']} />
      <fog attach="fog" args={['#bae6fd', 75, 220]} />

      <hemisphereLight args={['#f0f9ff', '#334155', 0.8]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[24, 36, 18]}
        intensity={1.5}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={120}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
      />

      {/* Static 200m x 200m ground plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        name="ground_plane"
      >
        <planeGeometry args={[groundSize, groundSize]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} metalness={0.0} />
      </mesh>

      {/* Grid overlay raised slightly to avoid z-fighting */}
      <gridHelper
        args={[groundSize, 40, '#334155', '#94a3b8']}
        position={[0, 0.01, 0]}
      />

      {/* World origin axes (X=red, Y=green, Z=blue) */}
      <axesHelper args={[5]} position={[0, 0.02, 0]} />

      {/* Dynamic unit cube synced from PhysicsEngine via RenderingEngine ref */}
      <mesh
        ref={cubeRef}
        position={[0, 5, 0]}
        castShadow
        receiveShadow
        name="test_cube"
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#f97316" roughness={0.4} metalness={0.1} />
      </mesh>
    </>
  );
}
