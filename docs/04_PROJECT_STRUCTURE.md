# 04 — Planned Project Structure

**Status:** Blueprint Tree (Do NOT create source files during the documentation phase)  
**Guiding Principle:** Enforce a strict boundary between the Next.js/React shell (`src/app/`, `src/components/`), headless simulation (`src/engine/`, `src/systems/`), local persistence (`src/storage/`), and networking abstraction (`src/network/`).

---

## 1. Planned Repository Directory Tree

```text
/var/www/html/gtt/
├── docs/                                # Architecture, specs & 12-phase blueprints (CURRENT DELIVERABLE)
│   ├── 00_PROJECT_OVERVIEW.md
│   ├── 01_REQUIREMENTS.md
│   ├── 02_SYSTEM_ARCHITECTURE.md
│   ├── 03_TECHNOLOGY_STACK.md
│   ├── 04_PROJECT_STRUCTURE.md
│   ├── 05_GAME_WORLD_DESIGN.md
│   ├── 06_GAMEPLAY_SYSTEMS.md
│   ├── 07_PLAYER_CONTROLLER.md
│   ├── 08_VEHICLE_SYSTEM.md
│   ├── 09_NPC_AND_TRAFFIC_AI.md
│   ├── 10_MISSION_SYSTEM.md
│   ├── 11_POLICE_AI_SYSTEM.md
│   ├── 12_UI_AND_HUD_DESIGN.md
│   ├── 13_LOCAL_STORAGE_ARCHITECTURE.md
│   ├── 14_MULTIPLAYER_FUTURE_ARCHITECTURE.md
│   ├── 15_PHYSICS_ARCHITECTURE.md
│   ├── 16_ASSET_PIPELINE.md
│   ├── 17_PERFORMANCE_OPTIMIZATION.md
│   ├── 18_SECURITY_AND_DATA_INTEGRITY.md
│   ├── 19_TESTING_STRATEGY.md
│   ├── 20_DEPLOYMENT_STRATEGY.md
│   ├── 21_DEVELOPMENT_ROADMAP.md
│   ├── 22_PHASE_ACCEPTANCE_CRITERIA.md
│   ├── 23_RISK_REGISTER.md
│   ├── 24_ARCHITECTURE_DECISIONS.md
│   ├── 25_API_AND_INTERFACE_CONTRACTS.md
│   └── phases/
│       ├── PHASE_01_FOUNDATION.md
│       ├── PHASE_02_CITY_ENVIRONMENT.md
│       ├── PHASE_03_PLAYER_CONTROLLER.md
│       ├── PHASE_04_VEHICLE_SYSTEM.md
│       ├── PHASE_05_GAME_UI_HUD.md
│       ├── PHASE_06_NPC_TRAFFIC.md
│       ├── PHASE_07_MISSION_SYSTEM.md
│       ├── PHASE_08_POLICE_SYSTEM.md
│       ├── PHASE_09_PLAYER_PROGRESSION.md
│       ├── PHASE_10_LOCAL_SAVE_SYSTEM.md
│       ├── PHASE_11_MULTIPLAYER_PREPARATION.md
│       └── PHASE_12_OPTIMIZATION.md
│
├── public/                              # Static assets served locally by Next.js
│   └── assets/
│       ├── manifests/                   # JSON manifests (chunks, vehicles, missions, assets)
│       │   ├── world_chunks.json        # 8x8 Solara Bay chunk metadata & district bounds
│       │   ├── asset_manifest.json      # GLB paths, tri counts, LODs, compression flags
│       │   ├── vehicles.json            # Car & motorcycle tuning specs
│       │   ├── items.json               # Inventory item definitions
│       │   └── missions/                # Data-driven JSON mission files
│       ├── models/                      # Exported low-poly GLB/GLTF files
│       │   ├── city/                    # Buildings, roads, props, landmarks, foliage
│       │   ├── vehicles/                # Cars, motorcycles, police cruisers
│       │   └── characters/              # Player avatar, pedestrians, officers
│       ├── textures/                    # Low-poly color palette atlases & decals
│       └── audio/                       # SFX, engine loops, ambient city loops, UI clicks
│
├── src/
│   ├── app/                             # Next.js App Router shell (thin wrapper only)
│   │   ├── layout.tsx                   # Root HTML layout, fonts, metadata
│   │   ├── globals.css                  # Tailwind directives & CSS variables
│   │   ├── page.tsx                     # Entry route mounting client GameViewport (ssr: false)
│   │   └── error.tsx                    # Top-level client error boundary
│   │
│   ├── components/                      # React UI & R3F presentation components
│   │   ├── canvas/                      # R3F scene components (consume refs, no game logic)
│   │   │   ├── GameCanvas.tsx           # R3F <Canvas>, WebGL2 options, context-loss guard
│   │   │   ├── WorldChunksView.tsx      # Mounts active chunk meshes & InstancedMesh batches
│   │   │   ├── PlayerView.tsx           # Syncs avatar GLB/animation to PlayerController state
│   │   │   ├── VehiclesView.tsx         # Syncs vehicle meshes, wheels & lights
│   │   │   ├── NpcAndTrafficView.tsx    # Instanced/pooled pedestrian & traffic meshes
│   │   │   ├── LightingRig.tsx          # Sun, hemisphere, fog & time-of-day transitions
│   │   │   └── DebugPhysicsOverlay.tsx  # Optional Rapier wireframe collider toggle
│   │   ├── hud/                         # HudModule React components (Zustand selectors only)
│   │   │   ├── HudRoot.tsx
│   │   │   ├── MinimapRadar.tsx
│   │   │   ├── VitalsBar.tsx            # Health, armor, stamina
│   │   │   ├── WantedStars.tsx
│   │   │   ├── CashAndXp.tsx
│   │   │   ├── ObjectiveTracker.tsx
│   │   │   ├── VehicleSpeedometer.tsx
│   │   │   ├── InteractionPrompt.tsx
│   │   │   └── NotificationToasts.tsx
│   │   └── screens/                     # Modal / full-screen React overlays
│   │       ├── TitleScreen.tsx
│   │       ├── LoadingScreen.tsx
│   │       ├── PauseMenu.tsx
│   │       ├── SettingsScreen.tsx
│   │       ├── SaveLoadScreen.tsx
│   │       ├── WorldMapScreen.tsx
│   │       ├── InventoryScreen.tsx
│   │       ├── MissionSummaryScreen.tsx
│   │       └── BustedWastedOverlay.tsx
│   │
│   ├── engine/                          # Headless core engine (NO React imports allowed)
│   │   ├── GameEngine.ts                # 60 Hz fixed-step orchestrator & module registry
│   │   ├── EventBus.ts                  # Typed pub/sub event emitter
│   │   ├── RenderingEngine.ts           # Bridge configuring renderer, presets & snapshot sync
│   │   ├── SceneManager.ts              # 8x8 chunk streaming, GLB cache, disposal queue
│   │   ├── PhysicsEngine.ts             # Rapier 3D WASM init, step, raycasts, collision groups
│   │   ├── InputManager.ts              # Keyboard, mouse, Pointer Lock -> IPlayerInput
│   │   ├── CameraController.ts          # Spring-arm collision, chase/orbit/look-back modes
│   │   └── TimeOfDay.ts                 # Sun angle, lighting presets & fog interpolation
│   │
│   ├── systems/                         # Headless gameplay & AI systems (NO React imports)
│   │   ├── player/
│   │   │   ├── PlayerController.ts      # Kinematic capsule controller & interaction rays
│   │   │   └── PlayerStateMachine.ts    # 11-state movement FSM
│   │   ├── vehicle/
│   │   │   ├── VehicleController.ts     # Raycast suspension, torque, steering, drift, damage
│   │   │   └── VehiclePool.ts           # Vehicle entity pooling & door exit safety checks
│   │   ├── ai/
│   │   │   ├── NpcAiSystem.ts           # Pedestrian nav-graph FSM & chunk pooling
│   │   │   ├── TrafficAiSystem.ts       # Lane splines, signals, right-of-way, avoidance
│   │   │   └── PoliceAiSystem.ts        # 5-star wanted level, LOS memory, pursuit FSM, roadblocks
│   │   ├── mission/
│   │   │   ├── MissionManager.ts        # Mission FSM, objective evaluator, rewards
│   │   │   └── MissionValidator.ts      # Runtime JSON mission schema validation
│   │   ├── inventory/
│   │   │   └── InventoryManager.ts      # Slots, items, garage & vehicle ownership
│   │   └── progression/
│   │       └── ProgressionManager.ts    # Cash, XP, levels, vitals, unlock tiers, respawn
│   │
│   ├── stores/                          # Zustand UI snapshot & settings stores
│   │   ├── useGameUiStore.ts            # Screen state (Title/HUD/Pause/etc.), toasts
│   │   ├── useHudStore.ts               # Throttled player/vehicle/mission/wanted snapshots
│   │   ├── useSettingsStore.ts          # Graphics, audio, controls (synced to Cookies)
│   │   └── usePrefsStore.ts             # UI prefs (synced to localStorage)
│   │
│   ├── storage/                         # Local-only persistence (NO DB, NO cloud)
│   │   ├── StorageService.ts            # Unified facade for Cookies, localStorage, IndexedDB
│   │   ├── CookieSettingsAdapter.ts     # Small settings only (< 4 KB budget)
│   │   ├── LocalPrefsAdapter.ts         # Simple UI prefs wrapper
│   │   ├── IndexedDbSaveAdapter.ts      # Versioned save slots, autosave, CRUD, reset
│   │   ├── SaveMigrations.ts            # Schema migration pipeline (v1 -> v2 -> ...)
│   │   └── SaveIntegrity.ts             # Schema validation & SHA-256 anti-corruption checksum
│   │
│   ├── network/                         # Future multiplayer seam (NO live sockets yet)
│   │   ├── LocalLoopbackNetwork.ts      # Zero-latency single-player IGameNetwork adapter
│   │   └── NetworkFactory.ts            # Selects adapter (always LocalLoopback in v1)
│   │
│   ├── types/                           # Canonical shared TypeScript contracts
│   │   ├── engine.ts                    # EngineLifecycle, Vec3, Quat, ChunkCoord
│   │   ├── modules.ts                   # Interfaces for all 17 Modular Monolith modules
│   │   ├── entities.ts                  # Player, Vehicle, NPC, Police, Prop types
│   │   ├── missions.ts                  # Mission definitions, objectives, FSM states
│   │   ├── storage.ts                   # Settings, UIPrefs, SaveGameData, slot metadata
│   │   ├── network.ts                   # IGameNetwork, IPlayerState, IVehicleState, IWorldState, IGameEvent, IPlayerInput
│   │   └── events.ts                    # Typed EventBus event map
│   │
│   └── lib/                             # Pure shared utilities (math, logger, constants)
│       ├── constants.ts                 # FIXED_DT, CHUNK_SIZE, WORLD_GRID, budgets
│       ├── math.ts                      # Clamping, lerp, yaw/pitch, chunk coordinate math
│       └── logger.ts                    # Structured client logger with debug gating
│
├── tests/
│   ├── unit/                            # Vitest unit tests (pure TS, FSMs, math, storage)
│   ├── integration/                     # Vitest integration (GameEngine + Rapier + fake-indexeddb)
│   └── e2e/                             # Playwright desktop browser E2E & WebGL smoke tests
│
├── next.config.ts                       # (Planned) Next.js config & security/cache headers
├── tsconfig.json                        # (Planned) TypeScript strict config & @/* path alias
├── eslint.config.mjs                    # (Planned) ESLint architectural boundary rules
├── vitest.config.ts                     # (Planned) Vitest config
├── playwright.config.ts                 # (Planned) Playwright localhost config
└── package.json                         # (Planned) Scripts & pinned dependencies
```

---

## 2. Dependency Boundary Rules

Enforced by ESLint `no-restricted-imports` once scaffolded:

| Source Folder | May Import From | Must **NOT** Import From |
| :--- | :--- | :--- |
| `src/types/`, `src/lib/` | Nothing (leaf modules) | `engine/`, `systems/`, `components/`, `stores/`, `react` |
| `src/storage/` | `types/`, `lib/` | `engine/`, `systems/`, `components/`, `react` |
| `src/network/` | `types/`, `lib/` | `components/`, `stores/`, `react`, `colyseus.js` (Phases 1–12) |
| `src/engine/`, `src/systems/` | `types/`, `lib/`, `storage/`, `network/` | `react`, `react-dom`, `@react-three/*`, `components/`, `app/` |
| `src/stores/` | `types/`, `lib/`, `storage/` | `components/`, `app/` |
| `src/components/canvas/` | `engine/`, `systems/`, `stores/`, `types/`, `three`, `@react-three/*` | Direct IndexedDB/Cookie writes (go via `StorageService`/actions) |
| `src/components/hud/`, `src/components/screens/` | `stores/`, `types/`, `lib/` | Direct `PhysicsEngine`, `SceneManager`, or Rapier imports |
| `src/app/` | `components/`, `stores/`, `lib/` | Direct Rapier or low-level simulation loops |

---

## 3. Cross-References

* System Architecture: [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)
* Canonical Contracts: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
* Asset Pipeline: [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md)
* Testing Strategy: [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md)
* Foundation Phase Blueprint: [phases/PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md)
