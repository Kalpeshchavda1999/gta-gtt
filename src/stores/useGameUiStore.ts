import { create } from 'zustand';
import type { EngineLifecycleState, EngineMetrics, GameScreen } from '@/types/engine';

export interface GameUiState {
  activeScreen: GameScreen;
  lifecycleState: EngineLifecycleState;
  debugOverlayVisible: boolean;
  contextLost: boolean;
  webglUnavailable: boolean;
  bootError: string | null;
  metrics: EngineMetrics;
  setActiveScreen: (screen: GameScreen) => void;
  setLifecycleState: (state: EngineLifecycleState) => void;
  toggleDebugOverlay: () => void;
  setDebugOverlayVisible: (visible: boolean) => void;
  setContextLost: (lost: boolean) => void;
  setWebglUnavailable: (unavailable: boolean) => void;
  setBootError: (message: string | null) => void;
  setMetrics: (metrics: EngineMetrics) => void;
}

export const INITIAL_ENGINE_METRICS: EngineMetrics = {
  fps: 0,
  frameTimeMs: 0,
  physicsStepMs: 0,
  tickCount: 0,
  accumulatorMs: 0,
  activeBodyCount: 0,
  activeColliderCount: 0,
};

export const useGameUiStore = create<GameUiState>((set) => ({
  activeScreen: 'loading',
  lifecycleState: 'booting',
  debugOverlayVisible: false,
  contextLost: false,
  webglUnavailable: false,
  bootError: null,
  metrics: INITIAL_ENGINE_METRICS,

  setActiveScreen: (activeScreen) => set({ activeScreen }),
  setLifecycleState: (lifecycleState) => set({ lifecycleState }),
  toggleDebugOverlay: () =>
    set((state) => ({ debugOverlayVisible: !state.debugOverlayVisible })),
  setDebugOverlayVisible: (debugOverlayVisible) => set({ debugOverlayVisible }),
  setContextLost: (contextLost) => set({ contextLost }),
  setWebglUnavailable: (webglUnavailable) => set({ webglUnavailable }),
  setBootError: (bootError) => set({ bootError }),
  setMetrics: (metrics) => set({ metrics }),
}));
