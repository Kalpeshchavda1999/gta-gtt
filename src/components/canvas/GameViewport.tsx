'use client';

import { useCallback, useEffect, useState } from 'react';
import { GameEngine } from '@/engine/GameEngine';
import { DebugOverlay } from '@/components/hud/DebugOverlay';
import { useGameUiStore } from '@/stores/useGameUiStore';
import { GameCanvas } from './GameCanvas';

const DEBUG_POLL_INTERVAL_MS = 250; // 4 Hz

function isWebGL2Available(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const context = probeCanvas.getContext('webgl2');
    return context !== null;
  } catch {
    return false;
  }
}

export function GameViewport() {
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const webglUnavailable = useGameUiStore((s) => s.webglUnavailable);
  const contextLost = useGameUiStore((s) => s.contextLost);
  const bootError = useGameUiStore((s) => s.bootError);

  const handleRetry = useCallback(() => {
    useGameUiStore.getState().setBootError(null);
    useGameUiStore.getState().setContextLost(false);
    setRetryCount((count) => count + 1);
  }, []);

  useEffect(() => {
    const uiStore = useGameUiStore.getState();

    if (!isWebGL2Available()) {
      uiStore.setWebglUnavailable(true);
      return;
    }
    uiStore.setWebglUnavailable(false);
    uiStore.setBootError(null);
    uiStore.setLifecycleState('booting');

    const abortController = new AbortController();
    const instance = new GameEngine();

    const unsubscribeState = instance.eventBus.on(
      'engine:state_changed',
      ({ to }) => {
        const store = useGameUiStore.getState();
        store.setLifecycleState(to);
        if (to === 'running') {
          store.setActiveScreen('hud');
        }
      },
    );

    instance.input.setDebugToggleListener(() => {
      const store = useGameUiStore.getState();
      const willShow = !store.debugOverlayVisible;
      store.setDebugOverlayVisible(willShow);
      if (willShow) {
        store.setMetrics(instance.getMetrics());
      }
    });
    instance.input.setPauseToggleListener(() => {
      instance.togglePause();
    });

    void instance
      .bootstrap(abortController.signal)
      .then(() => {
        if (abortController.signal.aborted) {
          return;
        }
        setEngine(instance);
      })
      .catch((error: unknown) => {
        if (abortController.signal.aborted) {
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to initialize engine.';
        useGameUiStore.getState().setBootError(message);
      });

    const metricsInterval = window.setInterval(() => {
      if (abortController.signal.aborted) return;
      const store = useGameUiStore.getState();
      if (store.debugOverlayVisible) {
        store.setMetrics(instance.getMetrics());
      }
    }, DEBUG_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(metricsInterval);
      unsubscribeState();
      abortController.abort();
      instance.dispose();
      setEngine((current) => (current === instance ? null : current));
    };
  }, [retryCount]);

  if (webglUnavailable) {
    return (
      <div
        role="alert"
        className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6 text-slate-100"
      >
        <div className="w-full max-w-md rounded-xl border border-amber-500/40 bg-slate-900/90 p-6 shadow-2xl">
          <h1 className="text-lg font-semibold text-amber-400">
            WebGL 2.0 Required
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Solara Bay requires a browser with WebGL 2.0 and hardware
            acceleration enabled. Please update your browser or enable GPU
            acceleration and reload the page.
          </p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div
        role="alert"
        className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6 text-slate-100"
      >
        <div className="w-full max-w-md rounded-xl border border-red-500/40 bg-slate-900/90 p-6 shadow-2xl">
          <h1 className="text-lg font-semibold text-red-400">
            Engine Initialization Failed
          </h1>
          <p className="mt-2 text-sm text-slate-300">{bootError}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-5 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {engine ? <GameCanvas engine={engine} /> : null}

      <DebugOverlay />

      {contextLost ? (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-xl border border-amber-500/40 bg-slate-900 p-5 text-center shadow-2xl">
            <h2 className="text-base font-semibold text-amber-400">
              WebGL Context Lost
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              The graphics context was interrupted. Waiting for automatic
              recovery, or reload the page to restart.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              Restart Viewport
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
