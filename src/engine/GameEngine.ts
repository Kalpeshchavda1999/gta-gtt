import {
  FIXED_DT,
  MAX_FRAME_DELTA,
  MAX_STEPS_PER_FRAME,
} from '@/lib/constants';
import { createLogger } from '@/lib/logger';
import { clamp } from '@/lib/math';
import type { EngineLifecycleState, EngineMetrics } from '@/types/engine';
import type { IWorldState } from '@/types/entities';
import type { IGameEngine } from '@/types/modules';
import type { IGameNetwork } from '@/types/network';

import { EventBus } from './EventBus';
import { InputManager } from './InputManager';
import { PhysicsEngine } from './PhysicsEngine';
import { RenderingEngine } from './RenderingEngine';
import { SceneManager } from './SceneManager';
import { createNetwork } from '@/network/NetworkFactory';

const log = createLogger('GameEngine');

export interface TickResult {
  stepsExecuted: number;
  alpha: number;
}

export interface GameEngineDependencies {
  eventBus?: EventBus;
  physics?: PhysicsEngine;
  input?: InputManager;
  scene?: SceneManager;
  rendering?: RenderingEngine;
  network?: IGameNetwork;
}

export interface GameEngineOptions extends GameEngineDependencies {
  playerId?: string;
}

const MAX_ALPHA_BELOW_ONE = 0.999999;

export class GameEngine implements IGameEngine {
  readonly id = 'game_engine';

  readonly eventBus: EventBus;
  readonly physics: PhysicsEngine;
  readonly input: InputManager;
  readonly scene: SceneManager;
  readonly rendering: RenderingEngine;
  readonly network: IGameNetwork;

  private readonly playerId: string;
  private lifecycleState: EngineLifecycleState = 'booting';
  private bootPromise: Promise<void> | null = null;
  private aborted = false;

  private accumulator = 0;
  private alpha = 0;
  private tickCount = 0;
  private smoothedFps = 60;
  private lastFrameTimeMs = 0;

  constructor(options?: GameEngineOptions) {
    this.playerId = options?.playerId ?? 'local_player';
    this.eventBus = options?.eventBus ?? new EventBus();
    this.physics = options?.physics ?? new PhysicsEngine();
    this.input = options?.input ?? new InputManager();
    this.scene = options?.scene ?? new SceneManager(this.physics, this.eventBus);
    this.rendering = options?.rendering ?? new RenderingEngine(this.scene, this.eventBus);
    this.network = options?.network ?? createNetwork('local_loopback');
  }

  get state(): EngineLifecycleState {
    return this.lifecycleState;
  }

  get interpolationAlpha(): number {
    return this.alpha;
  }

  async init(): Promise<void> {
    await this.bootstrap();
  }

  async bootstrap(signal?: AbortSignal): Promise<void> {
    if (this.lifecycleState === 'running' || this.lifecycleState === 'paused') {
      return;
    }
    if (this.lifecycleState === 'disposed') {
      return;
    }
    if (signal?.aborted) {
      this.dispose();
      return;
    }
    if (this.bootPromise !== null) {
      return this.bootPromise;
    }

    const abortHandler = (): void => {
      this.aborted = true;
    };
    signal?.addEventListener('abort', abortHandler, { once: true });

    this.bootPromise = this.runBootstrap(signal).finally(() => {
      signal?.removeEventListener('abort', abortHandler);
      this.bootPromise = null;
    });

    return this.bootPromise;
  }

  private async runBootstrap(signal?: AbortSignal): Promise<void> {
    const isCancelled = (): boolean =>
      this.aborted || this.lifecycleState === 'disposed' || Boolean(signal?.aborted);

    try {
      this.transitionState('loading');

      await this.physics.init();
      if (isCancelled()) {
        this.dispose();
        return;
      }

      this.scene.init();
      this.rendering.init();
      this.input.init();

      await this.network.connect({ playerId: this.playerId });
      if (isCancelled()) {
        this.dispose();
        return;
      }

      this.accumulator = 0;
      this.alpha = 0;
      this.tickCount = 0;
      this.rendering.snapToCurrent();
      this.transitionState('running');
      log.info('GameEngine running');
    } catch (error) {
      if (!isCancelled()) {
        log.error('GameEngine bootstrap failed', error);
        this.dispose();
      }
      throw error;
    }
  }

  async startSession(_slotId?: string): Promise<void> {
    if (this.lifecycleState === 'menu') {
      this.transitionState('running');
    } else if (this.lifecycleState === 'paused') {
      this.resume();
    }
  }

  pause(): void {
    if (this.lifecycleState === 'running') {
      this.transitionState('paused');
    }
  }

  resume(): void {
    if (this.lifecycleState === 'paused') {
      this.transitionState('running');
    }
  }

  togglePause(): void {
    if (this.lifecycleState === 'running') {
      this.pause();
    } else if (this.lifecycleState === 'paused') {
      this.resume();
    }
  }

  async requestSave(_slotId: string, _isAutosave?: boolean): Promise<void> {
    // Save persistence is deferred to Phase 10 (Local Save System).
  }

  tick(rawDeltaSec: number): TickResult {
    const clampedDt = Number.isFinite(rawDeltaSec)
      ? clamp(rawDeltaSec, 0, MAX_FRAME_DELTA)
      : 0;

    if (clampedDt > 0) {
      const frameMs = clampedDt * 1000;
      const instantFps = 1 / clampedDt;
      this.lastFrameTimeMs = frameMs;
      this.smoothedFps = this.smoothedFps * 0.9 + instantFps * 0.1;
    } else if (rawDeltaSec === 0) {
      this.lastFrameTimeMs = 0;
    }

    if (this.lifecycleState !== 'running') {
      return { stepsExecuted: 0, alpha: this.alpha };
    }

    this.accumulator += clampedDt;

    let stepsExecuted = 0;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

    while (this.accumulator >= FIXED_DT && stepsExecuted < MAX_STEPS_PER_FRAME) {
      this.rendering.capturePreviousTransforms();
      const playerInput = this.input.consumeInput(nowMs);
      this.network.sendInput(playerInput);
      this.physics.step(FIXED_DT);
      this.scene.syncFromPhysics();

      this.accumulator = Math.max(0, this.accumulator - FIXED_DT);
      this.tickCount += 1;
      stepsExecuted += 1;
    }

    // Strictly guarantee alpha ∈ [0, 1).
    const rawAlpha = this.accumulator / FIXED_DT;
    this.alpha =
      rawAlpha >= 1 ? MAX_ALPHA_BELOW_ONE : clamp(rawAlpha, 0, MAX_ALPHA_BELOW_ONE);

    this.rendering.syncTransforms(this.alpha);

    return { stepsExecuted, alpha: this.alpha };
  }

  update(rawDeltaSec: number): void {
    this.tick(rawDeltaSec);
  }

  getMetrics(): EngineMetrics {
    return {
      fps: this.smoothedFps,
      frameTimeMs: this.lastFrameTimeMs,
      physicsStepMs: this.physics.physicsStepMs,
      tickCount: this.tickCount,
      accumulatorMs: this.accumulator * 1000,
      activeBodyCount: this.physics.activeBodyCount,
      activeColliderCount: this.physics.activeColliderCount,
    };
  }

  getWorldSnapshot(): IWorldState {
    const activeChunks = this.scene
      .getLoadedChunks()
      .map((c) => `${c.cx}_${c.cz}` as const);

    return {
      tick: this.tickCount,
      serverTimeMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      timeOfDayHours: 12.0,
      activeChunks,
      players: {},
      vehicles: {},
      activeMissionId: null,
      globalFlags: {},
    };
  }

  dispose(): void {
    if (this.lifecycleState === 'disposed') {
      return;
    }

    this.aborted = true;
    const from = this.lifecycleState;
    this.lifecycleState = 'disposed';

    this.input.dispose();
    this.rendering.dispose();
    this.scene.dispose();
    this.physics.dispose();
    void this.network.disconnect();

    this.eventBus.emit('engine:state_changed', { from, to: 'disposed' });
    this.eventBus.clear();
  }

  private transitionState(next: EngineLifecycleState): void {
    if (this.lifecycleState === next || this.lifecycleState === 'disposed') {
      return;
    }
    const previous = this.lifecycleState;
    this.lifecycleState = next;
    this.eventBus.emit('engine:state_changed', { from: previous, to: next });
  }
}
