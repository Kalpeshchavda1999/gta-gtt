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

export interface EngineMetrics {
  fps: number;
  frameTimeMs: number;
  physicsStepMs: number;
  tickCount: number;
  accumulatorMs: number;
  activeBodyCount: number;
  activeColliderCount: number;
}
