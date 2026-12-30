import type { DistrictId, Vec3 } from './engine';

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
