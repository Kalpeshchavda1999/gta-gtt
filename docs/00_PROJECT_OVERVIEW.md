# 00 — Project Overview: Solara Bay

**Document Status:** Architecture Blueprint (Pre-Implementation)  
**Target Environment:** Localhost desktop browser (`http://localhost:3000`)  
**Persistence Model:** Local-only (Cookies, `localStorage`, `IndexedDB` — **no database, no cloud**)

---

## 1. Vision

*Solara Bay* is an original, GTA 5-inspired, low-poly open-world 3D action-sandbox game built to run natively in modern desktop web browsers. Players explore a sunlit coastal metropolis (**Solara Bay**), travel on foot or in vehicles, interact with dynamic pedestrian and traffic AI, trigger and complete data-driven missions, evade escalating police pursuits, earn money and XP, customize their garage and inventory, and persist progress entirely on their local machine.

The visual identity embraces crisp, stylized low-poly geometry with flat/faceted shading, bold coastal color palettes, and clean silhouettes rather than photorealism. This choice keeps asset production tractable, sustains a 60 FPS desktop target in WebGL2, and gives the city an immediate, readable visual language.

---

## 2. Goals

1. **Responsive Open-World Sandbox:** Deliver a seamless `1.6 km × 1.6 km` city (**Solara Bay**) organized into an `8 × 8` grid of `200 m × 200 m` streaming chunks across four distinct districts.
2. **Smooth Core Gameplay Loop:** Combine responsive kinematic on-foot movement, satisfying raycast-suspension driving (cars and motorcycles), AI traffic and pedestrians, structured missions, and a 5-star police pursuit system.
3. **Strict Architectural Cleanliness:** Build as a **Modular Monolith** with 17 clearly bounded TypeScript modules where headless gameplay simulation runs at a fixed `60 Hz` tick completely decoupled from React rendering and Three.js scene graph updates.
4. **Zero-Infrastructure Local Execution:** Run 100% locally via `localhost` with zero backend servers, zero external databases, zero cloud dependencies, and zero authentication requirements for single-player.
5. **Multiplayer-Ready Contracts (Future Only):** Define clean networking abstractions (`IGameNetwork` with a `LocalLoopbackNetwork` adapter) and canonical state/input/event contracts so a future Colyseus/WebSocket server can be integrated without rewriting core gameplay systems.
6. **Implementation-Ready Blueprint:** Provide unambiguous specifications, TypeScript contracts, phase gates, and testing standards prior to writing application code.

---

## 3. Non-Goals

* **No Live Multiplayer in Phases 1–12:** No Colyseus server, WebSocket client, matchmaking, lobbies, or cloud relay will be built in the initial 12-phase roadmap.
* **No Backend Database or Cloud Services:** No PostgreSQL, MongoDB, Firebase, Supabase, S3, or external APIs.
* **No Mobile/Touch First Support:** Primary target is desktop keyboard + mouse in Chromium/Firefox/Safari-class browsers. Mobile touch controls are out of scope.
* **No Photorealistic Assets or PBR Heavy Shaders:** No ray tracing, high-res 4K texture packs, or dense volumetric fog pipelines.
* **No Copyrighted GTA Assets or IP:** All names, districts, vehicles, missions, audio, and UI assets are original to *Solara Bay*.
* **No Application Code in This Phase:** This documentation suite precedes repository scaffolding (`package.json`, `src/`, configs, tests).

---

## 4. Key Features

| Feature Area | Summary | Primary Docs |
| :--- | :--- | :--- |
| **Open-World City** | `1.6 km × 1.6 km` coastal city, `8 × 8` chunks (`200 m × 200 m`), 4 districts (**Harborfront**, **Downtown**, **Sunridge Hills**, **Industrial Flats**), landmarks, garages, safe houses, day–night lighting mood. | [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) |
| **On-Foot Player Controller** | Rapier 3D kinematic capsule, WASD/mouse input, sprint/jump/crouch, slope/step handling, 11-state movement FSM, third-person spring-arm camera with collision avoidance. | [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) |
| **Vehicle System** | Cars and motorcycles using raycast wheel suspension in Rapier, torque/braking/handbrake/drift tuning, damage/destruction, seat alignment, chase/orbit/look-back cameras. | [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) |
| **NPC & Traffic AI** | Pedestrian sidewalk/crosswalk nav-graph FSM, lane-spline vehicle traffic with signalized intersections, obstacle avoidance, chunk-based pooling and LOD ticks. | [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) |
| **Mission System** | JSON data-driven mission definitions, lifecycle FSM, 7 objective types (`ReachLocation`, `EnterVehicle`, `CollectItem`, `Deliver`, `EvadePolice`, `DefeatTarget`, `TimedRace`), checkpoints, retries, rewards. | [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) |
| **Police AI & Wanted System** | 5-star escalation, heat triggers, line-of-sight & last-known-position memory, pursuit FSM (`Patrol` → `Chase` → `Search` → `Cooldown`), roadblocks, busted/respawn flow. | [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) |
| **Progression & Inventory** | Cash, XP/levels, health/armor/stamina, inventory slots/items, vehicle ownership & garages, unlock tiers, economy sinks and sources. | [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) |
| **UI & HUD** | Title, Loading, Active HUD (minimap, vitals, wanted stars, cash, objective, speedometer, interaction prompt, toasts), Pause, Settings, Map, Inventory, Save/Load, Busted/Wasted screens. | [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md) |
| **Local Persistence** | Cookies (small settings only), `localStorage` (UI preferences), `IndexedDB` (versioned save slots, autosave, export/import JSON, integrity checks). | [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) |
| **Future Multiplayer Prep** | `IGameNetwork`, `LocalLoopbackNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput` contracts ready for future Colyseus rooms. | [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md) |

---

## 5. High-Level Architecture Summary

*Solara Bay* uses a **Modular Monolith** split cleanly into three runtime layers:

1. **Shell & Presentation Layer (`Next.js App Router` + `React` + `Tailwind CSS`):** Renders menus, overlays, and the HUD. Reads throttled immutable snapshots from `Zustand` stores so 60 Hz simulation ticks never force full React re-renders.
2. **Rendering & Scene Layer (`Three.js` + `React Three Fiber` + `Drei`):** Consumes engine transforms directly via mutable refs inside `useFrame` to update meshes, `InstancedMesh` batches, cameras, lighting, and streamed chunk geometry.
3. **Headless Simulation & Core Layer (`TypeScript` + `Rapier 3D WASM`):** Houses the `GameEngine` fixed-timestep orchestrator (`60 Hz`, `dt = 1/60 s`, max accumulator clamp `0.05 s`), physics, AI, missions, inventory, progression, local storage, and the `IGameNetwork` boundary.

All 17 modules communicate through three disciplined channels: direct tick orchestration from `GameEngine`, a typed publish/subscribe `EventBus` for decoupled domain events, and throttled `Zustand` state snapshots for UI projection. See [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) for full diagrams and contracts.

---

## 6. Key Constraints

| Constraint | Rule |
| :--- | :--- |
| **Deployment Target** | Localhost desktop browser only (`1280×720` to `2560×1440` viewports). |
| **Backend / Cloud** | Strictly prohibited in Phases 1–12. Zero DB, zero cloud storage, zero third-party telemetry. |
| **Cookie Budget** | Graphics, audio, and control settings only (never save games or world state). |
| **Simulation Coupling** | Core simulation modules under `src/engine/` and `src/systems/` must not import React. |
| **Type Safety** | TypeScript `strict: true` everywhere; no unvalidated `any` at module boundaries. |
| **Performance Target** | 60 FPS sustained on mid-range desktop GPU at `1920×1080`, physics step `< 4 ms`. |
| **Current Deliverable** | Documentation blueprint only under `/var/www/html/gtt/docs/`. |

---

## 7. Open Questions

| ID | Question | Impact | Owner / Target Phase |
| :--- | :--- | :--- | :--- |
| **OQ-01** | **Resolved:** Target Next.js static export (`output: 'export'`, `images: { unoptimized: true }`) for zero-server local playback and free static hosting (Cloudflare Pages, Vercel, GitHub Pages, Netlify). Avoid SSR, API routes, and Server Actions. | Deployment & headers | [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) / Phase 1 |
| **OQ-02** | Which audio synthesis/playback library should complement native Web Audio API (e.g., Howler.js vs lightweight custom Web Audio engine)? | Asset pipeline & bundle size | [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) / Phase 4–5 |
| **OQ-03** | Will Blender assets use `Meshopt` or `Draco` compression (or uncompressed low-poly GLBs during early phases)? | Initial load time & WASM decoder overhead | [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) / Phase 2 |
| **OQ-04** | Should Rapier 3D run on the main thread initially (simpler, zero serialization cost) and only move to a Web Worker if profiling shows step times exceeding `4 ms`? | Architecture complexity | [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) / Phase 12 |
| **OQ-05** | Exact safe-house / garage counts and initial starter mission chain count (currently targeted at 5–8 handcrafted sample missions). | Content scope | [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) / Phase 7 |

---

## 8. Cross-References

* Requirements & Browser Matrix: [01_REQUIREMENTS.md](./01_REQUIREMENTS.md)
* System Architecture & Core Diagrams: [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)
* Technology Stack & Alternatives: [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md)
* Planned Repository Layout: [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md)
* Architecture Decision Records: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
* Canonical TypeScript Contracts: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
* Development Roadmap (12 Phases): [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md)
