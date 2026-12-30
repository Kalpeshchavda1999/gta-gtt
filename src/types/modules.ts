import type {
  ChunkCoord,
  ChunkKey,
  DistrictId,
  EngineLifecycleState,
  GameScreen,
  Vec3,
} from './engine';
import type {
  IPlayerState,
  IVehicleState,
  IWorldState,
  PlayerProgressionState,
} from './entities';
import type { IGameEventMap } from './events';
import type { MissionDefinition } from './missions';
import type { IPlayerInput } from './network';
import type { CookieSettingsV1, SaveGameDataV1 } from './storage';

export interface IEventBus {
  on<K extends keyof IGameEventMap>(
    type: K,
    handler: (payload: IGameEventMap[K]) => void
  ): () => void;
  emit<K extends keyof IGameEventMap>(type: K, payload: IGameEventMap[K]): void;
  clear(): void;
}

export interface IGameModule {
  readonly id: string;
  init(): Promise<void> | void;
  dispose(): void;
}

export interface IGameEngine extends IGameModule {
  readonly state: EngineLifecycleState;
  readonly eventBus: IEventBus;
  bootstrap(): Promise<void>;
  startSession(slotId?: string): Promise<void>;
  pause(): void;
  resume(): void;
  requestSave(slotId: string, isAutosave?: boolean): Promise<void>;
  getWorldSnapshot(): IWorldState;
}

export interface IRenderingEngine extends IGameModule {
  applyGraphicsSettings(settings: CookieSettingsV1['graphics']): void;
  notifyContextLost(): void;
  notifyContextRestored(): void;
}

export interface ISceneManager extends IGameModule {
  updateStreaming(playerPos: Vec3): ChunkCoord[];
  isChunkLoaded(chunk: ChunkCoord): boolean;
  getLoadedChunks(): ChunkCoord[];
  getDistrictAt(position: Vec3): DistrictId;
}

export interface IInputManager extends IGameModule {
  sample(seq: number, nowMs: number): IPlayerInput;
  setControlsSettings(settings: CookieSettingsV1['controls']): void;
  requestPointerLock(element: HTMLElement): void;
  exitPointerLock(): void;
  readonly isPointerLocked: boolean;
}

export interface IPhysicsEngine extends IGameModule {
  step(fixedDt: number): void;
  registerChunkColliders(chunk: ChunkCoord, descriptor: unknown): void;
  unregisterChunkColliders(chunk: ChunkCoord): void;
  raycast(
    origin: Vec3,
    direction: Vec3,
    maxDist: number,
    groupMask: number
  ): {
    hit: boolean;
    distance: number;
    point: Vec3;
    normal: Vec3;
    colliderId?: string;
  };
}

export interface IPlayerController extends IGameModule {
  step(fixedDt: number, input: IPlayerInput): void;
  getState(): IPlayerState;
  setState(state: Partial<IPlayerState>): void;
  teleport(position: Vec3, yaw?: number): void;
}

export type CameraMode = 'third_person' | 'vehicle_chase' | 'vehicle_orbit' | 'look_back';

export interface ICameraController extends IGameModule {
  update(rawDt: number, alpha: number, target: IPlayerState, vehicle: IVehicleState | null): void;
  setMode(mode: CameraMode): void;
  addShake(intensity: number, durationSec: number): void;
}

export interface IVehicleController extends IGameModule {
  step(fixedDt: number, playerInput: IPlayerInput | null, activeVehicleId: string | null): void;
  tryEnterNearest(playerPos: Vec3): string | null;
  exitVehicle(vehicleId: string): Vec3 | null;
  getVehicleState(vehicleId: string): IVehicleState | null;
  listActiveVehicles(): IVehicleState[];
  spawnVehicle(modelId: string, position: Vec3, yaw: number, isOwned?: boolean): string;
}

export interface INpcAiSystem extends IGameModule {
  step(fixedDt: number, playerPos: Vec3, activeChunks: ChunkKey[]): void;
  alertNearby(position: Vec3, radiusM: number, threat: 'vehicle' | 'weapon' | 'police'): void;
  getActiveCount(): number;
}

export interface ITrafficAiSystem extends IGameModule {
  step(fixedDt: number, playerPos: Vec3, activeChunks: ChunkKey[]): void;
  getActiveCount(): number;
}

export interface IPoliceAiSystem extends IGameModule {
  step(fixedDt: number, player: IPlayerState, vehicle: IVehicleState | null): void;
  reportOffense(
    kind: 'collision' | 'reckless' | 'theft' | 'evasion' | 'assault',
    heatDelta: number
  ): void;
  getWantedLevel(): 0 | 1 | 2 | 3 | 4 | 5;
  clearWanted(): void;
}

export interface IMissionManager extends IGameModule {
  loadDefinitions(definitions: MissionDefinition[]): void;
  startMission(missionId: string): boolean;
  abandonActiveMission(): void;
  step(fixedDt: number, player: IPlayerState, vehicle: IVehicleState | null): void;
  getActiveMissionState(): {
    missionId: string;
    objectiveIndex: number;
    label: string;
    progress: number;
  } | null;
  getSerializableState(): SaveGameDataV1['missions'];
  restoreState(data: SaveGameDataV1['missions']): void;
}

export interface IInventoryManager extends IGameModule {
  addItem(itemId: string, quantity: number): boolean;
  removeItem(itemId: string, quantity: number): boolean;
  hasItem(itemId: string, minQuantity?: number): boolean;
  registerOwnedVehicle(
    vehicleId: string,
    modelId: string,
    garageId: string,
    colorHex: string
  ): void;
  getSerializableState(): SaveGameDataV1['inventory'];
  restoreState(data: SaveGameDataV1['inventory']): void;
}

export interface IProgressionManager extends IGameModule {
  addCash(amount: number, reason: string): void;
  spendCash(amount: number, reason: string): boolean;
  addXp(amount: number): void;
  applyDamage(amount: number, source: string): void;
  respawnPlayer(reason: 'wasted' | 'busted'): Vec3;
  getState(): PlayerProgressionState;
  restoreState(state: PlayerProgressionState): void;
}

export interface IHudModule extends IGameModule {
  pushSnapshot(nowMs: number): void;
  showToast(
    level: 'info' | 'success' | 'warning' | 'error',
    message: string,
    durationMs?: number
  ): void;
  setActiveScreen(screen: GameScreen): void;
}
