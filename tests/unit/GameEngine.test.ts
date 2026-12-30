import { describe, expect, it, vi } from 'vitest';

import { EventBus } from '@/engine/EventBus';
import { GameEngine } from '@/engine/GameEngine';
import { InputManager } from '@/engine/InputManager';
import type { PhysicsEngine } from '@/engine/PhysicsEngine';
import type { RenderingEngine } from '@/engine/RenderingEngine';
import type { SceneManager } from '@/engine/SceneManager';
import { FIXED_DT } from '@/lib/constants';
import type { EngineLifecycleState } from '@/types/engine';
import type { IGameNetwork } from '@/types/network';

function createMockDependencies() {
  const eventBus = new EventBus();
  const physics = {
    id: 'physics',
    isInitialized: true,
    activeBodyCount: 2,
    activeColliderCount: 2,
    physicsStepMs: 0.25,
    init: vi.fn(async () => {}),
    step: vi.fn(),
    dispose: vi.fn(),
  } as unknown as PhysicsEngine;

  const input = new InputManager();

  const scene = {
    id: 'scene',
    init: vi.fn(),
    dispose: vi.fn(),
    syncFromPhysics: vi.fn(),
    getLoadedChunks: vi.fn(() => [{ cx: 0, cz: 0 }]),
    getTestCubeTransform: vi.fn(() => null),
  } as unknown as SceneManager;

  const rendering = {
    id: 'rendering',
    init: vi.fn(),
    dispose: vi.fn(),
    snapToCurrent: vi.fn(),
    capturePreviousTransforms: vi.fn(),
    syncTransforms: vi.fn(),
  } as unknown as RenderingEngine;

  const network = {
    mode: 'local_loopback',
    state: 'disconnected',
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
    sendInput: vi.fn(),
    sendEvent: vi.fn(),
    onStateSnapshot: vi.fn(() => () => {}),
    onEvent: vi.fn(() => () => {}),
    getLatestState: vi.fn(() => null),
  } as unknown as IGameNetwork;

  return { eventBus, physics, input, scene, rendering, network };
}

describe('GameEngine', () => {
  it('transitions lifecycle booting -> loading -> running -> paused -> running -> disposed', async () => {
    const deps = createMockDependencies();
    const transitions: Array<{ from: EngineLifecycleState; to: EngineLifecycleState }> = [];
    deps.eventBus.on('engine:state_changed', (payload) => transitions.push(payload));

    const engine = new GameEngine(deps);
    expect(engine.state).toBe('booting');

    await engine.bootstrap();
    expect(engine.state).toBe('running');

    engine.pause();
    expect(engine.state).toBe('paused');

    engine.resume();
    expect(engine.state).toBe('running');

    engine.togglePause();
    expect(engine.state).toBe('paused');

    engine.togglePause();
    expect(engine.state).toBe('running');

    engine.dispose();
    expect(engine.state).toBe('disposed');

    // Second dispose is a safe no-op.
    engine.dispose();

    expect(transitions).toEqual([
      { from: 'booting', to: 'loading' },
      { from: 'loading', to: 'running' },
      { from: 'running', to: 'paused' },
      { from: 'paused', to: 'running' },
      { from: 'running', to: 'paused' },
      { from: 'paused', to: 'running' },
      { from: 'running', to: 'disposed' },
    ]);
  });

  it('makes bootstrap() idempotent when already running', async () => {
    const deps = createMockDependencies();
    const engine = new GameEngine(deps);

    await engine.bootstrap();
    await engine.bootstrap();

    expect(deps.physics.init).toHaveBeenCalledTimes(1);
    expect(deps.scene.init).toHaveBeenCalledTimes(1);
    expect(deps.network.connect).toHaveBeenCalledTimes(1);

    engine.dispose();
  });

  it('handles AbortSignal cancellation safely during bootstrap (Strict Mode)', async () => {
    const deps = createMockDependencies();
    let resolvePhysics!: () => void;
    deps.physics.init = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePhysics = resolve;
        })
    );

    const engine = new GameEngine(deps);
    const controller = new AbortController();

    const bootPromise = engine.bootstrap(controller.signal);
    controller.abort();
    resolvePhysics();
    await bootPromise;

    expect(engine.state).toBe('disposed');
    expect(deps.scene.init).not.toHaveBeenCalled();
    expect(deps.physics.dispose).toHaveBeenCalledTimes(1);
  });

  it('executes fixed timestep accurately for 16.6ms, 8.3ms, and 0ms frame deltas', async () => {
    const deps = createMockDependencies();
    const engine = new GameEngine(deps);
    await engine.bootstrap();

    // 0 ms delta advances 0 steps with alpha = 0.
    const zeroResult = engine.tick(0);
    expect(zeroResult.stepsExecuted).toBe(0);
    expect(zeroResult.alpha).toBe(0);
    expect(deps.physics.step).toHaveBeenCalledTimes(0);

    // 8.3 ms delta accumulates less than one 16.67 ms fixed step.
    const halfResult = engine.tick(0.0083);
    expect(halfResult.stepsExecuted).toBe(0);
    expect(halfResult.alpha).toBeGreaterThan(0);
    expect(halfResult.alpha).toBeLessThan(1);

    // Adding 16.6 ms crosses one fixed step (24.9 ms total -> 1 step, ~8.23 ms remainder).
    const fullResult = engine.tick(0.0166);
    expect(fullResult.stepsExecuted).toBe(1);
    expect(fullResult.alpha).toBeGreaterThanOrEqual(0);
    expect(fullResult.alpha).toBeLessThan(1);
    expect(deps.physics.step).toHaveBeenCalledTimes(1);
    expect(deps.physics.step).toHaveBeenCalledWith(FIXED_DT);

    // Adding another 8.4 ms completes the second step (16.63 ms remainder ~ 1 step? wait: 8.23 + 8.4 = 16.63 < 16.6667).
    const followUp = engine.tick(0.0085);
    expect(followUp.stepsExecuted).toBe(1);
    expect(followUp.alpha).toBeGreaterThanOrEqual(0);
    expect(followUp.alpha).toBeLessThan(1);

    engine.dispose();
  });

  it('clamps 100ms frame delta to 50ms and caps steps at <= 3 per frame', async () => {
    const deps = createMockDependencies();
    const engine = new GameEngine(deps);
    await engine.bootstrap();

    // 100 ms clamped to 50 ms = 3 * 16.6667 ms -> capped at 3 steps.
    const result1 = engine.tick(0.1);
    expect(result1.stepsExecuted).toBeLessThanOrEqual(3);
    expect(result1.stepsExecuted).toBe(3);
    expect(result1.alpha).toBeGreaterThanOrEqual(0);
    expect(result1.alpha).toBeLessThan(1);

    // Subsequent huge spike stays capped at 3 steps per frame.
    const result2 = engine.tick(1.0);
    expect(result2.stepsExecuted).toBeLessThanOrEqual(3);
    expect(result2.alpha).toBeGreaterThanOrEqual(0);
    expect(result2.alpha).toBeLessThan(1);

    engine.dispose();
  });

  it('freezes simulation ticks and accumulator while paused', async () => {
    const deps = createMockDependencies();
    const engine = new GameEngine(deps);
    await engine.bootstrap();

    engine.tick(FIXED_DT);
    expect(engine.getMetrics().tickCount).toBe(1);
    const alphaBeforePause = engine.interpolationAlpha;

    engine.pause();
    const pausedTick = engine.tick(0.05);
    expect(pausedTick.stepsExecuted).toBe(0);
    expect(pausedTick.alpha).toBe(alphaBeforePause);
    expect(engine.getMetrics().tickCount).toBe(1);
    expect(deps.physics.step).toHaveBeenCalledTimes(1);

    engine.resume();
    const resumedTick = engine.tick(0.02);
    expect(resumedTick.stepsExecuted).toBe(1);
    expect(engine.getMetrics().tickCount).toBe(2);

    engine.dispose();
  });

  it('reports accurate EngineMetrics snapshot', async () => {
    const deps = createMockDependencies();
    const engine = new GameEngine(deps);
    await engine.bootstrap();

    engine.tick(0.02);
    const metrics = engine.getMetrics();

    expect(metrics.tickCount).toBe(1);
    expect(metrics.activeBodyCount).toBe(2);
    expect(metrics.activeColliderCount).toBe(2);
    expect(metrics.physicsStepMs).toBe(0.25);
    expect(metrics.frameTimeMs).toBeCloseTo(20, 4);
    expect(metrics.accumulatorMs).toBeGreaterThan(0);
    expect(metrics.fps).toBeGreaterThan(0);

    engine.dispose();
  });
});
