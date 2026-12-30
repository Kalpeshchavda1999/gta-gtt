# Phase 08 — Police AI System

**Document Type:** Implementation Blueprint  
**Phase:** 08 of 12  
**Primary Module:** `PoliceAiSystem`  
**Previous Phase:** [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md)  
**Next Phase:** [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)  
**Parent Specifications:** [11_POLICE_AI_SYSTEM.md](../11_POLICE_AI_SYSTEM.md) · [02_SYSTEM_ARCHITECTURE.md](../02_SYSTEM_ARCHITECTURE.md) · [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Phase Overview

Phase 08 implements `PoliceAiSystem`, delivering *Solara Bay*'s 5-star wanted system, offense heat accumulation, line-of-sight (LOS) and last-known-position (LKP) pursuit memory, foot/vehicle pursuit units, dynamic patrol/roadblock escalation per star level, cooldown/evasion decay, and the Busted/arrest respawn flow.

Once Phase 08 is complete, *Solara Bay* gains authentic open-world risk-and-reward tension: reckless driving, vehicle theft in front of patrols, or mission offenses trigger escalating chases across **Harborfront**, **Downtown**, **Sunridge Hills**, and **Industrial Flats**, and the `EvadePolice` objective in [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md) becomes fully live.

---

## 2. Objectives

1. Implement a headless, pooled `PoliceAiSystem` under `src/systems/police/` respecting the 60 Hz fixed timestep and strict desktop CPU budgets.
2. Build the 5-star wanted heat model with configurable offense triggers, star escalation thresholds, and LOS-gated cooldown timers.
3. Implement the 8-state pursuit FSM: `Patrol`, `Alert`, `Investigate`, `ChaseFoot`, `ChaseVehicle`, `Search`, `Cooldown`, `Clear`.
4. Add unit spawning, despawning, and roadblock rules scaled by star rating (1–5 stars) with hard entity caps.
5. Integrate arrest ("Busted") detection, input lockout, overlay presentation, and safe respawn at the nearest police station or safe point.
6. Emit `police:wantedChanged`, `police:spotted`, `police:evaded`, and `police:busted` events on `EventBus` for HUD stars, flashing minimap radar, and `MissionManager`.

---

## 3. Scope

### 3.1 In-Scope
- Heat accumulation from typed offense events (`vehicle:stolen`, `npc:hit`, `police:rammed`, `mission:offense`, `traffic:recklessCollision`).
- 5-star wanted level escalation (`0` to `5`) and hysteresis-backed cooldown decay.
- Raycast/distance LOS checks against static world colliders plus LKP memory.
- Pursuit FSM covering all 8 canonical states: `Patrol`, `Alert`, `Investigate`, `ChaseFoot`, `ChaseVehicle`, `Search`, `Cooldown`, `Clear`.
- Pooled police cruisers and foot officers scaled by star level (capped for performance).
- Roadblock props/cruiser barricades at 3–5 stars placed along major road segments outside player's immediate frustum.
- Busted condition (player stationary/cornered within arrest radius by officer for `2.0 s` while not escaping at speed).
- HUD integration: wanted star flash state, cooldown pulse, Busted overlay with respawn button.
- Live integration with `MissionManager` `EvadePolice` evaluator from Phase 07.

### 3.2 Out-of-Scope
- Police helicopters, boats, or SWAT rappelling animations.
- Persistent bounty/fine deduction from wallet (fine calculation hook emitted; wallet persistence completed in [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md) and [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)).
- Complex voice dispatch radio chatter or siren spatial DSP beyond basic event hooks.
- Network-synchronized police state (future-only; contract prep in [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md)).

---

## 4. Features

- **5-Star Escalation Matrix:**
  - **1 ★:** Local foot officer / 1 patrol cruiser, short chase radius, rapid cooldown (`18 s` unseen).
  - **2 ★:** 2 patrol cruisers actively intercepting (`25 s` unseen).
  - **3 ★:** 3 cruisers + 1 roadblock on arterial roads (`35 s` unseen).
  - **4 ★:** 4 interceptor cruisers + 2 roadblocks (`45 s` unseen).
  - **5 ★:** 5 heavy interceptors + 3 roadblocks + aggressive flank steering (`60 s` unseen).
- **Vision Cone & LKP Memory:** Officers detect the player within distance + FOV cone when Rapier raycast confirms unobstructed LOS. Breaking LOS switches HUD stars from solid/flashing-alert to searching/cooldown pulse and directs units toward the LKP.
- **Siren & Lightbar Hooks:** Exposes `sirenActive` and `lightbarPhase` flags per cruiser for emissive red/blue flashing materials and audio event hooks.
- **Fair Busted & Respawn Flow:** Being pinned or standing near an officer at low speed (`< 3.0 m/s`) fills an arrest meter (`2.0 s`). Filling it triggers Busted, clears wanted level, and respawns the player outside the nearest district precinct.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-P01** | `PoliceAiSystem` shall track numeric `heat` (`0..500`) and map it deterministically to integer `wantedLevel` (`0..5`). | Unit |
| **FR-P02** | Cooldown decay shall pause immediately while ANY police unit has unobstructed LOS to the player and resume only after LOS is lost by all units. | Unit |
| **FR-P03** | Total active police units shall never exceed the hard pool cap (`maxCruisers = 5`, `maxFootOfficers = 6`, `maxRoadblocks = 3`). | Unit + E2E |
| **FR-P04** | Police spawn points must be selected strictly from road splines `120–240 m` away from the player and outside the camera forward frustum whenever possible. | Unit |
| **FR-P05** | Roadblocks shall only spawn at `wantedLevel >= 3` and must despawn automatically when wanted level drops below `3` or player moves `> 300 m` away. | Unit |
| **FR-P06** | Pursuit units must smoothly transition through `ChaseVehicle` / `ChaseFoot` → `Search` (heading to LKP) → `Cooldown` → `Clear` upon evasion. | Unit |
| **FR-P07** | Busted arrest meter shall only fill when an officer/cruiser is within `5.0 m` (foot) or `7.0 m` (vehicle), player speed is `< 3.0 m/s`, and `wantedLevel >= 1`. | Unit |
| **FR-P08** | On `police:busted`, all active pursuits clear, wanted resets to `0`, and player respawns at the nearest precinct spawn transform. | E2E |
| **FR-P09** | `PoliceAiSystem` must emit `police:wantedChanged` immediately on star transitions so `MissionManager` (`EvadePolice`) and `HudModule` remain synchronized. | Unit + E2E |
| **FR-P10** | LOS raycasts must be throttled per unit (`<= 4 Hz` staggered across units) to stay within the physics query budget. | Performance check |

---

## 6. Technical Requirements

- **Headless Simulation:** Core heat tracker, FSM, LKP memory, and spawn planner reside in pure TypeScript under `src/systems/police/`.
- **Physics Integration:** Uses Rapier raycasts against the `StaticWorld` collision group (see [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md)) via an injected `ILineOfSightQuery` interface for easy mocking in Vitest.
- **Traffic & NPC Reuse:** Police cruisers leverage the same lane spline graph from [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md) for `Patrol`, switching to direct pursuit steering during `ChaseVehicle`.
- **LOD Simulation Ticks:** Near units (`< 120 m`) update steering every tick; far units (`120–260 m`) update at `15 Hz`; units `> 300 m` despawn back to pool.
- **Zustand Throttling:** `usePoliceStore` updates at `<= 6 Hz` for cooldown/arrest meters and immediately on star/state changes.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    EB["Typed EventBus (Offense Events)"] --> Heat["WantedHeatModel (0-5 Stars & Cooldown)"]
    Heat --> FSM["PursuitStateMachine (8 States)"]
    LOS["ILineOfSightQuery (Staggered Rapier Raycast)"] --> FSM
    FSM --> Spawner["PoliceUnitPool (Cruisers, Foot, Roadblocks)"]
    Spline["Road Spline Graph (Phase 06)"] --> Spawner
    FSM --> Arrest["ArrestEvaluator (Busted Meter)"]
    Arrest --> EB
    Heat --> EB
    FSM --> Store["usePoliceStore (Zustand Snapshot)"]
    Store --> HUD["HudModule (Wanted Stars, Minimap, Busted Overlay)"]
    Store --> Render["PoliceWorldLayer (Cruisers, Lightbars, Officers)"]
```

### Pursuit FSM States
`Patrol` → `Alert` → `Investigate` → (`ChaseFoot` | `ChaseVehicle`) → `Search` → `Cooldown` → `Clear` → `Patrol`.

---

## 8. Module Dependencies

| Module | Relationship | Usage |
|---|---|---|
| `GameEngine` | Calls `PoliceAiSystem.update(dt)` | Fixed 60 Hz tick |
| `EventBus` | Bidirectional | Consumes offense events; emits `police:wantedChanged`, `police:spotted`, `police:evaded`, `police:busted` |
| `PhysicsEngine` | Read-only query | Raycast LOS checks (`StaticWorld` mask), vehicle/officer capsule integration |
| `TrafficAiSystem` | Read-only road graph | Lane splines for patrol routing and roadblock anchor points |
| `PlayerController` | Read state / respawn | Player position, velocity, in-vehicle flag, arrest lockout, precinct respawn |
| `VehicleController` | Read state | Player vehicle speed, damage/stolen triggers |
| `MissionManager` | Downstream consumer | Activates live `EvadePolice` resolution |
| `HudModule` | Downstream consumer | Wanted stars, cooldown pulse, arrest bar, Busted overlay |
| `ProgressionManager` | Downstream consumer (Phase 9) | Applies fine penalty on `police:busted` |

---

## 9. Expected Folder Structure

```text
src/
├── systems/
│   └── police/
│       ├── PoliceAiSystem.ts
│       ├── WantedHeatModel.ts
│       ├── PursuitStateMachine.ts
│       ├── PoliceUnitPool.ts
│       ├── RoadblockPlanner.ts
│       ├── ArrestEvaluator.ts
│       ├── policeConfig.ts
│       └── index.ts
├── stores/
│   └── policeStore.ts
├── components/
│   ├── world/
│   │   └── PoliceWorldLayer.tsx
│   └── hud/
│       ├── WantedStars.tsx
│       └── BustedOverlay.tsx
└── types/
    └── police.ts
tests/
├── unit/
│   └── police/
│       ├── WantedHeatModel.test.ts
│       ├── PursuitStateMachine.test.ts
│       ├── ArrestEvaluator.test.ts
│       └── PoliceAiSystem.test.ts
└── e2e/
    └── police.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/types/police.ts` — Wanted levels, pursuit states, unit descriptors, offense event types, precinct definitions.
- `src/systems/police/policeConfig.ts` — Star threshold table, cooldown durations, pool caps, district precinct respawn points.
- `src/systems/police/WantedHeatModel.ts` — Pure heat accumulation, star hysteresis, and cooldown timer.
- `src/systems/police/PursuitStateMachine.ts` — 8-state FSM with LKP tracking and LOS gating.
- `src/systems/police/PoliceUnitPool.ts` — Zero-allocation object pool for cruisers and foot officers.
- `src/systems/police/RoadblockPlanner.ts` — Selects safe arterial road segments for 3–5 star barricades.
- `src/systems/police/ArrestEvaluator.ts` — Fair arrest timer with speed/distance escape cancellation.
- `src/systems/police/PoliceAiSystem.ts` — Main system orchestrator integrating with `GameEngine`.
- `src/stores/policeStore.ts` — Throttled Zustand state for HUD and R3F layer.
- `src/components/world/PoliceWorldLayer.tsx` — Instanced/pooled low-poly cruisers, flashing lightbars, officers, roadblocks.
- `src/components/hud/WantedStars.tsx`, `src/components/hud/BustedOverlay.tsx`.
- `tests/unit/police/*.test.ts` and `tests/e2e/police.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Register `PoliceAiSystem` in init and fixed-step loop.
- `src/types/events.ts` — Add offense events (`police:offenseReported`) and police state events (`police:wantedChanged`, `police:spotted`, `police:evaded`, `police:busted`).
- `src/components/hud/Minimap.tsx` — Render blue/red flashing police radar blips and search cone indicators.
- `src/components/hud/HudRoot.tsx` — Mount `WantedStars` and `BustedOverlay`.
- `src/components/world/WorldRoot.tsx` — Mount `PoliceWorldLayer`.
- `src/systems/vehicles/VehicleController.ts` — Emit offense event on high-speed collision with NPC/police vehicles.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type WantedLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type PursuitState =
  | 'Patrol'
  | 'Alert'
  | 'Investigate'
  | 'ChaseFoot'
  | 'ChaseVehicle'
  | 'Search'
  | 'Cooldown'
  | 'Clear';

export type PoliceOffenseType =
  | 'vehicle_theft'
  | 'reckless_collision'
  | 'npc_hit'
  | 'police_rammed'
  | 'mission_offense';

export interface PoliceStarConfig {
  level: WantedLevel;
  heatThreshold: number;
  maxCruisers: number;
  maxFootOfficers: number;
  maxRoadblocks: number;
  cooldownSeconds: number;
  fineAmount: number;
}

export interface PoliceUnitState {
  id: string;
  kind: 'cruiser' | 'foot';
  active: boolean;
  position: { x: number; y: number; z: number };
  yaw: number;
  speed: number;
  hasLineOfSight: boolean;
  sirenActive: boolean;
}

export interface ILineOfSightQuery {
  hasClearLine(
    from: { x: number; y: number; z: number },
    to: { x: number; y: number; z: number }
  ): boolean;
}
```

Canonical event and cross-module contracts align with [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`WantedHeatModel`:** Translates offense events into heat, enforces star ceiling (`5`), tracks unseen elapsed time, and drops stars cleanly.
- **`PursuitStateMachine`:** Coordinates global alert status and transitions between all 8 states while updating LKP.
- **`PoliceUnitPool`:** Reuses pre-allocated cruiser and officer slots to eliminate GC churn during high-intensity chases.
- **`RoadblockPlanner`:** Places and removes barricades deterministically at 3–5 stars without overlapping active player position.
- **`ArrestEvaluator`:** Accumulates arrest progress when player is cornered; resets smoothly if player accelerates away.
- **`PoliceWorldLayer`:** Renders cruiser bodies, rotating/flashing lightbar emissives, officer capsules, and roadblock cones from store snapshots.

---

## 14. Implementation Sequence

1. Define `src/types/police.ts` and `src/systems/police/policeConfig.ts` (5-star table + 4 district precinct spawns).
2. Implement `WantedHeatModel.ts`, `PursuitStateMachine.ts`, and `ArrestEvaluator.ts` as pure classes with Vitest tests.
3. Implement `PoliceUnitPool.ts` and `RoadblockPlanner.ts` leveraging the Phase 06 road graph.
4. Implement `PoliceAiSystem.ts` with staggered `ILineOfSightQuery` raycast scheduler.
5. Wire `PoliceAiSystem` into `GameEngine.ts` and offense triggers into `VehicleController.ts` / `NpcAiSystem.ts`.
6. Build `src/stores/policeStore.ts` with throttled HUD snapshot pushes.
7. Build `PoliceWorldLayer.tsx`, `WantedStars.tsx`, `BustedOverlay.tsx`, and radar blips in `Minimap.tsx`.
8. Verify live `EvadePolice` resolution with Phase 07 *Midnight Drop* mission.
9. Run full Vitest suite, `tsc --noEmit`, ESLint, and Playwright E2E tests.

---

## 15. Third-Party Packages Required

No new runtime dependencies beyond the baseline stack in [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md):
- `@dimforge/rapier3d-compat` — Raycast LOS queries against `StaticWorld` colliders.
- `three`, `@react-three/fiber` — `PoliceWorldLayer` visuals and lightbar materials.
- `zustand` — `usePoliceStore`.
- `tailwindcss` — `WantedStars` and `BustedOverlay`.
- `vitest` & `@playwright/test` (dev).

---

## 16. Testing Strategy

- **Vitest Unit Tests (`tests/unit/police/`):**
  - Heat accumulation across all offense types, ceiling clamping at 5 stars, cooldown pause/resume on LOS toggle.
  - All 8 FSM state transitions including LKP update on LOS loss.
  - Pool cap enforcement (`<= 5` cruisers, `<= 6` officers, `<= 3` roadblocks) under 5-star stress.
  - Arrest meter buildup when pinned vs reset when player accelerates above `3.0 m/s`.
- **Playwright E2E (`tests/e2e/police.spec.ts`):**
  - Trigger a debug offense event via test hook (or collision), verify Wanted Stars UI becomes visible with active star count, verify cooldown/evasion clears stars, verify Busted overlay and respawn button work cleanly.
- **Type Check & Lint:** `npx tsc --noEmit` and `npm run lint` with zero warnings/errors.
- **Manual Checks:** Test escape around Downtown buildings to verify LOS occlusion stops cooldown reset, confirm lightbar visuals clearly distinguish police cruisers, confirm roadblocks do not trap the player inside geometry.

---

## 17. Performance Requirements

| Metric | Budget |
|---|---|
| `PoliceAiSystem.update(dt)` CPU time at 5 stars | `< 0.8 ms` per fixed tick |
| Staggered LOS raycasts per frame | `<= 2` raycasts per physics step |
| Active police draw calls (5 cruisers + 6 officers + 3 roadblocks) | `<= 10` draw calls (instanced meshes) |
| Pool memory allocations during active chase | `0` runtime allocations after boot |
| `usePoliceStore` notification frequency | `<= 6 Hz` (immediate on star/state change) |

---

## 18. Potential Problems

- **Units Stuck Behind Low-Poly Buildings:** Direct vector pursuit hits walls. *Mitigation:* Add 2-whisker forward obstacle avoidance plus road-spline fallback when velocity stalls (`< 1.0 m/s` for `2.5 s`).
- **Unfair Spawn Right Behind Player:** Ruins evasion feel. *Mitigation:* Enforce minimum spawn distance `120 m` and camera dot-product check (`dot < 0.2`) before choosing a spawn node.
- **Infinite Chase Loop:** Player never loses sightlines in open flat zones. *Mitigation:* Tune LOS sight range (`95 m` max) and ensure Downtown alleys, Harborfront warehouses, and Sunridge Hills curves provide reliable sightline breaks.
- **Arrest Triggering Inside Moving Car:** *Mitigation:* Strict speed gate (`speed < 3.0 m/s`) cancels arrest immediately if player hits the throttle.

---

## 19. Error-Handling Strategy

- **Empty Roadblock Candidate List:** If no valid road segment lies at `150–260 m`, skip roadblock placement cleanly and retry after `5 s`.
- **Missing Precinct Spawn in District:** Fall back to the central Downtown precinct default coordinate and log warning.
- **Physics Query Failure / Disposed World:** Catch null Rapier world reference in `ILineOfSightQuery`, return `false` (no LOS) safely so cooldown never permanently locks.

---

## 20. Acceptance Criteria

- [ ] Offense events escalate wanted level accurately from `0` to `5` stars.
- [ ] All 8 pursuit FSM states are implemented and covered by Vitest unit tests.
- [ ] Breaking LOS switches stars to searching/cooldown mode and clears wanted level once cooldown expires.
- [ ] Regaining LOS immediately resets cooldown progress.
- [ ] Pool caps (`5` cruisers, `6` foot officers, `3` roadblocks) are strictly enforced at 5 stars.
- [ ] Roadblocks appear at `wantedLevel >= 3` and cleanly despawn when below 3.
- [ ] Being cornered while stopped fills arrest meter, displays Busted overlay, resets wanted to `0`, and respawns at nearest precinct.
- [ ] Phase 07 *Midnight Drop* `EvadePolice` objective reacts live to `police:wantedChanged`.
- [ ] `PoliceAiSystem.update(dt)` stays `< 0.8 ms` at 5-star load.
- [ ] `tsc --noEmit`, ESLint, Vitest police suite, and Playwright smoke test all pass.

---

## 21. Completion Checklist

- [ ] All files in Sections 9–10 created and properly typed.
- [ ] `GameEngine`, `EventBus`, `Minimap`, `HudRoot`, `WorldRoot`, `VehicleController` updated.
- [ ] Siren/lightbar flags exposed for future audio pass in Phase 12.
- [ ] Fine emission payload (`{ fineAmount }`) verified for Phase 09 `ProgressionManager`.
- [ ] Zero console errors or stuck police units during 5-star playtest across all 4 districts.

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `EventBus`, fixed 60 Hz tick.
- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** Solara Bay districts and static collider world.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** Player position, speed, arrest lockout, and respawn API.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** `VehicleController`, collision/theft events.
- **[PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md):** `HudModule`, `Minimap` radar, overlay conventions.
- **[PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md):** Road spline graph for patrol/spawn/roadblock placement.
- **[PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md):** `EvadePolice` consumer of `police:wantedChanged`.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Before starting [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md), the following must be verified complete:
1. Fully operational 5-star `PoliceAiSystem` with passing Vitest and Playwright tests.
2. Live `EvadePolice` mission completion verified in-browser.
3. Clean Busted/respawn flow with zero orphaned cruisers/officers/roadblocks.
4. Stable event contract for `police:busted` fine payloads consumed by Phase 09.
