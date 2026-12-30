import type { IWorldState } from '@/types/entities';
import type { IGameEvent, IGameEventMap } from '@/types/events';
import type {
  IGameNetwork,
  IPlayerInput,
  NetworkConnectionState,
} from '@/types/network';

export class LocalLoopbackNetwork implements IGameNetwork {
  readonly mode = 'local_loopback' as const;

  private connectionState: NetworkConnectionState = 'disconnected';
  private latestState: IWorldState | null = null;
  private lastInput: IPlayerInput | null = null;
  private playerId: string | null = null;

  private readonly stateListeners = new Set<(state: IWorldState) => void>();
  private readonly eventListeners = new Set<(event: IGameEvent) => void>();

  get state(): NetworkConnectionState {
    return this.connectionState;
  }

  getPlayerId(): string | null {
    return this.playerId;
  }

  getLastInput(): IPlayerInput | null {
    return this.lastInput;
  }

  async connect(options: { playerId: string; roomId?: string }): Promise<void> {
    this.connectionState = 'connecting';
    this.playerId = options.playerId;
    this.connectionState = 'connected';
  }

  async disconnect(): Promise<void> {
    this.connectionState = 'disconnected';
    this.playerId = null;
    this.lastInput = null;
    this.latestState = null;
    this.stateListeners.clear();
    this.eventListeners.clear();
  }

  sendInput(input: IPlayerInput): void {
    if (this.connectionState !== 'connected') {
      return;
    }
    this.lastInput = input;
  }

  sendEvent<K extends keyof IGameEventMap>(event: IGameEvent<K>): void {
    if (this.connectionState !== 'connected') {
      return;
    }
    const snapshot = Array.from(this.eventListeners);
    for (const listener of snapshot) {
      listener(event as IGameEvent);
    }
  }

  publishSnapshot(state: IWorldState): void {
    this.latestState = state;
    if (this.connectionState !== 'connected') {
      return;
    }
    const snapshot = Array.from(this.stateListeners);
    for (const listener of snapshot) {
      listener(state);
    }
  }

  onStateSnapshot(listener: (state: IWorldState) => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onEvent(listener: (event: IGameEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  getLatestState(): IWorldState | null {
    return this.latestState;
  }
}
