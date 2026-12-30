import type { ChunkCoord, DistrictId, EngineLifecycleState, Vec3 } from './engine';
import type { PolicePursuitState, VehicleDamageState } from './entities';
import type { MissionLifecycleState } from './missions';
import type { StorageErrorCode } from './storage';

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
