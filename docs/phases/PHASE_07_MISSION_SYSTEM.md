# Phase 07 — Mission System

**Document Type:** Implementation Blueprint  
**Phase:** 07 of 12  
**Primary Module:** `MissionManager`  
**Previous Phase:** [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)  
**Next Phase:** [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)  
**Parent Specifications:** [10_MISSION_SYSTEM.md](../10_MISSION_SYSTEM.md) · [02_SYSTEM_ARCHITECTURE.md](../02_SYSTEM_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) · [21_DEVELOPMENT_ROADMAP.md](../21_DEVELOPMENT_ROADMAP.md) · [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md)

---

## 1. Phase Overview

Phase 07 introduces the data-driven mission framework for *Solara Bay*. It implements `MissionManager`, JSON-based mission definitions loaded from local static assets, a deterministic mission lifecycle finite state machine (FSM), objective evaluators wired into the `GameEngine` event bus, checkpoint/fail/retry handling, 3D world beacons and minimap markers, and a curated starter set of 6 playable missions spanning all 4 districts (**Harborfront**, **Downtown**, **Sunridge Hills**, and **Industrial Flats**).

This phase converts the open-world sandbox built in Phases 01–06 into a structured game loop with clear goals, spatial navigation cues, and reward hooks. Reward persistence into player stats/inventory is completed in [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md) and disk persistence in [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md); in Phase 07, rewards are emitted via typed `EventBus` events and reflected in transient HUD notifications and mission summary screens.

---

## 2. Objectives

1. Build a headless, deterministic `MissionManager` module under `src/systems/missions/` with zero React or Three.js dependencies.
2. Define and validate JSON mission manifests covering all 7 canonical objective types: `ReachLocation`, `EnterVehicle`, `CollectItem`, `Deliver`, `EvadePolice`, `DefeatTarget`, and `TimedRace`.
3. Author 6 concrete playable missions across Harborfront, Downtown, Sunridge Hills, and Industrial Flats that exercise every objective type (with `EvadePolice` using a clean interface stub until [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md) completes `PoliceAiSystem`).
4. Implement world-space objective beacons, directional waypoint markers, and HUD/minimap projections synchronized through throttled Zustand snapshots.
5. Support checkpoint restoration on failure, manual abandon, and full replay of succeeded missions without leaking physics sensors, entities, or event listeners.
6. Achieve 100% deterministic unit test coverage of the mission FSM and objective evaluators in Vitest.

---

## 3. Scope

### 3.1 In-Scope
- Data-driven JSON mission definitions and strict runtime validator (`missionValidator.ts`).
- `MissionManager` lifecycle FSM: `Locked`, `Available`, `Active`, `ObjectiveComplete`, `Succeeded`, `Failed`, `Abandoned`.
- All 7 objective evaluators: `ReachLocation`, `EnterVehicle`, `CollectItem`, `Deliver`, `EvadePolice` (event-wired hook), `DefeatTarget` (NPC/vehicle target hook), `TimedRace` (ordered gate sequence + countdown).
- Mission start trigger zones (proximity cylinders rendered as low-poly glowing ground rings).
- Checkpoint state snapshotting (active objective index, player respawn transform, optional mission vehicle transform, elapsed timer) in memory.
- Mission-scoped entity spawning/cleanup (mission vehicles, collectible pickups, race gates).
- HUD bindings: active objective banner, countdown timer, distance-to-marker readout, mission start/complete/failed overlay, minimap objective blips.
- 6 authored Solara Bay missions in `public/assets/missions/`.
- Typed `EventBus` events for mission lifecycle and reward payout hooks.

### 3.2 Out-of-Scope
- Full 5-star police pursuit logic (handled in [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)).
- Persistent XP leveling curves, skill unlocks, weapon shops, or garage ownership rules (handled in [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)).
- Writing mission progress to IndexedDB (handled in [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)).
- Cutscene camera splines, voice acting, or lip-synced NPC dialogue.
- Co-op/multiplayer mission sync over the network (future-only; contract prep in [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md)).

---

## 4. Features

- **Mission Trigger Rings:** Diegetic ground beacons placed in all 4 districts; approaching within trigger radius shows the interaction prompt (`[E] Start: <Mission Title>`).
- **Sequential & Branching Objective Chains:** Ordered array of objectives with optional `requiresPrevious: true` gating and per-objective timer overrides.
- **Checkpoint & Retry Flow:** Dying, failing a timer, or destroying a required delivery vehicle triggers the `Failed` overlay with **Retry Checkpoint** and **Abandon Mission**.
- **6 Authored Starter Missions:**
  1. *Dockside Run* (Harborfront) — `ReachLocation` → `EnterVehicle` → `Deliver`.
  2. *Downtown Express* (Downtown) — `EnterVehicle` → `TimedRace` (6 checkpoints).
  3. *Hilltop Pickup* (Sunridge Hills) — `ReachLocation` → `CollectItem` (3 crates) → `Deliver`.
  4. *Scrapyard Takedown* (Industrial Flats) — `ReachLocation` → `DefeatTarget` → `ReachLocation`.
  5. *Midnight Drop* (Harborfront → Industrial Flats) — `EnterVehicle` → `Deliver` → `EvadePolice` (hook ready; auto-completes gracefully when wanted level is 0).
  6. *Coastal Circuit* (All 4 districts) — `EnterVehicle` → `TimedRace` (12 checkpoints).
- **Mission Summary Screen:** Displays completion time, bronze/silver/gold medal tier, cash/XP reward preview, and unlocked follow-up missions.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-M01** | `MissionManager` shall load and validate all JSON mission files from `/assets/missions/index.json` during engine boot without throwing unhandled exceptions on malformed entries. | Unit + E2E |
| **FR-M02** | Only one mission may be in the `Active` or `ObjectiveComplete` state at a time. Starting another mission while one is active must be rejected with a warning toast. | Unit |
| **FR-M03** | Mission FSM transitions must strictly follow the allowed transition graph (`Locked -> Available -> Active -> ObjectiveComplete -> Succeeded`, `Active -> Failed`, `Active -> Abandoned`, `Failed -> Active` on retry, `Failed/Abandoned -> Available` on exit). | Unit |
| **FR-M04** | Every objective evaluation must execute inside the headless simulation tick (60 Hz) or in response to typed `EventBus` events, never inside React component effects. | Code review + Unit |
| **FR-M05** | `ReachLocation` and `Deliver` objectives shall check Euclidean XZ distance plus vertical tolerance (`|dy| <= 4.0 m`) against the configured radius. | Unit |
| **FR-M06** | `TimedRace` objectives shall enforce sequential checkpoint index progression and fail the mission if remaining time reaches `0.0 s`. | Unit + E2E |
| **FR-M07** | On mission `Failed` or `Abandoned`, all mission-spawned vehicles, pickups, and trigger sensors must be despawned/released within the same simulation frame. | Unit |
| **FR-M08** | Mission markers must expose world position `(x, y, z)`, label, marker type, and distance for both 3D world beacons and the 2D minimap. | E2E |
| **FR-M09** | `MissionManager` must emit `mission:rewardGranted` with `{ missionId, cash, xp, unlocks }` upon reaching `Succeeded`. | Unit |
| **FR-M10** | `MissionManager` must expose `exportState()` and `importState()` serializable snapshots for Phase 10 IndexedDB persistence. | Unit |

---

## 6. Technical Requirements

- **Pure TypeScript Core:** `MissionManager`, evaluators, and validators must run in Node/Vitest without DOM, `window`, or WebGL globals.
- **Tick Integration:** Registered as a system in `GameEngine` fixed-step pipeline (`update(dt)` with `dt = 1/60 s`, clamped accumulator max `0.05 s`).
- **Event Bus Communication:** Subscribes to `player:moved`, `player:died`, `vehicle:entered`, `vehicle:exited`, `vehicle:destroyed`, `npc:defeated`, `police:wantedChanged`, and `interaction:triggered`.
- **Zustand Boundary:** Writes throttled mission HUD snapshots (`<= 10 Hz` or on discrete state change) to `useMissionStore` to avoid 60 FPS React re-renders.
- **3D Rendering:** Objective beacons, race gates, and pickup meshes render via instanced/reusable Three.js geometries in `MissionWorldLayer.tsx` (R3F), separate from headless logic.
- **Sensor Management:** Pickup and checkpoint triggers use either lightweight distance checks (preferred for low-poly open world) or Rapier sensor colliders registered in the `Trigger` collision group.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    JSON["Mission JSON Assets (public/assets/missions/)"] --> Loader["MissionLoader + Validator"]
    Loader --> MM["MissionManager (FSM & Registry)"]
    EB["Typed EventBus"] <--> MM
    GE["GameEngine (60 Hz Fixed Tick)"] --> MM
    MM --> Eval["ObjectiveEvaluators (7 types)"]
    MM --> Spawner["MissionEntitySpawner"]
    Spawner --> VE["VehicleController / NpcAiSystem"]
    MM --> Store["useMissionStore (Zustand Snapshot)"]
    Store --> HUD["HudModule (Objective Banner & Minimap)"]
    Store --> World["MissionWorldLayer (3D Beacons & Gates)"]
    MM --> SaveHook["Serializable MissionSaveSlice (Phase 10)"]
```

### Key Design Decisions
- **Evaluator Strategy Pattern:** Each objective type maps to a pure `IObjectiveEvaluator` implementation registered in a lookup table, keeping `MissionManager` open for extension without giant switch blocks.
- **Event + Poll Hybrid:** Instant discrete events (`vehicle:entered`, `npc:defeated`, `police:wantedChanged`) resolve immediately; spatial/timer objectives (`ReachLocation`, `Deliver`, `TimedRace`, `CollectItem`) poll cheaply against player/vehicle coordinates during `update(dt)`.
- **Zero Side-Effects on Invalid JSON:** If one mission JSON fails schema validation, it is logged and quarantined; remaining valid missions load normally.

---

## 8. Module Dependencies

| Module | Relationship | Usage |
|---|---|---|
| `GameEngine` | Calls `MissionManager.update(dt)` | Fixed 60 Hz tick orchestration |
| `EventBus` | Bidirectional | Subscribes to gameplay events; emits lifecycle & reward events |
| `PlayerController` | Read-only state / respawn hook | Player world position, teleport on checkpoint retry |
| `VehicleController` | Spawn/despawn & read state | Mission vehicle spawning, enter/exit verification, destruction detection |
| `NpcAiSystem` | Spawn/despawn & target event | Target NPCs for `DefeatTarget` |
| `SceneManager` | Read-only chunk bounds | Ensures mission coordinates fall within Solara Bay `1.6 km × 1.6 km` grid |
| `HudModule` | Downstream consumer | Objective text, timer, markers, start/summary/fail overlays |
| `PoliceAiSystem` | Optional event producer (Phase 8) | `police:wantedChanged` for `EvadePolice` objectives |
| `ProgressionManager` | Downstream consumer (Phase 9) | Consumes `mission:rewardGranted` |
| `StorageService` | Downstream consumer (Phase 10) | Persists `MissionSaveSlice` in IndexedDB |

---

## 9. Expected Folder Structure

```text
src/
├── systems/
│   └── missions/
│       ├── MissionManager.ts
│       ├── missionLoader.ts
│       ├── missionValidator.ts
│       ├── missionStateMachine.ts
│       ├── MissionEntitySpawner.ts
│       ├── evaluators/
│       │   ├── IObjectiveEvaluator.ts
│       │   ├── ReachLocationEvaluator.ts
│       │   ├── EnterVehicleEvaluator.ts
│       │   ├── CollectItemEvaluator.ts
│       │   ├── DeliverEvaluator.ts
│       │   ├── EvadePoliceEvaluator.ts
│       │   ├── DefeatTargetEvaluator.ts
│       │   └── TimedRaceEvaluator.ts
│       └── index.ts
├── stores/
│   └── missionStore.ts
├── components/
│   ├── world/
│   │   └── MissionWorldLayer.tsx
│   └── hud/
│       ├── MissionBanner.tsx
│       ├── MissionOverlay.tsx
│       └── MissionTimer.tsx
└── types/
    └── mission.ts
public/
└── assets/
    └── missions/
        ├── index.json
        ├── m01_dockside_run.json
        ├── m02_downtown_express.json
        ├── m03_hilltop_pickup.json
        ├── m04_scrapyard_takedown.json
        ├── m05_midnight_drop.json
        └── m06_coastal_circuit.json
tests/
├── unit/
│   └── missions/
│       ├── missionStateMachine.test.ts
│       ├── missionValidator.test.ts
│       ├── evaluators.test.ts
│       └── MissionManager.test.ts
└── e2e/
    └── missions.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/types/mission.ts` — Shared mission, objective, checkpoint, marker, and save slice TypeScript types.
- `src/systems/missions/MissionManager.ts` — Central orchestrator and lifecycle controller.
- `src/systems/missions/missionStateMachine.ts` — Pure FSM transition validator and helper functions.
- `src/systems/missions/missionLoader.ts` — Fetches `/assets/missions/index.json` and individual definitions.
- `src/systems/missions/missionValidator.ts` — Strict runtime validator verifying coordinates, IDs, objective payloads, and duplicate checks.
- `src/systems/missions/MissionEntitySpawner.ts` — Tracks and disposes mission-scoped vehicles, pickups, and NPC targets.
- `src/systems/missions/evaluators/*.ts` — Interface + 7 objective evaluators.
- `src/stores/missionStore.ts` — Zustand slice for UI snapshots (active mission, markers, timer, overlay state).
- `src/components/world/MissionWorldLayer.tsx` — R3F layer rendering trigger rings, beacons, pickups, and race gates.
- `src/components/hud/MissionBanner.tsx`, `MissionTimer.tsx`, `MissionOverlay.tsx` — React HUD overlays.
- `public/assets/missions/*.json` — Manifest index + 6 authored Solara Bay missions.
- `tests/unit/missions/*.test.ts` and `tests/e2e/missions.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Register `MissionManager` in initialization and fixed-step `update(dt)`.
- `src/types/events.ts` — Add/verify mission event payload definitions (`mission:available`, `mission:started`, `mission:objectiveUpdated`, `mission:objectiveCompleted`, `mission:succeeded`, `mission:failed`, `mission:abandoned`, `mission:rewardGranted`).
- `src/components/hud/Minimap.tsx` — Render mission trigger blips and active objective waypoint arrow.
- `src/components/hud/HudRoot.tsx` — Mount `MissionBanner`, `MissionTimer`, and `MissionOverlay`.
- `src/components/world/WorldRoot.tsx` — Mount `MissionWorldLayer`.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type MissionState =
  | 'Locked'
  | 'Available'
  | 'Active'
  | 'ObjectiveComplete'
  | 'Succeeded'
  | 'Failed'
  | 'Abandoned';

export type ObjectiveType =
  | 'ReachLocation'
  | 'EnterVehicle'
  | 'CollectItem'
  | 'Deliver'
  | 'EvadePolice'
  | 'DefeatTarget'
  | 'TimedRace';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MissionObjectiveDef {
  id: string;
  type: ObjectiveType;
  label: string;
  description?: string;
  targetPos?: Vec3;
  radiusMeters?: number;
  vehicleTag?: string;
  targetEntityIds?: string[];
  collectItemId?: string;
  requiredCount?: number;
  waypoints?: Vec3[];
  timeLimitSeconds?: number;
  checkpointOnStart?: boolean;
}

export interface MissionRewardDef {
  cash: number;
  xp: number;
  unlockMissionIds: string[];
  unlockItemIds?: string[];
}

export interface MissionDefinition {
  id: string;
  title: string;
  district: 'Harborfront' | 'Downtown' | 'Sunridge Hills' | 'Industrial Flats';
  summary: string;
  startTrigger: { position: Vec3; radiusMeters: number };
  prerequisiteMissionIds: string[];
  objectives: MissionObjectiveDef[];
  reward: MissionRewardDef;
  parTimeSeconds: number;
}

export interface MissionCheckpoint {
  missionId: string;
  objectiveIndex: number;
  playerTransform: { position: Vec3; yaw: number };
  vehicleTransform?: { vehicleTag: string; position: Vec3; yaw: number };
  elapsedSeconds: number;
}

export interface MissionSaveSlice {
  version: number;
  completedIds: string[];
  bestTimesSeconds: Record<string, number>;
  activeMissionId: string | null;
  activeObjectiveIndex: number;
}
```

Full cross-module event contracts are canonically defined in [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`MissionManager`:** Owns mission registry, active mission runtime state, checkpoint memory, prerequisite unlocking, and event emission.
- **`missionStateMachine`:** Pure transition guard preventing illegal state mutations (e.g., `Locked -> Succeeded`).
- **`missionValidator`:** Validates JSON definitions at load time, checking city bounds (`x, z ∈ [0, 1600]`), positive radii/timers, and unique IDs.
- **`IObjectiveEvaluator` implementations:** Compute objective progress (`0..1`), completion boolean, failure reason, and marker locations without mutating external systems.
- **`MissionEntitySpawner`:** Creates and deterministically destroys mission-scoped entities; guarantees zero orphaned vehicles/NPCs on retry or abandon.
- **`MissionWorldLayer`:** Subscribes to `useMissionStore` markers and renders low-poly visual cues (no gameplay math).
- **`MissionOverlay` / `MissionBanner`:** Displays user-facing prompts, countdowns, fail reasons, retry/abandon buttons, and completion summary.

---

## 14. Implementation Sequence

1. Add TypeScript contracts in `src/types/mission.ts` and register mission event types in `src/types/events.ts`.
2. Implement `missionStateMachine.ts` and `missionValidator.ts` with immediate Vitest unit tests.
3. Implement `IObjectiveEvaluator` and all 7 evaluators with deterministic unit tests.
4. Implement `MissionEntitySpawner.ts` against `VehicleController` and `NpcAiSystem` interfaces (with mocked adapters for tests).
5. Implement `MissionManager.ts` and `missionLoader.ts`; wire into `GameEngine.ts`.
6. Create `src/stores/missionStore.ts` with throttled snapshot pushes (`<= 10 Hz` or on state change).
7. Author `public/assets/missions/index.json` and the 6 Solara Bay mission JSON files with verified chunk coordinates.
8. Build `MissionWorldLayer.tsx` (trigger rings, pulsing beacons, race gates, pickups).
9. Build `MissionBanner.tsx`, `MissionTimer.tsx`, `MissionOverlay.tsx`, and add minimap blips in `Minimap.tsx`.
10. Write and execute Vitest suite, `tsc --noEmit`, ESLint, and Playwright E2E mission flow tests.

---

## 15. Third-Party Packages Required

No new runtime packages are strictly required beyond the baseline stack defined in [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md):
- `three` — 3D beacon/gate geometries and math utilities.
- `@react-three/fiber` — `MissionWorldLayer` rendering.
- `@react-three/drei` — Optional lightweight floating indicator helpers (`Billboard` or sprite icons).
- `zustand` — `useMissionStore` snapshot store.
- `tailwindcss` — HUD banner, timer, and overlay styling.
- `vitest` (dev) — Unit and integration testing.
- `@playwright/test` (dev) — End-to-end localhost browser tests.

*(Note: Runtime JSON validation can use zero-dependency strict TypeScript type guards to keep bundle weight minimal.)*

---

## 16. Testing Strategy

- **Vitest Unit Tests (`tests/unit/missions/`):**
  - Every valid and invalid FSM transition in `missionStateMachine.test.ts`.
  - Schema rejection cases in `missionValidator.test.ts` (missing fields, out-of-bounds coordinates, negative timers, duplicate IDs).
  - All 7 evaluators tested with synthetic tick inputs, edge radii, zero-timer failure, and multi-item collection.
  - Full `MissionManager` lifecycle test: boot → unlock → start → objective chain → fail → checkpoint retry → succeed → cleanup → replay.
- **Playwright E2E (`tests/e2e/missions.spec.ts`):**
  - Load Solara Bay on `localhost`, verify mission trigger ring appears, press `E` to start *Dockside Run*, assert objective banner updates, trigger abandon flow, verify active HUD clears.
- **Type Check & Lint:** `npx tsc --noEmit` and `npm run lint` pass with zero errors.
- **Manual Checks:** Visually confirm beacons do not Z-fight with road meshes, race gates are legible at `1280×720` and `1920×1080`, and mission vehicles spawn cleanly without clipping buildings.

---

## 17. Performance Requirements

| Metric | Budget |
|---|---|
| `MissionManager.update(dt)` CPU time | `< 0.2 ms` per fixed tick |
| Zustand HUD snapshot update rate | `<= 10 Hz` during active timers, immediate on discrete transitions |
| Mission trigger & beacon draw calls | `<= 6` draw calls total (use `InstancedMesh` for race gates/pickups) |
| Mission JSON payload size (all 6 missions) | `< 30 KB` uncompressed total |
| Memory leaked after 20 mission start/abandon cycles | `0` orphaned entities/listeners; `< 1 MB` heap delta |

---

## 18. Potential Problems

- **Coordinate Drift with City Geometry:** Authored JSON coordinates may clip buildings or spawn slightly under terrain if city chunks are tweaked. *Mitigation:* Validate coordinates against a city placement helper and test all 6 mission starts manually.
- **Unreachable Checkpoints on Water/Slope:** `TimedRace` gates placed too high or inside props break flow. *Mitigation:* Keep vertical tolerance at `4.0 m` and keep gate radii generous (`6–8 m` for vehicles).
- **Orphaned Entities on Retry:** Rapidly retrying or abandoning could duplicate mission vehicles. *Mitigation:* `MissionEntitySpawner.clearAll()` executes deterministically before every retry spawn.
- **Event Ordering Races:** Entering a vehicle in the same frame it is destroyed. *Mitigation:* Prioritize `vehicle:destroyed` / `player:died` failure checks before objective completion checks inside `MissionManager.update(dt)`.

---

## 19. Error-Handling Strategy

- **Corrupt / Missing Mission JSON:** Log structured error (`[MissionLoader] Invalid mission <id>: <reason>`), exclude only the faulty mission, and continue booting valid missions.
- **Invalid Transition Attempt:** Ignore mutation, emit dev-mode warning, return `{ ok: false, reason }` rather than throwing and crashing the 60 Hz loop.
- **Missing Entity Spawn Slot:** Fall back to nearest clear road point within `10 m` and log warning; if still blocked, abort mission start with user-friendly toast (`"Mission area blocked. Try again."`).
- **Missing `PoliceAiSystem` Hook:** If `EvadePolice` runs before Phase 8 or while wanted level is 0, evaluator reports `completed: true` safely with zero exceptions.

---

## 20. Acceptance Criteria

- [ ] `MissionManager` compiles cleanly under strict TypeScript and runs headlessly in Vitest.
- [ ] All 6 authored Solara Bay missions load from `/assets/missions/` and pass runtime validation.
- [ ] All 7 objective types have passing unit tests covering success, in-progress, and failure paths.
- [ ] Approaching any available mission trigger ring shows the interaction prompt and starts the mission on `E`.
- [ ] Failing a mission shows the Fail Overlay with working **Retry Checkpoint** and **Abandon Mission** actions.
- [ ] Succeeding a mission emits `mission:rewardGranted` and unlocks configured prerequisite missions.
- [ ] Abandoning or retrying removes 100% of mission-spawned vehicles, pickups, and markers.
- [ ] HUD updates do not cause unnecessary 60 FPS React re-renders (`<= 10 Hz` snapshot updates).
- [ ] `MissionManager.update(dt)` remains `< 0.2 ms` per tick.
- [ ] `tsc --noEmit`, ESLint, Vitest mission tests, and Playwright smoke test all pass.

---

## 21. Completion Checklist

- [ ] All 10 files/folders in Section 9–10 created and formatted.
- [ ] Integration hooks added to `GameEngine`, `Minimap`, `HudRoot`, `WorldRoot`.
- [ ] `MissionSaveSlice` contract reviewed against [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md).
- [ ] `EvadePolice` contract verified against [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md).
- [ ] `mission:rewardGranted` contract verified against [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md).
- [ ] Zero console errors during full mission play-through across all 4 districts.

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, fixed 60 Hz loop, `EventBus`, TypeScript/Vitest/Playwright tooling.
- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** Solara Bay 8×8 chunk layout and verified road/district coordinates.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** Player transform, interaction trigger (`E`), death/respawn hooks.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** `VehicleController`, spawn/despawn API, enter/exit and destruction events.
- **[PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md):** `HudModule`, `Minimap`, notification toasts, Zustand HUD patterns.
- **[PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md):** `NpcAiSystem` for target NPC spawning and defeat events.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Before starting [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md), the following must be verified complete:
1. Working headless `MissionManager` with all 7 objective evaluators and passing Vitest suite.
2. All 6 starter mission JSON files validated and playable end-to-end (with `EvadePolice` ready to receive live `police:wantedChanged` events from Phase 8).
3. Clean `mission:rewardGranted` event emission and `MissionSaveSlice` serialization contract frozen.
4. Zero orphaned entities or listeners across repeated retry/abandon cycles.
