# 25 — API and Interface Contracts

This document is the **single source of truth** for TypeScript interfaces, module contracts, `EventBus` payloads, local storage schemas, and future multiplayer contracts across *Solara Bay*. Implementation files under `src/types/` must mirror these contracts under TypeScript `strict: true`.

---

## 1. Core Primitives & World Coordinates

```ts
export type Vec3 = { x: number; y: number; z: number };
export type Quat = { x: number; y: number; z: number; w: number };
export type ChunkKey = `${number}_${number}`; // e.g., "3_4" for cx=3, cz=4

export interface ChunkCoord {
  cx: number; // 0..7 (8x8 Solara Bay grid)
  cz: number; // 0..7
}

export type DistrictId =
  | 'harborfront'
  | 'downtown'
  | 'sunridge_hills'
  | 'industrial_flats';

export type EngineLifecycleState =
  | 'booting'
  | 'menu'
  | 'loading'
  | 'running'
  | 'paused'
  | 'disposed';

export type GameScreen =
  | 'title'
  | 'loading'
  | 'hud'
  | 'pause'
  | 'settings'
  | 'save_load'
  | 'map'
  | 'inventory'
  | 'mission_summary'
  | 'busted'
  | 'wasted';
```

---

## 2. Canonical Multiplayer-Ready Contracts (Shared Single-Player & Future Colyseus)

> **Important:** In Phases 1–12, these contracts are implemented strictly in-process by `LocalLoopbackNetwork`. No live WebSockets or Colyseus dependencies exist yet.

```ts
export interface IPlayerInput {
  seq: number;                // Monotonic input sequence number (for future reconciliation)
  timestampMs: number;
  moveX: number;              // -1 (left) .. +1 (right)
  moveZ: number;              // -1 (backward) .. +1 (forward)
  lookYawDelta: number;       // Radians
  lookPitchDelta: number;     // Radians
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

export type PlayerMovementState =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'jump'
  | 'fall'
  | 'land'
  | 'crouch'
  | 'enter_vehicle'
  | 'exit_vehicle'
  | 'stagger'
  | 'dead';

export interface IPlayerState {
  playerId: string;
  position: Vec3;
  rotation: Quat;
  velocity: Vec3;
  yaw: number;
  movementState: PlayerMovementState;
  vehicleId: string | null;
  seatIndex: number | null;
  health: number;             // 0..100
  armor: number;              // 0..100
  stamina: number;            // 0..100
  wantedLevel: 0 | 1 | 2 | 3 | 4 | 5;
  lastProcessedInputSeq: number;
}

export type VehicleType = 'car' | 'motorcycle' | 'police_cruiser' | 'truck';
export type VehicleDamageState = 'pristine' | 'damaged' | 'smoking' | 'critical' | 'wrecked';

export interface IVehicleState {
  vehicleId: string;
  modelId: string;
  type: VehicleType;
  ownerPlayerId: string | null;
  driverPlayerId: string | null;
  position: Vec3;
  rotation: Quat;
  linearVelocity: Vec3;
  angularVelocity: Vec3;
  steerAngle: number;
  throttle: number;
  brake: number;
  speedKmh: number;
  hullHealth: number;         // 0..100
  damageState: VehicleDamageState;
  headlightsOn: boolean;
  brakingLightsOn: boolean;
  sirenOn: boolean;
  isOwned: boolean;
}

export interface IWorldState {
  tick: number;
  serverTimeMs: number;
  timeOfDayHours: number;     // 0.0 .. 24.0
  activeChunks: ChunkKey[];
  players: Record<string, IPlayerState>;
  vehicles: Record<string, IVehicleState>;
  activeMissionId: string | null;
  globalFlags: Record<string, boolean | number | string>;
}

export interface IGameEventMap {
  'engine:state_changed': { from: EngineLifecycleState; to: EngineLifecycleState };
  'chunk:loaded': { chunk: ChunkCoord; district: DistrictId };
  'chunk:unloaded': { chunk: ChunkCoord };
  'player:damaged': { amount: number; source: string; healthAfter: number; armorAfter: number };
  'player:wasted': { position: Vec3 };
  'player:busted': { position: Vec3; wantedLevel: number };
  'player:respawned': { locationId: string; position: Vec3 };
  'player:interacted': { targetId: string; kind: 'vehicle' | 'mission' | 'pickup' | 'garage' | 'safehouse' };
  'vehicle:entered': { vehicleId: string; seatIndex: number };
  'vehicle:exited': { vehicleId: string; position: Vec3 };
  'vehicle:damaged': { vehicleId: string; hullHealth: number; damageState: VehicleDamageState };
  'vehicle:wrecked': { vehicleId: string; position: Vec3 };
  'wanted:changed': { previous: number; current: number; heat: number };
  'police:state_changed': { unitId: string; state: PolicePursuitState };
  'mission:state_changed': { missionId: string; state: MissionLifecycleState };
  'mission:objective_updated': { missionId: string; objectiveId: string; progress: number };
  'mission:completed': { missionId: string; rewardCash: number; rewardXp: number };
  'mission:failed': { missionId: string; reason: string };
  'progression:cash_changed': { delta: number; balance: number; reason: string };
  'progression:xp_gained': { delta: number; totalXp: number; level: number; leveledUp: boolean };
  'inventory:updated': { slotsUsed: number; maxSlots: number };
  'save:completed': { slotId: string; isAutosave: boolean; savedAtIso: string };
  'save:error': { slotId: string; code: StorageErrorCode; message: string };
  'ui:toast': { id: string; level: 'info' | 'success' | 'warning' | 'error'; message: string; durationMs: number };
  'render:context_lost': { timestampMs: number };
}

export type IGameEvent<K extends keyof IGameEventMap = keyof IGameEventMap> = {
  type: K;
  payload: IGameEventMap[K];
  timestampMs: number;
};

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
```

---

## 3. Domain Types: NPC, Police, Missions, Inventory, Progression

```ts
export type NpcState =
  | 'walk'
  | 'idle'
  | 'wait_crosswalk'
  | 'flee'
  | 'react'
  | 'down';

export type PolicePursuitState =
  | 'patrol'
  | 'alert'
  | 'investigate'
  | 'chase_foot'
  | 'chase_vehicle'
  | 'search'
  | 'cooldown'
  | 'clear';

export type MissionLifecycleState =
  | 'locked'
  | 'available'
  | 'active'
  | 'objective_complete'
  | 'succeeded'
  | 'failed'
  | 'abandoned';

export type MissionObjectiveType =
  | 'reach_location'
  | 'enter_vehicle'
  | 'collect_item'
  | 'deliver'
  | 'evade_police'
  | 'defeat_target'
  | 'timed_race';

export interface MissionObjectiveDefinition {
  id: string;
  type: MissionObjectiveType;
  label: string;
  targetPosition?: Vec3;
  targetRadiusM?: number;
  targetEntityId?: string;
  targetCount?: number;
  timeLimitSec?: number;
}

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  district: DistrictId;
  giverId: string;
  prerequisiteMissionIds: string[];
  requiredLevel: number;
  startPosition: Vec3;
  objectives: MissionObjectiveDefinition[];
  rewards: {
    cash: number;
    xp: number;
    unlockItemIds?: string[];
    unlockVehicleIds?: string[];
  };
  failOnWasted: boolean;
  failOnBusted: boolean;
}

export interface InventoryItemSlot {
  itemId: string;
  quantity: number;
  equipped: boolean;
}

export interface PlayerProgressionState {
  cash: number;
  xp: number;
  level: number;
  health: number;
  armor: number;
  stamina: number;
  unlockedVehicleIds: string[];
  unlockedItemIds: string[];
  completedMissionIds: string[];
}
```

---

## 4. Storage Schemas (`Cookies`, `localStorage`, `IndexedDB`)

> **Zero DB, Zero Cloud:** Cookies hold small settings only (`< 4 KB`). Full save games live solely in `IndexedDB`.

```ts
export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface CookieSettingsV1 {
  version: 1;
  graphics: {
    preset: GraphicsPreset;
    shadowQuality: 'off' | 'low' | 'medium' | 'high';
    drawDistanceScale: number; // 0.6 .. 1.5
    antialiasing: boolean;
  };
  audio: {
    master: number;            // 0 .. 1
    sfx: number;
    engine: number;
    ambience: number;
    ui: number;
    muted: boolean;
  };
  controls: {
    mouseSensitivity: number;  // 0.1 .. 3.0
    invertY: boolean;
    toggleSprint: boolean;
    toggleCrouch: boolean;
    reducedMotion: boolean;
  };
}

export interface LocalUiPrefsV1 {
  version: 1;
  hudScale: number;            // 0.8 .. 1.25
  showHints: boolean;
  showFpsCounter: boolean;
  lastSaveSlotId: string | null;
  dismissedTutorialIds: string[];
}

export interface SaveSlotMetadata {
  slotId: string;              // "autosave", "slot_1", "slot_2", "slot_3"
  label: string;
  isAutosave: boolean;
  schemaVersion: number;
  savedAtIso: string;
  playtimeSeconds: number;
  district: DistrictId;
  cash: number;
  level: number;
  activeMissionId: string | null;
}

export interface SaveGameDataV1 {
  schemaVersion: 1;
  checksumSha256: string;      // Integrity check for corruption/bad imports
  metadata: SaveSlotMetadata;
  player: {
    position: Vec3;
    rotation: Quat;
    health: number;
    armor: number;
    stamina: number;
    currentVehicleId: string | null;
  };
  progression: PlayerProgressionState;
  inventory: {
    maxSlots: number;
    slots: InventoryItemSlot[];
    ownedVehicles: Array<{
      vehicleId: string;
      modelId: string;
      garageId: string;
      colorHex: string;
    }>;
  };
  missions: {
    activeMissionId: string | null;
    activeObjectiveIndex: number;
    completedIds: string[];
    failedCounts: Record<string, number>;
  };
  world: {
    timeOfDayHours: number;
    flags: Record<string, boolean | number | string>;
    discoveredLandmarks: string[];
  };
}

export type StorageErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'STORAGE_UNAVAILABLE'
  | 'CORRUPT_DATA'
  | 'CHECKSUM_MISMATCH'
  | 'INVALID_SCHEMA'
  | 'MIGRATION_FAILED'
  | 'NOT_FOUND';

export interface IStorageService {
  // Cookies (small settings only)
  loadSettings(): CookieSettingsV1;
  saveSettings(settings: CookieSettingsV1): void;

  // localStorage (simple UI prefs)
  loadUiPrefs(): LocalUiPrefsV1;
  saveUiPrefs(prefs: LocalUiPrefsV1): void;

  // IndexedDB (full versioned game saves)
  listSaveSlots(): Promise<SaveSlotMetadata[]>;
  saveSlot(slotId: string, data: SaveGameDataV1): Promise<void>;
  loadSlot(slotId: string): Promise<SaveGameDataV1 | null>;
  deleteSlot(slotId: string): Promise<void>;
  exportSlotAsJson(slotId: string): Promise<string>;
  importSlotFromJson(slotId: string, rawJson: string): Promise<SaveGameDataV1>;
  resetAllLocalData(): Promise<void>;
}
```

---

## 5. Module Contracts (All 17 Modular Monolith Modules)

```ts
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
  raycast(origin: Vec3, direction: Vec3, maxDist: number, groupMask: number): {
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
  reportOffense(kind: 'collision' | 'reckless' | 'theft' | 'evasion' | 'assault', heatDelta: number): void;
  getWantedLevel(): 0 | 1 | 2 | 3 | 4 | 5;
  clearWanted(): void;
}

export interface IMissionManager extends IGameModule {
  loadDefinitions(definitions: MissionDefinition[]): void;
  startMission(missionId: string): boolean;
  abandonActiveMission(): void;
  step(fixedDt: number, player: IPlayerState, vehicle: IVehicleState | null): void;
  getActiveMissionState(): { missionId: string; objectiveIndex: number; label: string; progress: number } | null;
  getSerializableState(): SaveGameDataV1['missions'];
  restoreState(data: SaveGameDataV1['missions']): void;
}

export interface IInventoryManager extends IGameModule {
  addItem(itemId: string, quantity: number): boolean;
  removeItem(itemId: string, quantity: number): boolean;
  hasItem(itemId: string, minQuantity?: number): boolean;
  registerOwnedVehicle(vehicleId: string, modelId: string, garageId: string, colorHex: string): void;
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
  showToast(level: 'info' | 'success' | 'warning' | 'error', message: string, durationMs?: number): void;
  setActiveScreen(screen: GameScreen): void;
}
```

*(Module #16 is `IStorageService` in Section 4; Module #17 is `IGameNetwork` in Section 2.)*

---

## 6. Contract Governance Rules

1. Breaking changes to any interface in this document require updating both `25_API_AND_INTERFACE_CONTRACTS.md` and the affected phase doc(s) before changing code.
2. Save schema changes (`SaveGameDataV1` → `SaveGameDataV2`) **must** bump `schemaVersion` and add a tested migration function in `SaveMigrations.ts`.
3. Every `IGameNetwork` payload must remain JSON/MessagePack-serializable (no class instances, functions, Three.js vectors, or Rapier pointers).

---

## 7. Cross-References

* System Architecture: [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)
* Local Storage Architecture: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
* Future Multiplayer Architecture: [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)
* Physics Architecture: [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md)
* Player & Vehicle Specs: [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md), [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md)
