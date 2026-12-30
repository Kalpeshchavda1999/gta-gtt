# 21 — Development Roadmap

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Scope:** Dependency-aware 12-phase delivery roadmap, effort estimates, critical path, and milestone gates  
**Status:** Blueprint (Documentation Only)

---

## 1. Roadmap Overview & Effort Assumptions

This roadmap sequences the 12 canonical implementation phases for a **single focused full-stack/game-dev engineer** (or equivalent AI-assisted developer cadence) working locally with strict TypeScript, Next.js, R3F, Rapier 3D, Zustand, and Blender low-poly assets.

- **Unit of Estimate:** Engineering **development days** (approx. 6–8 focused hours/day).
- **Uncertainty Ranges:** Low-poly procedural placeholders let early phases move quickly; physics feel, AI edge cases, and Blender art polish carry the widest variance.
- **Total Sequential Estimate:** **59–92 dev days** (baseline midpoint: **~73 dev days**, or roughly **11–18 weeks** solo depending on asset depth and tuning loops).

### Milestone Gates
| Gate | Included Phases | Name | Definition of Done |
| --- | --- | --- | --- |
| **M1** | Phases 1–4 | **Playable Vertical Slice** | Walk, sprint, jump, and drive around a streamed chunked city shell on localhost at 60 FPS with working Rapier physics and zero console errors. |
| **M2** | Phases 5–8 | **Open-World Core** | Full HUD/screens, living pedestrian & traffic AI, data-driven mission loop, and 5-star police pursuit system integrated end-to-end. |
| **M3** | Phases 9–10 | **Local-Save Complete** | Complete progression/inventory/garage loop backed by versioned, validated IndexedDB saves, cookie settings, and `localStorage` UI prefs (zero cloud/DB). |
| **M4** | Phases 11–12 | **Future-Ready & Optimized** | Frozen `IGameNetwork` contracts with passing `LocalLoopbackNetwork` tests, full desktop performance pass (60 FPS @ 1080p), polish, and zero-cloud sign-off. |

### Related Documents
- [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md) — Exit gates, KPIs, and go/no-go matrix.
- [23_RISK_REGISTER.md](./23_RISK_REGISTER.md) — Detailed technical/schedule risks mapped to owner phases.
- [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md) — Required Vitest/Playwright/perf checks.
- Phase specs: [./phases/PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md) through [./phases/PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md).

---

## 2. Dependency Graph & Critical Path

The critical path is highlighted in solid bold flow: `P1 -> P2 -> P3 -> P4 -> P6 -> P8 -> P12`. Phases 5, 7, 9, 10, and 11 can overlap slightly when decoupled behind TypeScript contracts.

```mermaid
flowchart LR
    P1["P1: Foundation"] --> P2["P2: City Environment"]
    P1 --> P5["P5: Game UI & HUD"]
    P2 --> P3["P3: Player Controller"]
    P3 --> P4["P4: Vehicle System"]
    P3 --> P5
    P4 --> P5
    P2 --> P6["P6: NPC & Traffic AI"]
    P4 --> P6
    P4 --> P7["P7: Mission System"]
    P5 --> P7
    P6 --> P7
    P4 --> P8["P8: Police AI System"]
    P6 --> P8
    P5 --> P8
    P7 --> P9["P9: Progression & Inventory"]
    P5 --> P9
    P9 --> P10["P10: Local Save System"]
    P7 --> P10
    P8 --> P10
    P10 --> P11["P11: Multiplayer Prep"]
    P11 --> P12["P12: Optimization & Polish"]
    P8 --> P12
    P9 --> P12
```

### Valid DAG Summary (Strict Topological Order)
| Phase | Direct Dependencies | Unlocked By Completion |
| --- | --- | --- |
| Phase 1 | None | P2, P5 (shell) |
| Phase 2 | P1 | P3, P6 |
| Phase 3 | P2 | P4, P5 (live bindings) |
| Phase 4 | P3 | P5 (vehicle HUD), P6, P7, P8 |
| Phase 5 | P1, P3, P4 | P7, P8, P9 |
| Phase 6 | P2, P4 | P7, P8 |
| Phase 7 | P4, P5, P6 | P9, P10 |
| Phase 8 | P4, P5, P6 | P10, P12 |
| Phase 9 | P5, P7 | P10, P12 |
| Phase 10 | P7, P8, P9 | P11 |
| Phase 11 | P10 | P12 |
| Phase 12 | P8, P9, P11 | Release (M4) |

---

## 3. Master 12-Phase Roadmap Table

| Phase | Title | Priority | Complexity | Effort (Days) | Uncertainty Factors | Milestone |
| --- | --- | --- | --- | --- | --- | --- |
| [P1](./phases/PHASE_01_FOUNDATION.md) | Foundation | Critical (P0) | Medium | 4–6 (mid 5) | Rapier WASM + Next.js App Router SSR/bundling quirks | M1 |
| [P2](./phases/PHASE_02_CITY_ENVIRONMENT.md) | City Environment | Critical (P0) | High | 8–12 (mid 10) | Chunk streaming hitches, Blender low-poly asset volume, collider alignment | M1 |
| [P3](./phases/PHASE_03_PLAYER_CONTROLLER.md) | Player Controller | Critical (P0) | Medium-High | 5–8 (mid 6) | Kinematic capsule slope/step feel, camera spring-arm clipping | M1 |
| [P4](./phases/PHASE_04_VEHICLE_SYSTEM.md) | Vehicle System | Critical (P0) | High | 7–11 (mid 9) | Raycast suspension tuning, drift feel, high-speed CCD stability | M1 |
| [P5](./phases/PHASE_05_GAME_UI_HUD.md) | Game UI & HUD | High (P1) | Medium | 4–6 (mid 5) | Minimap rendering cost, avoiding 60 FPS React re-renders | M2 |
| [P6](./phases/PHASE_06_NPC_TRAFFIC.md) | NPC & Traffic AI | High (P1) | High | 7–11 (mid 9) | Intersection deadlocks, spawn/despawn pooling edge cases | M2 |
| [P7](./phases/PHASE_07_MISSION_SYSTEM.md) | Mission System | High (P1) | Medium | 5–7 (mid 6) | Objective edge cases, fail/retry state resets | M2 |
| [P8](./phases/PHASE_08_POLICE_SYSTEM.md) | Police AI System | High (P1) | High | 5–8 (mid 6) | LOS memory tuning, chase escalation fairness, roadblock spawning | M2 |
| [P9](./phases/PHASE_09_PLAYER_PROGRESSION.md) | Player Progression & Inventory | Medium (P2) | Low-Medium | 3–5 (mid 4) | Economy balance, garage/ownership UI polish | M3 |
| [P10](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md) | Local Save System | High (P1) | Medium | 4–6 (mid 5) | Schema migrations, corrupt-data recovery, autosave safety | M3 |
| [P11](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md) | Multiplayer Preparation | Medium (P2) | Medium | 2–4 (mid 3) | Contract stability across all entities/events (no live netcode) | M4 |
| [P12](./phases/PHASE_12_OPTIMIZATION.md) | Optimization & Polish | Critical (P0) | High | 5–8 (mid 6) | GPU draw-call reductions, memory leaks, audio/visual polish | M4 |

---

## 4. Detailed Phase Breakdown

### Phase 1: Foundation ([PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md))
- **Priority / Complexity / Effort:** P0 | Medium | **4–6 days**
- **Dependencies:** None
- **Deliverables:** Next.js App Router shell, strict TypeScript config, Tailwind CSS, ESLint, Vitest & Playwright setup, `GameEngine` fixed-timestep loop (`60 Hz`, max clamp `0.05 s`), `EventBus`, `RenderingEngine` (R3F/Three), `PhysicsEngine` (Rapier WASM client-only init), `InputManager`, empty flat test plane, debug overlay.
- **Technical Risks:** Rapier WASM bundling/SSR errors (`RSK-001`), HMR duplicate canvas/WASM leaks (`RSK-012`).
- **Completion Criteria:** Clean `tsc --noEmit`, `eslint`, `vitest`, `next build`, and Playwright boot smoke rendering a 60 FPS test scene on `127.0.0.1:3000`.

### Phase 2: City Environment ([PHASE_02_CITY_ENVIRONMENT.md](./phases/PHASE_02_CITY_ENVIRONMENT.md))
- **Priority / Complexity / Effort:** P0 | High | **8–12 days**
- **Dependencies:** Phase 1
- **Deliverables:** *Solara Bay* 1.6 km x 1.6 km layout on an 8x8 grid (200 m x 200 m chunks), 4 distinct districts (Harborfront, Downtown, Sunridge Hills, Industrial Flats), `SceneManager` chunk loader/unloader (active/visual/unloaded radii), road network geometry, low-poly asset manifest, placeholder/initial GLB buildings, lighting/sky/fog rig, static chunk colliders.
- **Technical Risks:** Chunk streaming frame hitches (`RSK-004`), low-poly Blender asset bottleneck (`RSK-008`), collider/visual mismatch.
- **Completion Criteria:** Player camera can traverse all 4 districts with dynamic chunk load/unload, zero dangling GPU/physics resources across 20 cycles, and `<= 250` draw calls in typical Downtown view.

### Phase 3: Player Controller ([PHASE_03_PLAYER_CONTROLLER.md](./phases/PHASE_03_PLAYER_CONTROLLER.md))
- **Priority / Complexity / Effort:** P0 | Medium-High | **5–8 days**
- **Dependencies:** Phase 2
- **Deliverables:** `PlayerController` kinematic capsule controller in Rapier, WASD/Sprint/Jump/Crouch/Interact input bindings, player FSM (`Idle`, `Walk`, `Sprint`, `Jump`, `Fall`, `Land`, `Crouch`, `EnterVehicle`, `ExitVehicle`, `Stagger`, `Dead`), `CameraController` third-person spring-arm with collision pullback, slope/step handling, proximity/raycast interaction hook, placeholder animated character rig.
- **Technical Risks:** Slope jitter/stair snagging (`RSK-002`), camera clipping inside walls.
- **Completion Criteria:** Headless physics tests pass ground/slope/step checks; responsive 3rd-person traversal across sidewalks, ramps, and districts with smooth camera collision avoidance.

### Phase 4: Vehicle System ([PHASE_04_VEHICLE_SYSTEM.md](./phases/PHASE_04_VEHICLE_SYSTEM.md))
- **Priority / Complexity / Effort:** P0 | High | **7–11 days**
- **Dependencies:** Phase 3
- **Deliverables:** `VehicleController` with Rapier raycast/wheel suspension for cars and motorcycles, tuned drivetrain/torque/steering/braking/handbrake/drift profiles, enter/exit seat alignment and door clearance checks, chase/orbit/look-back camera modes, damage states & destruction threshold, headlights/brake lights/engine audio hooks.
- **Technical Risks:** Unfun/bouncy vehicle handling (`RSK-005`), high-speed tunneling through thin curbs/walls (`RSK-002`).
- **Completion Criteria:** At least 2 cars + 1 motorcycle feel stable at high speed, drift controllably, survive CCD tunneling tests, and allow reliable enter/exit transitions on flat and sloped terrain.

### Phase 5: Game UI & HUD ([PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md))
- **Priority / Complexity / Effort:** P1 | Medium | **4–6 days**
- **Dependencies:** Phase 1, Phase 3, Phase 4
- **Deliverables:** `HudModule` and React/Tailwind overlays (Title, Loading, Active HUD, Pause, Settings, Map, Inventory shell, Save/Load shell, Mission Summary, Busted/Wasted), minimap/radar, health/armor/stamina, wanted stars, cash, active objective, speedometer, interaction prompt, toasts, keyboard accessibility, transient/throttled Zustand subscription boundaries.
- **Technical Risks:** React re-render storms at 60 FPS (`RSK-003`), minimap canvas overhead.
- **Completion Criteria:** Zero React HUD re-renders during idle 60 FPS ticks (verified via profiler/counter), clean screen transitions across 1280x720 to 2560x1440, Pointer Lock releases cleanly when overlays open.

### Phase 6: NPC & Traffic AI ([PHASE_06_NPC_TRAFFIC.md](./phases/PHASE_06_NPC_TRAFFIC.md))
- **Priority / Complexity / Effort:** P1 | High | **7–11 days**
- **Dependencies:** Phase 2, Phase 4
- **Deliverables:** `NpcAiSystem` pedestrian waypoint FSM (`Walk`, `Idle`, `WaitCrosswalk`, `Flee`, `React`, `Ragdoll/Down`), `TrafficAiSystem` lane spline graph, intersection signals & right-of-way rules, obstacle avoidance, player-chunk spawn/despawn pooling, distance-based LOD simulation ticks, hard entity budget caps.
- **Technical Risks:** Traffic intersection deadlocks (`RSK-006`), AI tick spikes at high density (`RSK-003`).
- **Completion Criteria:** Soak test runs 5+ minutes in Downtown with capped active NPCs & vehicles, zero permanent traffic gridlocks, zero runaway allocations, and AI tick average `< 2.5 ms`.

### Phase 7: Mission System ([PHASE_07_MISSION_SYSTEM.md](./phases/PHASE_07_MISSION_SYSTEM.md))
- **Priority / Complexity / Effort:** P1 | Medium | **5–7 days**
- **Dependencies:** Phase 4, Phase 5, Phase 6
- **Deliverables:** Data-driven JSON `MissionManager`, lifecycle FSM (`Locked`, `Available`, `Active`, `ObjectiveComplete`, `Succeeded`, `Failed`, `Abandoned`), all objective evaluators (`ReachLocation`, `EnterVehicle`, `CollectItem`, `Deliver`, `EvadePolice`, `DefeatTarget`, `TimedRace`), checkpoint/fail/retry flow, rewards emission, 5–8 playable Solara Bay missions.
- **Technical Risks:** Stale objective markers or unrecoverable state after fail/retry, scope creep on mission authoring (`RSK-009`).
- **Completion Criteria:** All mission JSON definitions pass schema validation; at least 5 missions are completable, failable, and retryable cleanly end-to-end with verified EventBus rewards.

### Phase 8: Police AI System ([PHASE_08_POLICE_SYSTEM.md](./phases/PHASE_08_POLICE_SYSTEM.md))
- **Priority / Complexity / Effort:** P1 | High | **5–8 days**
- **Dependencies:** Phase 4, Phase 5, Phase 6
- **Deliverables:** `PoliceAiSystem`, 5-star wanted level escalation & cooldown decay, offense triggers & heat accumulation, LOS raycast & last-known-position memory, pursuit FSM (`Patrol`, `Alert`, `Investigate`, `ChaseFoot`, `ChaseVehicle`, `Search`, `Cooldown`, `Clear`), star-scaled roadblock/spawn rules, busted/arrest & respawn flow.
- **Technical Risks:** Frustrating omniscient AI or trivial evasion, vehicle chase collisions with traffic.
- **Completion Criteria:** Every wanted star tier (1–5) triggers reliably, breaking LOS enters Search/Cooldown/Clear deterministically, and Busted transitions cleanly to respawn.

### Phase 9: Player Progression & Inventory ([PHASE_09_PLAYER_PROGRESSION.md](./phases/PHASE_09_PLAYER_PROGRESSION.md))
- **Priority / Complexity / Effort:** P2 | Low-Medium | **3–5 days**
- **Dependencies:** Phase 5, Phase 7
- **Deliverables:** `ProgressionManager` (XP, levels, unlocks, player stats), `InventoryManager` (slots, stack limits, equip/use actions), cash economy sources/sinks, vehicle ownership & safe-house garage spawn hooks, HUD/Inventory/Garage UI integration.
- **Technical Risks:** Negative/NaN currency bugs, unbalanced rewards (minor).
- **Completion Criteria:** Unit tests cover `>= 90%` of inventory/progression rules; earning cash/XP from missions unlocks items/vehicles and persists inside runtime state.

### Phase 10: Local Save System ([PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md))
- **Priority / Complexity / Effort:** P1 | Medium | **4–6 days**
- **Dependencies:** Phase 7, Phase 8, Phase 9
- **Deliverables:** `StorageService` integrating IndexedDB (save slots, position/rotation, stats, inventory, owned vehicles, mission progress, world state), Cookies (graphics/audio/controls settings only, `< 4 KB` guarded), and `localStorage` (UI prefs). Schema versioning (`v1 -> v2` migration test), runtime validator, SHA-256 anti-corruption checksum, JSON export/import/restore, throttled autosave, full reset.
- **Technical Risks:** `QuotaExceededError`, corrupt save payloads, blocked browser storage (`RSK-007`).
- **Completion Criteria:** `fake-indexeddb` suite covers migrations and fault injection (`>= 90%` coverage); Playwright confirms full save -> reload -> restore with zero cloud/DB requests.

### Phase 11: Multiplayer Preparation ([PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md))
- **Priority / Complexity / Effort:** P2 | Medium | **2–4 days**
- **Dependencies:** Phase 10
- **Deliverables:** Frozen TypeScript contracts (`IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`), `LocalLoopbackNetwork` adapter integrated behind `GameEngine`, input-snapshot serialization checks, documentation verifying zero live WebSocket/Colyseus code exists.
- **Technical Risks:** Leaky single-player assumptions in state types causing future multiplayer desync (`RSK-010`).
- **Completion Criteria:** Game runs 100% identically through `LocalLoopbackNetwork`; contract integration tests verify deterministic state round-trips and zero live networking.

### Phase 12: Optimization & Polish ([PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md))
- **Priority / Complexity / Effort:** P0 | High | **5–8 days**
- **Dependencies:** Phase 8, Phase 9, Phase 11
- **Deliverables:** Full profiling pass (Stats.js, Chrome DevTools, Spector.js), `InstancedMesh` & static batching polish, distance LOD tuning, graphics presets (`Low` / `Medium` / `High` / `Ultra`), GPU disposal audit, WebGL context-loss recovery, audio mix polish, lighting/post-process balance, final zero-cloud & Playwright full suite sign-off.
- **Technical Risks:** Persistent frame spikes on mid-tier hardware (`RSK-003`), WebGL context loss handling gaps (`RSK-011`).
- **Completion Criteria:** Meets all M4 KPIs in [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md) and passes `verify:full` + hardware 60 FPS @ 1080p capture.

---

## 5. Parallelization Opportunities (Optional Multi-Track Execution)

If multiple contributors are available after Phase 1:
- **Blender Art Track:** Low-poly props, district buildings, and vehicle meshes can be authored in parallel with Phases 1–4 as long as placeholder primitives follow the exact bounding dimensions in [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md).
- **UI Track:** Phase 5 static React/Tailwind shells (Title, Pause, Settings, Save/Load modals) can start immediately after Phase 1, binding to live `PlayerController`/`VehicleController` snapshots once Phases 3–4 complete.
- **Data Authoring Track:** Phase 7 mission JSON definitions and Phase 9 item/progression tables can be drafted while Phase 6 AI is finishing.
