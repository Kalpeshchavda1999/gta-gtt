# 09 — NPC & Traffic AI System

> **Document Scope:** Pedestrian waypoint/nav-graph FSM, traffic lane spline graph, intersection signals & right-of-way, obstacle avoidance, spawn/despawn pooling around active chunks, simulation LOD ticks, performance budget caps, and TypeScript contracts.  
> **Related Docs:** [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Architecture Overview

Ambient life in Solara Bay is split into two lightweight headless systems managed by `GameEngine`:

1. **`NpcAiSystem` (Pedestrians):** Walks sidewalks, waits at crosswalks, idles near plazas/piers, reacts to danger, and flees from high-speed vehicles or gunfire.
2. **`TrafficAiSystem` (Civilian Vehicles):** Drives connected lane splines, obeys intersection signals and right-of-way rules, maintains safe following gaps, and despawns cleanly when out of range.

Both systems avoid heavy A* navmesh queries at runtime by operating directly on **pre-authored chunk-partitioned waypoint graphs** exported alongside Solara Bay's road geometry.

---

## 2. Pedestrian AI (`NpcAiSystem`)

### 2.1 Sidewalk Waypoint Graph
- Each chunk stores `PedNode` points placed down the center of sidewalks (`offset = ±(roadHalfWidth + 2.0 m)`), connected by bidirectional `PedEdge` segments.
- Crosswalk edges carry `edgeType: 'crosswalk'` and reference an `intersectionId` + `axis: 'NS' | 'EW'` so pedestrians know when to stop.
- Plazas (Marina Pier Market, Downtown Tower Plaza, Sunridge Overlook) expose `poiType: 'idle_spot'` nodes where NPCs pause for `3–8 s`.

### 2.2 Pedestrian FSM

```mermaid
stateDiagram-v2
    [*] --> Walk
    Walk --> Idle: reachPoiSpot && roll < 0.3
    Idle --> Walk: idleTimerDone
    Walk --> WaitCrosswalk: enterCrosswalk && signal != walk
    WaitCrosswalk --> Walk: signal == walk
    Walk --> React: nearHonk || nearCollision || nearGunshot
    Idle --> React: nearThreat
    WaitCrosswalk --> React: nearThreat
    React --> Flee: threatHigh
    React --> Walk: threatCleared
    Flee --> Walk: distanceFromThreat > 35m && calmTimerDone
    Walk --> Ragdoll: hitByVehicle || knockedOut
    React --> Ragdoll: hitByVehicle || knockedOut
    Flee --> Ragdoll: hitByVehicle || knockedOut
    Ragdoll --> Walk: recoverTimerDone (lowImpact)
    Ragdoll --> [*]: despawnAfterDown (highImpact)
```

| State | Movement | Collision / Physics | Visual Clip |
| --- | --- | --- | --- |
| `Walk` | `1.35 – 1.75 m/s` along sidewalk edge with `±0.4 m` lane jitter | Lightweight capsule / kinematic mover (Near LOD only) | `npc_walk` |
| `Idle` | Stationary facing POI or paired neighbor | Static cylinder trigger | `npc_idle` |
| `WaitCrosswalk` | Stopped at curb ramp facing opposite side | Same as `Idle` | `npc_idle` |
| `React` | `0.6 – 1.0 s` look-at/startle toward threat (`horn`, `crash`, `weapon`) | Kinematic mover | `npc_startle` |
| `Flee` | `4.2 – 5.0 m/s` away from threat along nearest connected edge | Avoids entering road if sidewalk exists | `npc_run` |
| `Ragdoll` / `Down` | Knocked impulse decay (`2.5 s`); despawns cleanly out of view if down | Simplified falling capsule or dynamic dummy | `npc_fall` |

---

## 3. Traffic AI (`TrafficAiSystem`)

### 3.1 Lane Spline Graph
- Every road class from [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) emits directed **`TrafficLane`** splines (`right-hand traffic`).
- Each lane node holds `{ id, pos, tangent, speedLimitMps, width, nextLaneIds[], intersectionId?, stopLineOffset? }`.
- Lane changes are restricted to straight multi-lane segments (`Bayfront Arterial`, `Dockside Ring Rd`) when a faster car approaches a stalled/slow vehicle ahead.

### 3.2 Intersection Signals & Right-of-Way
Each of the **12 signalized 4-way intersections** runs an independent phase timer:

| Phase | Duration | North-South Traffic | East-West Traffic | Ped Crosswalks |
| --- | --- | --- | --- | --- |
| `NS_GREEN` | `12.0 s` | Go | Red (Stop) | NS Walk / EW Wait |
| `NS_YELLOW` | `2.5 s` | Clear / Brake | Red (Stop) | Flash Don't Walk |
| `ALL_RED_1` | `1.5 s` | Stop | Stop | Clear |
| `EW_GREEN` | `12.0 s` | Red (Stop) | Go | EW Walk / NS Wait |
| `EW_YELLOW` | `2.5 s` | Red (Stop) | Clear / Brake | Flash Don't Walk |
| `ALL_RED_2` | `1.5 s` | Stop | Stop | Clear |

**Priority / Deadlock Prevention:**
- **4-Way Stop (non-signalized):** FIFO queue per intersection; vehicles wait max `1.0 s` after arriving, yielding to any vehicle already inside the box.
- **Anti-Gridlock Timeout:** If a stopped traffic vehicle makes `< 0.5 m` progress for `> 12.0 s` while not facing a red light, it attempts a safe slow creep or quietly flags for despawn once out of player camera frustum.
- **Player Honk / Siren Yield:** Civilian cars slightly pull right and slow down when an active Police Cruiser (`sirenActive: true`) approaches within `25 m`.

---

## 4. Obstacle Avoidance & Path Following

Traffic vehicles follow their target spline point using a **pure-pursuit lookahead** (`lookahead = clamp(speed * 0.6, 5.0, 14.0) m`):
1. **Forward Cone Check:** Check vehicles, pedestrians, and player within `frontDist = max(6.0, speed * 1.4)` m and `±1.8 m` lateral corridor.
2. **Proportional Braking:**
   - Distance `< 4.0 m`: full emergency stop (`brake = 1.0`).
   - Distance `4.0 – frontDist`: smooth speed match to leader vehicle.
3. **Player Bump Response:** Light bump → horn + brief stop (`1.5 s`). Heavy hit → emergency lights, brief stall, emits heat event to `PoliceAiSystem` if witnessed.

---

## 5. Pooling, Spawn/Despawn & LOD Simulation

To hold **60 FPS** in browser WASM/WebGL2, both systems use strict **object pooling** (pre-allocated instances; zero GC churn during driving).

### 5.1 Spawn & Despawn Rings
- **Pedestrians:** Spawn on active sidewalk nodes `45 m – 150 m` from the player (never inside camera frustum if closer than `55 m`). Despawn when `> 180 m` from player.
- **Traffic:** Spawn on lane nodes `70 m – 210 m` from player facing away/perpendicular when possible. Despawn when `> 250 m` from player or flipped/stuck out of sight.

### 5.2 Simulation LOD Tiers

| Tier | Distance from Player | Update Frequency | Physics Representation | Rendering |
| --- | --- | --- | --- | --- |
| **Near** | `0 – 90 m` | `30 – 60 Hz` | Kinematic/simplified collider (real Rapier body for hit reaction) | Full low-poly GLB + animations / spinning wheels |
| **Mid / Far** | `90 – 200 m` | `10 Hz` (staggered) | Zero Rapier bodies (pure spline/graph math) | `InstancedMesh` / simplified LOD mesh |
| **Culled** | `> 200 m` | Pooled (inactive) | None | Hidden (`visible = false`) |

### 5.3 Hard Budget Caps (Desktop Presets)

| Entity Class | Low Preset | Medium Preset | High Preset (Default) | Ultra Preset |
| --- | --- | --- | --- | --- |
| Max Active Pedestrians | `18` | `30` | `45` | `60` |
| Max Active Traffic Vehicles | `10` | `18` | `26` | `36` |
| Max Near-LOD Physics AI Cars | `4` | `6` | `10` | `14` |
| Max AI Step Time Budget | `<= 1.2 ms` | `<= 1.5 ms` | `<= 2.0 ms` | `<= 2.5 ms` |

---

## 6. TypeScript Contracts

Canonical copies also appear in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md).

```ts
export type NpcState = 'Walk' | 'Idle' | 'WaitCrosswalk' | 'React' | 'Flee' | 'Ragdoll';

export type SignalPhase =
  | 'NS_GREEN'
  | 'NS_YELLOW'
  | 'ALL_RED_1'
  | 'EW_GREEN'
  | 'EW_YELLOW'
  | 'ALL_RED_2';

export interface NpcEntity {
  id: string;
  archetypeId: string;
  position: { x: number; y: number; z: number };
  yaw: number;
  state: NpcState;
  lodTier: 'near' | 'far' | 'culled';
  currentNodeId: string;
  targetNodeId: string | null;
  speedMps: number;
  stateTimerSec: number;
}

export interface TrafficLaneNode {
  id: string;
  position: { x: number; y: number; z: number };
  tangent: { x: number; y: number; z: number };
  speedLimitMps: number;
  nextNodeIds: string[];
  intersectionId?: string;
  isStopLine?: boolean;
}

export interface TrafficAgent {
  vehicleId: string;
  classId: 'sedan' | 'coupe' | 'suv' | 'moto';
  currentNodeId: string;
  targetSpeedMps: number;
  currentSpeedMps: number;
  lodTier: 'near' | 'far' | 'culled';
  stuckTimerSec: number;
  yieldingToSiren: boolean;
}
```

---

## 7. Related Documents

- [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) — Road cross-sections & intersections
- [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) — Civilian reaction to wanted pursuits
- [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) — Pooling & `InstancedMesh` budgets
- [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) — Full AI system interfaces
