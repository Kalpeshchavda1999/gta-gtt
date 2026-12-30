'use client';

import { Canvas } from '@react-three/fiber';
import type { GameEngine } from '@/engine/GameEngine';
import { useGameUiStore } from '@/stores/useGameUiStore';
import { EngineBootstrap } from './EngineBootstrap';
import { TestPlaneScene } from './TestPlaneScene';

interface GameCanvasProps {
  engine: GameEngine;
}

export function GameCanvas({ engine }: GameCanvasProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [8, 7, 12], fov: 55, near: 0.1, far: 400 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }}
      onCreated={({ gl }) => {
        if (!gl.capabilities.isWebGL2) {
          useGameUiStore.getState().setWebglUnavailable(true);
        }
      }}
      className="h-full w-full"
    >
      <EngineBootstrap engine={engine} />
      <TestPlaneScene engine={engine} />
    </Canvas>
  );
}
