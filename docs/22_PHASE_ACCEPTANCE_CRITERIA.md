# 22 — Phase Acceptance Criteria (Master Gate Matrix)

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Scope:** Master go/no-go gate matrix summarizing exit criteria, required tests, and measurable KPIs for all 12 phases  
**Status:** Blueprint (Documentation Only)

---

## 1. Gate Advancement Rules

No phase is marked **Complete** until **all four** conditions are satisfied:
1. **Static Gates Pass:** `tsc --noEmit` (0 errors) and `eslint . --max-warnings=0` (0 warnings/errors).
2. **Phase Tests Pass:** Required Vitest unit/integration and Playwright E2E/smoke tests listed below are green.
3. **KPI Thresholds Met:** Measurable budgets for frame time, physics step, draw calls, coverage, and zero-cloud rules are met (or an explicit risk waiver is logged in [23_RISK_REGISTER.md](./23_RISK_REGISTER.md)).
4. **Checklist Signed Off:** Every checkbox in Section 20 & Section 21 of the corresponding `./phases/PHASE_XX_*.md` document is verified.

### Related Documents
- [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) — Target desktop budgets and presets.
- [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md) — Test pyramid, tools, and coverage targets.
- [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) — Localhost production build and zero-cloud verification.
- [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md) — Dependency order and milestone gates (M1–M4).

---

## 2. Master 12-Phase Acceptance Matrix

| Phase | Spec Link | Gate | Key Exit Criteria | Required Tests | Measurable KPIs | Go / No-Go Check |
| --- | --- | --- | --- | --- | --- | --- |
| **P1: Foundation** | [PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md) | M1 | Next.js App Router boots on `127.0.0.1:3000`; client-only R3F canvas & Rapier WASM initialize cleanly; `GameEngine` fixed 60 Hz loop, `EventBus`, `InputManager`, and debug overlay run without SSR errors. | `tsc`, `eslint`, Vitest (`GameEngine`, `InputManager`, `EventBus`), `next build`, Playwright boot smoke | Loop step `dt = 1/60 s`, clamp `<= 0.05 s`; 0 console/page errors; 0 SSR warnings; boot `< 5 s` localhost | [ ] **GO** |
| **P2: City Environment** | [PHASE_02_CITY_ENVIRONMENT.md](./phases/PHASE_02_CITY_ENVIRONMENT.md) | M1 | *Solara Bay* 8x8 chunk grid (200 m x 200 m each, 1.6 km x 1.6 km total) with 4 districts renders via `SceneManager`; active/visual/unloaded radii stream geometry & static colliders cleanly. | Vitest (chunk math, load queue, collider lifecycle), Headless Rapier chunk test, Playwright district traversal smoke | Draw calls `<= 250` (Downtown); visible tris `<= 250k`; net heap drift `< 5 MB` over 20 load/unload cycles; 0 dangling physics handles | [ ] **GO** |
| **P3: Player Controller** | [PHASE_03_PLAYER_CONTROLLER.md](./phases/PHASE_03_PLAYER_CONTROLLER.md) | M1 | Kinematic capsule controller responds to WASD/Sprint/Jump/Crouch/Interact; all FSM states transition cleanly; spring-arm camera avoids wall clipping; slopes/steps behave deterministically. | Vitest (FSM, camera math), Headless Rapier (ground, slope, step, gravity), Playwright movement pixel-delta smoke | `PlayerController` coverage `>= 85%` lines; physics step `< 1.0 ms` (player only); 0 floor-sink or camera-clip failures in test zone | [ ] **GO** |
| **P4: Vehicle System** | [PHASE_04_VEHICLE_SYSTEM.md](./phases/PHASE_04_VEHICLE_SYSTEM.md) | M1 | At least 2 cars + 1 motorcycle use Rapier raycast suspension; torque/steering/brake/handbrake/drift feel controllable; enter/exit seat alignment, damage states, and camera modes work. | Vitest (drivetrain/damage), Headless Rapier (suspension equilibrium, high-speed CCD wall test), Playwright enter/drive/exit smoke | `VehicleController` coverage `>= 85%` lines; 0 tunneling at top speed (`50 m/s`); 60 FPS sustained during Downtown driving (**M1 Gate**) | [ ] **GO** |
| **P5: Game UI & HUD** | [PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md) | M2 | All screens (Title, Loading, Active HUD, Pause, Settings, Map, Inventory, Save/Load, Mission Summary, Busted/Wasted) & HUD elements render cleanly with Pointer Lock release & keyboard accessibility. | Vitest (Zustand selectors, formatting), Playwright screen transitions + viewport check (`1280x720`, `1920x1080`) | `0` wasted React HUD re-renders during idle 60 FPS ticks; HUD DOM paint overhead `< 1.0 ms`; keyboard-navigable menus | [ ] **GO** |
| **P6: NPC & Traffic AI** | [PHASE_06_NPC_TRAFFIC.md](./phases/PHASE_06_NPC_TRAFFIC.md) | M2 | Pedestrians follow waypoint FSM (incl. crosswalks/flee/react); traffic follows lane splines with intersection signals & right-of-way; spawn/despawn pooling & LOD ticks keep counts capped. | Vitest (FSM, lane routing, deadlock timeout), Integration soak test (300+ s sim time), Playwright Downtown traffic smoke | AI tick avg `< 2.5 ms`; `0` permanent intersection deadlocks in 5-min sim soak; entity counts never exceed configured caps | [ ] **GO** |
| **P7: Mission System** | [PHASE_07_MISSION_SYSTEM.md](./phases/PHASE_07_MISSION_SYSTEM.md) | M2 | Data-driven JSON `MissionManager` executes full lifecycle FSM and all 7 objective types; checkpoints, fail/retry, and rewards work across `5–8` Solara Bay missions. | Vitest (schema validation, FSM, all 7 objective evaluators), Integration (mission + EventBus rewards), Playwright 1 full mission smoke | `MissionManager` coverage `>= 90%` lines / `>= 85%` branches; `>= 5` complete playable missions; 0 stuck states on fail/retry | [ ] **GO** |
| **P8: Police AI System** | [PHASE_08_POLICE_SYSTEM.md](./phases/PHASE_08_POLICE_SYSTEM.md) | M2 | 5-star wanted system escalates from offenses, tracks LOS & last-known position, spawns scaled patrols/roadblocks, cools down when evaded, and handles Busted/respawn cleanly. | Vitest (heat/star rules, LOS memory, pursuit FSM), Integration (offense -> chase -> evade -> clear), Playwright wanted HUD smoke | `PoliceAiSystem` coverage `>= 85%` lines; all 5 star tiers verified; combined Physics + AI step `< 4.0 ms` avg (**M2 Gate**) | [ ] **GO** |
| **P9: Player Progression & Inventory** | [PHASE_09_PLAYER_PROGRESSION.md](./phases/PHASE_09_PLAYER_PROGRESSION.md) | M3 | `ProgressionManager` (XP, levels, unlocks, stats) and `InventoryManager` (slots, stacks, equip/use) integrate with mission rewards, economy sinks/sources, and owned-vehicle garage hooks. | Vitest (XP curves, unlock gates, inventory bounds, economy clamping), Playwright inventory/garage UI smoke | `InventoryManager` & `ProgressionManager` coverage `>= 90%` lines; 0 negative/NaN currency states under edge-case tests | [ ] **GO** |
| **P10: Local Save System** | [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md) | M3 | `StorageService` persists saves in IndexedDB (slots, world, progression, inventory, vehicles, missions), settings in Cookies (`< 4 KB`), UI prefs in `localStorage`; includes versioning, migration, checksum, export/import, autosave, reset. | Vitest + `fake-indexeddb` (CRUD, `v1->v2` migration, quota/corrupt/blocked faults), Playwright save -> reload -> restore & zero-cloud test | `StorageService` coverage `>= 90%` lines; cookie total `< 4 KB`; 0 external DB/cloud requests; corrupt saves never crash runtime (**M3 Gate**) | [ ] **GO** |
| **P11: Multiplayer Preparation** | [PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md) | M4 | Canonical contracts (`IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`) are frozen; `GameEngine` runs seamlessly via `LocalLoopbackNetwork`; zero live networking exists. | Vitest contract tests (serialization, round-trip, sequence numbers, disconnect resilience), `grep`/audit confirming no WebSocket/Colyseus runtime imports | `IGameNetwork` adapter coverage `>= 85%` lines; 0 live WebSocket connections; single-player gameplay unchanged offline | [ ] **GO** |
| **P12: Optimization & Polish** | [PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md) | M4 | Instancing, batching, LOD, pooling, `Low/Medium/High/Ultra` presets, WebGL context-loss recovery, GPU disposal audit, and audio/visual polish complete; full zero-cloud & E2E suites pass. | `verify:full` (`typecheck`, `lint`, `test`, `build`, `test:e2e`), `test:perf`, hardware GPU 1080p profiling capture, Firefox/Safari spot checks | 60 FPS avg (`<= 16.67 ms`) @ 1080p on High preset; WASM step `< 4.0 ms`; draw calls `<= 250`; 0 leaked GPU objects; 0 external requests (**M4 Gate**) | [ ] **GO** |

---

## 3. Milestone Gate Sign-Off Checklists

### M1: Playable Vertical Slice (End of Phase 4)
- [ ] Static export production build (`next build` -> serve `out/` on `127.0.0.1:3000`) runs cleanly with 0 console/page errors.
- [ ] All 4 *Solara Bay* districts load/unload dynamically on the 8x8 chunk grid.
- [ ] Player can walk, sprint, jump, crouch, enter a car/motorcycle, drive at speed, drift, and exit cleanly.
- [ ] Headless Rapier tests prove zero tunneling and stable ground/slope/suspension contacts.

### M2: Open-World Core (End of Phase 8)
- [ ] All core HUD elements and overlay screens operate without 60 FPS React re-render overhead.
- [ ] Pedestrian and traffic AI run smoothly under entity caps with zero permanent deadlocks.
- [ ] At least 5 missions are completable, failable, and retryable end-to-end.
- [ ] Police 1–5 star escalation, evasion cooldown, and Busted respawn loop work deterministically.

### M3: Local-Save Complete (End of Phase 10)
- [ ] Progression, inventory, and vehicle ownership integrate with missions and economy.
- [ ] Full save/load/autosave/export/import/reset works strictly in-browser (IndexedDB + Cookies + `localStorage`).
- [ ] Schema migration (`v1 -> v2`) and fault-injection tests (`QuotaExceededError`, corrupt payload, blocked storage) pass.
- [ ] Cookies strictly hold small settings only (`< 4 KB` total).

### M4: Future-Ready & Optimized (End of Phase 12)
- [ ] `LocalLoopbackNetwork` satisfies all `IGameNetwork` contracts; **no** live Colyseus/WebSocket code is bundled.
- [ ] Target desktop KPIs met at 1080p (60 FPS, `< 4 ms` physics step, `<= 250` draw calls, clean disposal).
- [ ] Zero-cloud verification checklist in [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) passes 100% (including offline airplane-mode smoke).
- [ ] Full `verify:full` script suite passes on the final build.
