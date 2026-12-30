'use client';

import { useGameUiStore } from '@/stores/useGameUiStore';

export function DebugOverlay() {
  const visible = useGameUiStore((s) => s.debugOverlayVisible);
  const lifecycleState = useGameUiStore((s) => s.lifecycleState);
  const fps = useGameUiStore((s) => s.metrics.fps);
  const frameTimeMs = useGameUiStore((s) => s.metrics.frameTimeMs);
  const physicsStepMs = useGameUiStore((s) => s.metrics.physicsStepMs);
  const tickCount = useGameUiStore((s) => s.metrics.tickCount);
  const accumulatorMs = useGameUiStore((s) => s.metrics.accumulatorMs);
  const activeBodyCount = useGameUiStore((s) => s.metrics.activeBodyCount);
  const activeColliderCount = useGameUiStore((s) => s.metrics.activeColliderCount);

  if (!visible) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Debug Telemetry Overlay"
      data-testid="debug-overlay"
      className="pointer-events-none fixed top-4 left-1/2 z-40 w-64 -translate-x-1/2 rounded-lg border border-slate-400/25 bg-slate-950/75 p-3 font-mono text-xs text-slate-100 shadow-lg backdrop-blur-md"
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-700/60 pb-1">
        <span className="font-semibold tracking-wide text-orange-400">
          SOLARA DEBUG
        </span>
        <span className="text-[10px] text-slate-400">F3 to hide</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1">
        <dt className="text-slate-400">State</dt>
        <dd className="text-right font-medium text-emerald-400" data-testid="debug-lifecycle-state">
          {lifecycleState}
        </dd>

        <dt className="text-slate-400">FPS</dt>
        <dd className="text-right tabular-nums" data-testid="debug-fps">
          {fps.toFixed(1)}
        </dd>

        <dt className="text-slate-400">Frame</dt>
        <dd className="text-right tabular-nums" data-testid="debug-frame-ms">
          {frameTimeMs.toFixed(2)} ms
        </dd>

        <dt className="text-slate-400">Physics</dt>
        <dd className="text-right tabular-nums" data-testid="debug-physics-ms">
          {physicsStepMs.toFixed(2)} ms
        </dd>

        <dt className="text-slate-400">Tick</dt>
        <dd className="text-right tabular-nums" data-testid="debug-tick-count">
          {tickCount}
        </dd>

        <dt className="text-slate-400">Accum</dt>
        <dd className="text-right tabular-nums" data-testid="debug-accumulator-ms">
          {accumulatorMs.toFixed(2)} ms
        </dd>

        <dt className="text-slate-400">Bodies</dt>
        <dd className="text-right tabular-nums" data-testid="debug-body-count">
          {activeBodyCount}
        </dd>

        <dt className="text-slate-400">Colliders</dt>
        <dd className="text-right tabular-nums" data-testid="debug-collider-count">
          {activeColliderCount}
        </dd>
      </dl>
    </aside>
  );
}
