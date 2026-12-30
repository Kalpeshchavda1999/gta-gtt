import type { ChunkKey, Quat, Vec3 } from './engine';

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
  health: number; // 0..100
  armor: number; // 0..100
  stamina: number; // 0..100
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
  hullHealth: number; // 0..100
  damageState: VehicleDamageState;
  headlightsOn: boolean;
  brakingLightsOn: boolean;
  sirenOn: boolean;
  isOwned: boolean;
}

export interface IWorldState {
  tick: number;
  serverTimeMs: number;
  timeOfDayHours: number; // 0.0 .. 24.0
  activeChunks: ChunkKey[];
  players: Record<string, IPlayerState>;
  vehicles: Record<string, IVehicleState>;
  activeMissionId: string | null;
  globalFlags: Record<string, boolean | number | string>;
}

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
