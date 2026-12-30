'use client';

import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { GameEngine } from '@/engine/GameEngine';
import { useGameUiStore } from '@/stores/useGameUiStore';

interface EngineBootstrapProps {
  engine: GameEngine;
}

export function EngineBootstrap({ engine }: EngineBootstrapProps) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;

    const handleContextLost = (event: Event): void => {
      event.preventDefault();
      engine.rendering.notifyContextLost();
      if (engine.state === 'running') {
        engine.pause();
      }
      useGameUiStore.getState().setContextLost(true);
    };

    const handleContextRestored = (): void => {
      engine.rendering.notifyContextRestored();
      useGameUiStore.getState().setContextLost(false);
      if (engine.state === 'paused') {
        engine.resume();
      }
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
        false,
      );
    };
  }, [engine, gl]);

  useFrame((_, delta) => {
    engine.update(delta);
  });

  return null;
}
