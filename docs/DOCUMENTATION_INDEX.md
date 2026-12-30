# Solara Bay — Documentation Index

**Project:** *Solara Bay* (Original GTA 5-inspired low-poly open-world browser game)  
**Stack:** Next.js App Router · React · TypeScript (strict) · Tailwind CSS · Three.js · React Three Fiber · Drei · Rapier 3D · Zustand · Cookies / IndexedDB / `localStorage` · Blender GLB/GLTF · Vitest · Playwright · ESLint  
**Runtime Model:** Localhost-only (`127.0.0.1:3000`) · Zero Database · Zero Cloud · Future-Only Colyseus Multiplayer  
**Blueprint Count:** 40 Markdown documents (`00`–`25`, `phases/PHASE_01`–`PHASE_12`, `DOCUMENTATION_INDEX.md`, `IMPLEMENTATION_HANDOFF.md`)

> **Start Here (New Developers & AI Agents):** Read [IMPLEMENTATION_HANDOFF.md](./IMPLEMENTATION_HANDOFF.md) before writing any code. Implementation proceeds **strictly one phase at a time**, starting with Phase 1.

---

## 1. Core Architecture & Blueprint Docs (`00`–`04`, `24`–`25`)

| # | Document | Summary |
| --- | --- | --- |
| 00 | [00_PROJECT_OVERVIEW.md](./00_PROJECT_OVERVIEW.md) | Vision, goals, non-goals, key features, high-level architecture summary, constraints, and open questions (`OQ-01` resolved for static export; `OQ-02`–`OQ-05` open). |
| 01 | [01_REQUIREMENTS.md](./01_REQUIREMENTS.md) | Functional (`FR-*`), non-functional (`NFR-*`, 60 FPS @ 1080p, memory, bundle, accessibility, desktop browser matrix), constraints (`CON-*`), and out-of-scope (`OOS-*`). |
| 02 | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) | Modular monolith design for all 17 canonical modules, communication bus (typed `EventBus`, Zustand snapshots, tick orchestrator), and core architecture Mermaid diagrams. |
| 03 | [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) | Rationale and alternatives for Next.js, React, TypeScript, Tailwind, Three.js, R3F, Drei, Rapier 3D, Zustand, local storage APIs, Blender GLB/GLTF, Vitest, Playwright, ESLint, and future Colyseus. |
| 04 | [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) | Annotated planned directory tree and ESLint import boundary matrix separating Next.js shell, React UI, headless engine/systems, storage, networking, assets, tests, and docs. |
| 24 | [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md) | Full ADRs (`ADR-001`–`ADR-011`) with Context, Decision, Alternatives, Advantages, Disadvantages, and Consequences. |
| 25 | [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) | Canonical TypeScript interfaces for all 17 modules, `EventBus`, `StorageService`, save schemas, `IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`, and domain types. |

---

## 2. Game World & Gameplay System Docs (`05`–`11`)

| # | Document | Summary |
| --- | --- | --- |
| 05 | [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) | *Solara Bay* 1.6 km × 1.6 km layout, 8×8 grid of 200 m chunks, 4 districts (Harborfront, Downtown, Sunridge Hills, Industrial Flats), road topology, 13 POIs, streaming radii, day-night cycle, palette. |
| 06 | [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) | Core gameplay loop, proximity + raycast interaction, vitals, inventory slots, XP progression curve, vehicle ownership/garage, economy sources/sinks, audio hooks, Wasted/Busted respawn. |
| 07 | [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) | Rapier kinematic capsule controller, desktop input map, 11-state movement FSM, animation FSM, third-person spring-arm camera with collision pullback, slope/step handling, TS contracts. |
| 08 | [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) | Raycast/wheel suspension model for cars & motorcycles, tuning tables, damage & destruction, enter/exit seat alignment, chase/orbit/look-back camera modes, lights/audio hooks, TS contracts. |
| 09 | [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) | Pedestrian waypoint FSM, traffic lane spline graph, 4-way intersection signals & anti-gridlock, obstacle avoidance, player-chunk pooling, LOD tick tiers, budget caps, TS contracts. |
| 10 | [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) | Data-driven JSON mission schema, lifecycle FSM, 7 objective types, checkpoint/fail/retry flow, rewards, concrete *Solara Bay* missions, TS contracts. |
| 11 | [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) | 0–5 star wanted heat thresholds & decay, offense triggers, LOS & last-known-position memory, 8-state pursuit FSM, roadblock scaling, arrest meter & Busted flow, TS contracts. |

---

## 3. Platform, Storage, Physics, Assets & Security Docs (`12`–`18`)

| # | Document | Summary |
| --- | --- | --- |
| 12 | [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md) | Screen map (Title through Busted/Wasted), corner-anchored HUD layout, Zustand subscription boundaries (zero 60 FPS re-renders), keyboard accessibility, 1280×720–2560×1440 responsive rules. |
| 13 | [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) | `StorageService` abstraction, why cookies cannot hold saves (4 KB limit / HTTP headers), Cookies / `localStorage` / IndexedDB schemas, `v1→v2` migration, export/import/reset, fault handling. |
| 14 | [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md) | **Future-only** Colyseus + WebSockets blueprint (NOT implemented in Phases 1–12): rooms, chunk AOI, prediction/reconciliation, interpolation, anti-cheat, full network contracts. |
| 15 | [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) | Rapier 3D WASM init & SSR safety, fixed 60 Hz timestep (`dt = 1/60 s`, max clamp `0.05 s`), 1 unit = 1 m Y-up, collision bitmasks, chunk collider streaming, CCD/sleeping, debug wireframes. |
| 16 | [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) | Blender authoring standards, tri budgets, flat/palette shading, GLB export checklist, Draco/Meshopt/KTX2 options, manifest JSON schema, ref-counted cache & disposal, placeholder primitives. |
| 17 | [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) | Desktop budgets (60 FPS @ 1080p, draw calls, tris, VRAM, heap, WASM `< 4 ms`), `InstancedMesh`, LOD, pooling, React/R3F re-render avoidance, GPU disposal checklist, graphics presets. |
| 18 | [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) | Local-only threat model, SHA-256 anti-corruption checksums, JSON import sanitization, localhost CSP headers, cookie flags, dependency hygiene, future multiplayer anti-cheat boundaries. |

---

## 4. Testing, Deployment, Roadmap & Governance Docs (`19`–`23` + Handoff)

| # | Document | Summary |
| --- | --- | --- |
| 19 | [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md) | Test pyramid (`tsc`, ESLint, Vitest, Playwright E2E/WebGL smoke), headless Rapier physics testing, `fake-indexeddb`, perf regressions, module coverage targets, planned CI-ready scripts. |
| 20 | [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) | Static export deployment (`output: "export"`), local `out/` + free static host matrix (Cloudflare Pages, Vercel, GitHub Pages, Netlify), Node/browser matrix, CSP & conditional COOP/COEP, asset MIME/caching, zero-cloud checklist, future-only split Colyseus note. |
| 21 | [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md) | Dependency-aware 12-phase roadmap, effort estimates (59–92 dev days), critical path Mermaid flowchart, milestone gates (`M1`–`M4`), parallelization opportunities. |
| 22 | [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md) | Master go/no-go gate matrix summarizing exit criteria, required tests, and measurable KPIs for all 12 phases plus `M1`–`M4` sign-off checklists. |
| 23 | [23_RISK_REGISTER.md](./23_RISK_REGISTER.md) | 14 tracked risks (`RSK-001`–`RSK-014`) with Likelihood/Impact/Severity matrix, early triggers, mitigations, contingencies, and owner phases. |
| — | [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md) | This navigable index of all blueprint documents and diagrams. |
| — | [IMPLEMENTATION_HANDOFF.md](./IMPLEMENTATION_HANDOFF.md) | Operational handoff guide for future AI coding agents executing one phase at a time with strict stop-gates. |

---

## 5. Phase Implementation Blueprints (`phases/PHASE_01`–`PHASE_12`)

Every phase document contains **all 23 standardized implementation sections** (Overview, Objectives, Scope, Features, Functional/Technical Requirements, Architecture + Diagram, Dependencies, Folder Structure, Files Created/Modified, TypeScript Contracts, Responsibilities, Sequence, Packages, Testing, Performance, Risks, Error Handling, Acceptance Criteria, Completion Checklist, Previous Dependencies, Exit Deliverables).

| Phase | Document | Milestone | Direct Dependencies |
| --- | --- | --- | --- |
| Phase 1 | [PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md) | M1 | None |
| Phase 2 | [PHASE_02_CITY_ENVIRONMENT.md](./phases/PHASE_02_CITY_ENVIRONMENT.md) | M1 | P1 |
| Phase 3 | [PHASE_03_PLAYER_CONTROLLER.md](./phases/PHASE_03_PLAYER_CONTROLLER.md) | M1 | P2 |
| Phase 4 | [PHASE_04_VEHICLE_SYSTEM.md](./phases/PHASE_04_VEHICLE_SYSTEM.md) | M1 | P3 |
| Phase 5 | [PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md) | M2 | P1, P3, P4 |
| Phase 6 | [PHASE_06_NPC_TRAFFIC.md](./phases/PHASE_06_NPC_TRAFFIC.md) | M2 | P2, P4 |
| Phase 7 | [PHASE_07_MISSION_SYSTEM.md](./phases/PHASE_07_MISSION_SYSTEM.md) | M2 | P4, P5, P6 |
| Phase 8 | [PHASE_08_POLICE_SYSTEM.md](./phases/PHASE_08_POLICE_SYSTEM.md) | M2 | P4, P5, P6 |
| Phase 9 | [PHASE_09_PLAYER_PROGRESSION.md](./phases/PHASE_09_PLAYER_PROGRESSION.md) | M3 | P5, P7 |
| Phase 10 | [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md) | M3 | P7, P8, P9 |
| Phase 11 | [PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md) | M4 | P10 |
| Phase 12 | [PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md) | M4 | P8, P9, P11 |

---

## 6. Recommended Reading Order by Role

| Role | Recommended Sequence |
| --- | --- |
| **AI Coding Agent (Implementing a Phase)** | [IMPLEMENTATION_HANDOFF.md](./IMPLEMENTATION_HANDOFF.md) → [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) → [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) → [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) → Target `./phases/PHASE_XX_*.md` → [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md) |
| **Architect / Tech Lead** | `00` → `01` → `02` → `03` → `24` → `25` → `15` → `13` → `14` → `23` |
| **Gameplay / AI Engineer** | `05` → `06` → `07` → `08` → `09` → `10` → `11` → `15` → `25` |
| **Frontend / UI Engineer** | `04` → `12` → `13` → `17` → `18` → [PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md) |
| **3D / Technical Artist** | `05` → `16` → `17` → [PHASE_02_CITY_ENVIRONMENT.md](./phases/PHASE_02_CITY_ENVIRONMENT.md) |
| **QA / Test Engineer** | `01` → `19` → `20` → `22` → `23` |

---

## 7. Mermaid Diagram Index (10 Required Core Diagrams)

In addition to focused diagrams inside supplementary docs and all 12 phase files (33 Mermaid blocks total), the **10 required core blueprint diagrams** live at:

| # | Required Diagram | Document | Approx. Line |
| --- | --- | --- | --- |
| 1 | Overall System Architecture | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md#L21) | Line 21 |
| 2 | Component Architecture | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md#L127) | Line 127 |
| 3 | Game Initialization Sequence | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md#L172) | Line 172 |
| 4 | Player Movement Sequence | [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md#L112) | Line 112 |
| 5 | Vehicle Interaction Sequence | [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md#L77) | Line 77 |
| 6 | Mission Execution Sequence | [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md#L58) | Line 58 |
| 7 | Local Save / Load Sequence | [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md#L261) | Line 261 |
| 8 | Future Multiplayer Architecture | [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md#L21) | Line 21 |
| 9 | Asset Loading Pipeline | [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md#L118) | Line 118 |
| 10 | Game Loop & Physics Update Flow | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md#L210) | Line 210 |

### Additional Supporting Diagrams
- *Solara Bay* world map & zones: [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md#L36)
- Core gameplay loop: [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md#L18)
- Player movement FSM: [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md#L57)
- NPC/Traffic AI architecture: [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md#L28)
- Mission lifecycle FSM: [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md#L28)
- Police pursuit FSM: [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md#L52)
- UI screen navigation map: [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md#L27)
- Test pyramid: [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md#L13)
- Localhost runtime diagram: [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md#L13)
- Development critical path DAG: [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md#L37)
- Risk distribution summary: [23_RISK_REGISTER.md](./23_RISK_REGISTER.md#L24)
- Focused per-phase architecture diagrams: `phases/PHASE_01_FOUNDATION.md` through `phases/PHASE_12_OPTIMIZATION.md` (1 per file)
