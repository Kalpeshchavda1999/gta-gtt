import type { IWorldState } from './entities';
import type { IGameEvent, IGameEventMap } from './events';

export interface IPlayerInput {
  seq: number; // Monotonic input sequence number (for future reconciliation)
  timestampMs: number;
  moveX: number; // -1 (left) .. +1 (right)
  moveZ: number; // -1 (backward) .. +1 (forward)
  lookYawDelta: number; // Radians
  lookPitchDelta: number; // Radians
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
  interact: boolean;
  brake: boolean;
  handbrake: boolean;
  fireOrAction: boolean;
  cameraModeToggle: boolean;
  lookBack: boolean;
}

export type NetworkConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface IGameNetwork {
  readonly mode: 'local_loopback' | 'colyseus';
  readonly state: NetworkConnectionState;
  connect(options: { playerId: string; roomId?: string }): Promise<void>;
  disconnect(): Promise<void>;
  sendInput(input: IPlayerInput): void;
  sendEvent<K extends keyof IGameEventMap>(event: IGameEvent<K>): void;
  onStateSnapshot(listener: (state: IWorldState) => void): () => void;
  onEvent(listener: (event: IGameEvent) => void): () => void;
  getLatestState(): IWorldState | null;
}
