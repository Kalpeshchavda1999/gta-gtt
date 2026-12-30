# Phase 06 — NPC & Traffic AI

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 6 of 12 · **Priority:** High (P1) · **Complexity:** High · **Estimated Effort:** 7–11 dev days (mid: 9)  
**Milestone Gate:** M2 — Open-World Core  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 06 brings *Solara Bay* to life with autonomous **pedestrians** (`NpcAiSystem`) and **civilian vehicle traffic** (`TrafficAiSystem`). Pedestrians navigate sidewalk waypoint graphs with crosswalk waiting, fleeing/reacting to near-misses, and knock-down states; traffic vehicles follow directed lane splines with 4-way intersection signal cycles, right-of-way checks, forward obstacle avoidance, and deadlock timeouts.

Both systems use **object pooling**, **player-chunk spawn/despawn rings**, **hard entity budget caps**, and **distance-based LOD simulation ticks** so Downtown feels bustling while staying well under the `2.5 ms` AI frame budget and `60 FPS` target.

**Related Docs:** [09_NPC_AND_TRAFFIC_AI.md](../09_NPC_AND_TRAFFIC_AI.md) · [05_GAME_WORLD_DESIGN.md](../05_GAME_WORLD_DESIGN.md) · [17_PERFORMANCE_OPTIMIZATION.md](../17_PERFORMANCE_OPTIMIZATION.md) · Previous: [PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md) · Next: [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md)

---

## 2. Objectives

1. Define sidewalk pedestrian waypoint graphs and directed traffic lane spline graphs (with intersection signal groups) aligned to *Solara Bay*'s `8 × 8` chunk grid.
2. Implement `NpcAiSystem` with the 6-state pedestrian FSM (`walk`, `idle`, `wait_crosswalk`, `flee`, `react`, `down`), pooling, and reaction triggers to close/fast player vehicles.
3. Implement `TrafficAiSystem` with lane-following steering, traffic-light phases (`green` / `yellow` / `red`), anti-gridlock box-blocking rules, and forward ray/distance obstacle braking.
4. Enforce **hard entity caps** (e.g., max `40` active pedestrians, max `24` active traffic vehicles) and spawn/despawn rings strictly outside player camera frustum (`60–220 m`) to avoid pop-in.
5. Implement 3-tier **LOD simulation ticks** (Near `60 Hz` / `30 Hz`, Mid `10 Hz`, Far `2 Hz` / culled) to keep AI tick average `< 2.5 ms`.
6. Render pooled pedestrians and traffic using `InstancedMesh` / lightweight pooled groups with zero per-frame allocations.

---

## 3. Scope

### In-Scope
- Sidewalk waypoint graph & crosswalk connectors across all 4 districts (highest density in Downtown).
- Directed traffic lane graph with two-lane and four-lane roads plus timed 4-way intersection controllers.
- `NpcAiSystem` 6-state FSM (`walk`, `idle`, `wait_crosswalk`, `flee`, `react`, `down`).
- `TrafficAiSystem` spline follower, intersection right-of-way, deadlock breaker timeout (`8 s` stuck -> safe despawn/reroute), player vehicle yield/braking.
- Spawn/despawn object pools tied to active `3 × 3` / `5 × 5` chunks.
- LOD tick scheduler (`near`, `mid`, `far`).
- Hijackable/enterable traffic seam (stopped/slow traffic car can transfer into `VehiclePool` when player presses `E`).
- 5-minute automated soak test proving zero permanent intersection deadlocks and bounded memory/entities.

### Out-of-Scope
- Police cruisers, sirens, wanted stars, or pursuit AI ([PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)).
- Complex pedestrian ragdoll physics (use simplified tipped/down capsule animation/body state).
- Dialogue trees or voiced crowds.
- Dynamic pathfinding (A* across arbitrary off-road terrain) — waypoint/lane graphs cover all playable city streets.

---

## 4. Features

- **District-Scaled Density:** Downtown spawns highest pedestrian/traffic weights; Sunridge Hills & Industrial Flats use calmer, sparser presets; Harborfront features waterfront promenade walkers.
- **Signalized Intersections:** Lightweight `TrafficSignalController` cycles perpendicular road pairs (`green: 12 s`, `yellow: 2.5 s`, `all-red clearance: 1 s`) so cars stop smoothly at stop lines and pedestrians wait at crosswalks.
- **Obstacle Avoidance:** Traffic cars cast a lightweight forward detection box/distance query (against player, other traffic, and NPCs), smoothly braking to avoid rear-ending or flattening crosswalk pedestrians.
- **Anti-Gridlock Safeguard:** Vehicles never enter an intersection if their exit lane segment is occupied; any vehicle immobilized unexpectedly for `> 8 s` (not at a red light) triggers a gentle reroute or off-screen recycle.
- **Reactive Pedestrians:** Pedestrians near a honking horn, fast approaching car (`> 25 km/h`), or minor bump transition to `react` / `flee` away from threat or `down` on impact (automatically recovering/despawning when off-screen).
- **Zero-Allocation Instanced Rendering:** `NpcAndTrafficView` updates pre-allocated `THREE.Matrix4` / `THREE.Color` buffers on `InstancedMesh` pools inside `useFrame`.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P6-FR-01** | Active entity counts never exceed configured caps (`NPC <= 40`, `Traffic <= 24`) regardless of how long player stays in Downtown. | Soak integration test |
| **P6-FR-02** | Pedestrians follow sidewalk edges continuously, pause on red crosswalk signals (`wait_crosswalk`), and cross cleanly on green. | Vitest unit + integration |
| **P6-FR-03** | A fast approaching vehicle (`< 8 m`, `> 7 m/s`) transitions nearby pedestrians to `flee` or `react`. | Vitest unit test |
| **P6-FR-04** | Traffic vehicles stop before red signal stop lines (`<= 1.5 m` tolerance) and accelerate smoothly on green. | Integration test |
| **P6-FR-05** | Traffic vehicles brake behind slower/stopped vehicles or the player blocking the lane ahead. | Integration test |
| **P6-FR-06** | Simulated `300 s` Downtown soak run produces **0** permanent intersection deadlocks (deadlock breaker clears any stall `> 8 s`). | Headless soak test |
| **P6-FR-07** | Entities leaving the active despawn radius (`> 240 m`) are recycled back to their pool immediately (zero orphaned objects). | Integration test |
| **P6-FR-08** | LOD tick scheduler ticks `near` (`< 60 m`) every 1–2 frames, `mid` (`60–140 m`) at `10 Hz`, and `far` (`> 140 m`) at `2 Hz`. | Vitest unit test |

---

## 6. Technical Requirements

- **Entity Caps (Default High Preset):** `MAX_ACTIVE_NPCS = 40`, `MAX_ACTIVE_TRAFFIC = 24`. Lower graphics presets scale these down automatically (`Low`: 16/10, `Medium`: 28/16).
- **Physics Representation:**
  - *Near NPCs:* Lightweight kinematic/capsule collider (`COLLISION_LAYER.NPC`, `0x0008`) only inside `near` ring (`< 45 m`). Far NPCs run pure math on waypoints without Rapier overhead.
  - *Traffic Cars:* Kinematic spline-driven chassis collider (`COLLISION_LAYER.VEHICLE`) while AI-controlled; promotes to full dynamic `VehiclePool` raycast rig only when player hijacks or applies heavy crash impulse.
- **No Per-Frame GC Churn:** Pre-allocate `Vec3`, `Matrix4`, and agent arrays inside pools; no `.map()`/`.filter()` chains in `fixedUpdate()`.
- **Deterministic Seeded Spawner:** Use a seedable PRNG so Vitest soak tests reproduce edge cases reliably.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    PlayerPos["Player / Vehicle Focus Pos"] --> Spawner["Ring Spawner & Pools (60-220 m)"]
    Graphs["Waypoints & Traffic Lane Splines"] --> NpcSys["NpcAiSystem (6-State FSM)"]
    Graphs --> TrafficSys["TrafficAiSystem (Lane Follower)"]
    Signals["TrafficSignalController (4-Way Cycles)"] --> TrafficSys
    Signals --> NpcSys
    Spawner --> NpcSys
    Spawner --> TrafficSys
    Lod["LOD Tick Scheduler (Near / Mid / Far)"] --> NpcSys
    Lod --> TrafficSys
    NpcSys --> Physics["PhysicsEngine (Near Kinematic Proxies)"]
    TrafficSys --> Physics
    NpcSys --> View["NpcAndTrafficView (InstancedMesh)"]
    TrafficSys --> View
```

---

## 8. Module Dependencies

| Module | Role in Phase 06 | Dependencies |
| :--- | :--- | :--- |
| `NpcAiSystem` | **Full Pedestrian AI** | `SceneManager`, `PhysicsEngine`, `EventBus`, `TrafficSignalController` |
| `TrafficAiSystem` | **Full Traffic AI** | `SceneManager`, `PhysicsEngine`, `VehiclePool`, `TrafficSignalController` |
| `TrafficSignalController` | Pure 4-way signal state machine | `src/lib/constants.ts` |
| `GameEngine` | Ticks both AI systems after player/vehicle input | `NpcAiSystem`, `TrafficAiSystem` |

---

## 9. Expected Folder Structure

Additions over Phase 05:

```text
public/assets/manifests/
└── ai_nav_graph.json               # Sidewalk waypoints, crosswalks, traffic lanes, signals
src/
├── systems/ai/
│   ├── NpcAiSystem.ts              # Pedestrian FSM, pooling, reaction triggers
│   ├── TrafficAiSystem.ts          # Spline follower, avoidance, deadlock breaker
│   ├── TrafficSignalController.ts  # Intersection signal timers & green phases
│   └── AiLodScheduler.ts           # Distance-based tick rate throttling
└── components/canvas/
    └── NpcAndTrafficView.tsx       # Pooled InstancedMesh rendering (zero React re-renders)
tests/
├── unit/
│   ├── NpcFsm.test.ts
│   ├── TrafficSignals.test.ts
│   └── AiLodScheduler.test.ts
├── integration/
│   └── TrafficSoak.test.ts         # 300 s Downtown deadlock & cap verification
└── e2e/
    └── downtown-traffic.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `public/assets/manifests/ai_nav_graph.json` — Connected lane/waypoint nodes covering *Solara Bay* roads.
- `src/systems/ai/TrafficSignalController.ts` — Pure deterministic 4-way intersection signal phases.
- `src/systems/ai/AiLodScheduler.ts` — Distance bucket classifier (`near`, `mid`, `far`).
- `src/systems/ai/NpcAiSystem.ts` — Pedestrian object pool, 6-state FSM, crosswalk wait, flee/react/down logic.
- `src/systems/ai/TrafficAiSystem.ts` — Lane spline steering, forward obstacle spacing, right-of-way, deadlock breaker, hijack promotion hook.
- `src/components/canvas/NpcAndTrafficView.tsx` — `InstancedMesh` renderer reading pooled transform buffers in `useFrame`.
- `tests/unit/{NpcFsm,TrafficSignals,AiLodScheduler}.test.ts`, `tests/integration/TrafficSoak.test.ts`, `tests/e2e/downtown-traffic.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Register `NpcAiSystem` and `TrafficAiSystem`, tick with fixed `dt`, pass player/vehicle position & velocity for reactions.
- `src/systems/vehicle/VehiclePool.ts` — Add helper to promote an AI traffic car into a player-drivable dynamic vehicle on hijack.
- `src/components/canvas/GameCanvas.tsx` — Mount `NpcAndTrafficView`.
- `src/components/hud/DebugOverlay.tsx` — Add active NPC count, active traffic count, and AI tick ms readout.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
// src/systems/ai/types.ts
export type AiLodTier = 'near' | 'mid' | 'far';
export type SignalPhase = 'ns_green' | 'ns_yellow' | 'all_red_1' | 'ew_green' | 'ew_yellow' | 'all_red_2';

export interface NpcAgent {
  id: number;
  active: boolean;
  state: NpcState;            // 'walk' | 'idle' | 'wait_crosswalk' | 'flee' | 'react' | 'down'
  lod: AiLodTier;
  position: Vec3;
  yaw: number;
  speedMs: number;
  currentNodeId: string;
  targetNodeId: string;
  stateTimerSec: number;
  colorIndex: number;
}

export interface TrafficAgent {
  id: number;
  active: boolean;
  modelId: string;
  lod: AiLodTier;
  position: Vec3;
  yaw: number;
  speedMs: number;
  targetSpeedMs: number;
  currentLaneId: string;
  laneProgress: number;       // 0..1
  stoppedReason: 'none' | 'signal' | 'obstacle' | 'intersection';
  stuckTimerSec: number;
  colorIndex: number;
}
```

Uses canonical `NpcState` from [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`NpcAiSystem`:** Manages pedestrian pool lifecycle, waypoint traversal, crosswalk signal checks, threat reactions (`flee`/`react`/`down`), and near-range Rapier kinematic proxies.
- **`TrafficAiSystem`:** Manages civilian vehicle pool lifecycle, lane-spline following, signal stops, forward braking, anti-gridlock box checks, deadlock breaker (`8 s`), and hijack promotion.
- **`TrafficSignalController`:** Pure timer advancing 4-way intersection phases consistently for both cars and pedestrians.
- **`AiLodScheduler`:** Computes distance-based update cadences so far agents cost near-zero CPU.
- **`NpcAndTrafficView`:** Updates `InstancedMesh` matrices and per-instance palette colors inside `useFrame` with zero React state updates.

---

## 14. Implementation Sequence

1. Author/generate `public/assets/manifests/ai_nav_graph.json` matching *Solara Bay* roads from Phase 02.
2. Implement `TrafficSignalController.ts` and `AiLodScheduler.ts` + unit tests.
3. Implement `NpcAiSystem.ts` (pool, 6-state FSM, crosswalk checks, threat reactions) + `NpcFsm.test.ts`.
4. Implement `TrafficAiSystem.ts` (pool, spline steering, signal stop lines, obstacle spacing, deadlock timeout).
5. Write `tests/integration/TrafficSoak.test.ts` running `300 s` of simulated Downtown time (`18,000` ticks) asserting entity caps and `0` permanent deadlocks.
6. Build `NpcAndTrafficView.tsx` using `InstancedMesh` for pedestrians and traffic cars.
7. Integrate both systems into `GameEngine.ts`, connect player horn/speed threat events, and add `VehiclePool` hijack promotion seam.
8. Add Playwright `downtown-traffic.spec.ts` verifying non-zero active NPC & traffic counts in Downtown and clean FPS.

---

## 15. Third-Party Packages Required

No new runtime packages required beyond Phases 01–05 (`three`, `@react-three/fiber`, `@dimforge/rapier3d-compat`, `zustand`, `vitest`, `@playwright/test`).

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `NpcFsm.test.ts`: All 6 states, crosswalk pause/resume, threat flee vector pointing away from vehicle, down recovery timer.
  - `TrafficSignals.test.ts`: Full signal cycle durations, yellow/all-red clearance, safe opposite-axis mutual exclusion.
  - `AiLodScheduler.test.ts`: Exact distance bucket boundaries and tick gating.
- **Vitest Integration Soak (`TrafficSoak.test.ts`):**
  - Run `18,000` ticks (`300 s`) in Downtown with player stationary and moving across chunks.
  - Assert `activeNpcs <= 40`, `activeTraffic <= 24`, `0` permanent stalls (`stuckTimerSec` always cleared), and avg AI tick `< 2.5 ms`.
- **Playwright E2E (`downtown-traffic.spec.ts`):**
  - Navigate to Downtown, read debug HUD verifying spawned NPCs `> 0` and traffic `> 0`, assert `0` console errors.
- **Manual Checks:** Stand at a Downtown 4-way intersection for 60 seconds watching red/green compliance and crosswalk walkers; drive into traffic to confirm braking/fleeing; walk near a stopped car and verify hijack prompt seam.

---

## 17. Performance Requirements

| Metric | Budget (High Preset, Downtown) |
| :--- | :--- |
| Combined AI tick avg (`NpcAiSystem` + `TrafficAiSystem`) | `< 2.5 ms` |
| Active Pedestrian Cap | `<= 40` |
| Active Traffic Cap | `<= 24` |
| Draw calls added by `NpcAndTrafficView` | `<= 8` (instanced batches) |
| Per-frame heap allocations in AI ticks | `~0` (pooled pre-allocated buffers) |
| Sustained Downtown FPS with live AI | `60 FPS` (`<= 16.67 ms`) |

---

## 18. Potential Problems

1. **4-Way Intersection Deadlocks:** All four cars pull partway into the box and block each other forever. *Mitigation:* Check exit-lane clearance before entering the box, enforce `all_red` clearance interval, and auto-recycle any vehicle stuck `> 8 s` without a red light.
2. **Visible Pop-In / Pop-Out:** Cars spawning directly in front of the player camera break immersion. *Mitigation:* Restrict spawns to nodes `>= 60 m` away and outside the forward camera frustum cone when possible.
3. **AI Tick Spikes on Heavy Traffic:** Running full Rapier raycasts for every far car kills CPU. *Mitigation:* Use pure 2D lane-progress spacing for `mid`/`far` cars; restrict physics proxies strictly to the `near` ring.

---

## 19. Error-Handling Strategy

- **Disconnected/Dangling Lane Reference:** If a lane/node ID in `ai_nav_graph.json` fails lookup, log a deduplicated warning and safely despawn/recycle the agent back to the pool rather than throwing inside the tick loop.
- **NaN / Divergent Speed Guard:** Clamp all agent speeds to `[0, 30 m/s]` and verify finite positions before updating `InstancedMesh` matrices.
- **Missing Nav Graph:** If `ai_nav_graph.json` fails to load, gracefully keep AI systems disabled with a warning toast so single-player driving remains playable.

---

## 20. Acceptance Criteria

- [ ] Active pedestrians (`<= 40`) and traffic (`<= 24`) populate all 4 districts with density tuned per district.
- [ ] Pedestrians obey crosswalk signals and flee/react to approaching fast vehicles.
- [ ] Traffic obeys red/yellow/green signals, brakes behind obstacles, and clears `300 s` Downtown soak with `0` permanent deadlocks.
- [ ] Distance LOD tick scheduler keeps combined AI tick avg `< 2.5 ms`.
- [ ] `NpcAndTrafficView` renders via `InstancedMesh` with `<= 8` extra draw calls.
- [ ] `tsc --noEmit`, `eslint`, `vitest`, `TrafficSoak.test.ts`, `next build`, and `downtown-traffic.spec.ts` all pass.

---

## 21. Completion Checklist

- [ ] `ai_nav_graph.json` created and validated against Phase 02 road coordinates.
- [ ] `NpcAiSystem`, `TrafficAiSystem`, `TrafficSignalController`, `AiLodScheduler` implemented (zero React imports).
- [ ] `NpcAndTrafficView` integrated with pooled `InstancedMesh` buffers.
- [ ] 5-minute Downtown soak test green and logged.
- [ ] Phase 06 acceptance criteria signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** *Solara Bay* road network, sidewalks, and `8 × 8` chunk grid.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** `VehiclePool` and player vehicle velocity/position for reactions and hijacking.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Living *Solara Bay* streets with capped, pooled pedestrians and signal-obeying traffic running under `< 2.5 ms` AI budget.
2. Clean event/query hooks (`getNearbyAgents`, `onOffenseTriggered`, `promoteTrafficToPlayerVehicle`) ready for Phase 07 missions and Phase 08 police reactions.
3. Passing 5-minute Downtown deadlock soak test.

Unblocks [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md) and [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md).
