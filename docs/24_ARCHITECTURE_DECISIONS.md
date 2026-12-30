# 24 — Architecture Decision Records (ADRs)

All foundational technical decisions for *Solara Bay* are captured here in standard ADR format (**Context, Decision, Alternatives, Advantages, Disadvantages, Consequences**).

| ADR ID | Title | Status |
| :--- | :--- | :---: |
| **ADR-001** | Next.js App Router as Application Shell | Accepted |
| **ADR-002** | React Three Fiber (R3F) + Drei for 3D Rendering | Accepted |
| **ADR-003** | Rapier 3D (WASM) for Physics Simulation | Accepted |
| **ADR-004** | Zustand for UI Snapshot & Settings State | Accepted |
| **ADR-005** | IndexedDB for Local Persistent Game Saves | Accepted |
| **ADR-006** | Browser Cookies Restricted to Small Settings Only | Accepted |
| **ADR-007** | Modular Monolith Architecture (17 Modules) | Accepted |
| **ADR-008** | Strict Separation of Rendering and Gameplay Logic | Accepted |
| **ADR-009** | Colyseus + WebSockets for Future Multiplayer Only | Accepted |
| **ADR-010** | Low-Poly Visual Style & Palette/Atlas Pipeline | Accepted |
| **ADR-011** | Chunk-Based City Loading (`8 × 8` Grid, `200 m` Chunks) | Accepted |

---

## ADR-001: Next.js App Router as Application Shell

* **Context:** *Solara Bay* needs a modern TypeScript web application shell capable of serving static assets, configuring security/cache headers, supporting React UI overlays, and running cleanly on `localhost`.
* **Decision:** Use **Next.js (App Router)** with `ssr: false` dynamic import for the WebGL/WASM game viewport component.
* **Alternatives:** Vite SPA; Remix; bare Webpack/esbuild setup.
* **Advantages:** Mature TypeScript & ESLint integration; built-in header configuration (`CSP`, cache headers, optional `COOP`/`COEP`); clean routing structure if future companion pages (e.g., server browser) are ever added.
* **Disadvantages:** Slightly heavier framework surface area than a pure Vite SPA; requires care to keep WebGL/Rapier WASM strictly client-side.
* **Consequences:** All 3D/physics modules must reside behind `'use client'` boundaries; SSR must never evaluate `window`, `document`, `WebGL2`, or `IndexedDB`.

---

## ADR-002: React Three Fiber (R3F) + Drei for 3D Rendering

* **Context:** The rendering layer wraps Three.js WebGL2 inside a React/Next.js application and requires reliable lifecycle cleanup, declarative lighting/scene hierarchy, and convenient GLTF/camera helpers.
* **Decision:** Use **React Three Fiber (R3F)** and **`@react-three/drei`** on top of **Three.js**.
* **Alternatives:** Raw imperative Three.js class managing its own canvas DOM; Babylon.js.
* **Advantages:** Declarative mount/unmount lifecycle reduces leaked canvases and event listeners; `useFrame` enables direct mutable ref updates without React re-renders; Drei provides well-tested `useGLTF`, `Environment`, and profiling helpers.
* **Disadvantages:** Misuse (e.g., calling `setState` inside `useFrame`) can tank frame rates; slight abstraction layer over raw Three.js internals.
* **Consequences:** Enforce strict review rules prohibiting React state updates inside `useFrame` and keep simulation logic outside R3F components (see ADR-008).

---

## ADR-003: Rapier 3D (WASM) for Physics Simulation

* **Context:** An open-world game with kinematic on-foot traversal, sloped terrain, raycast vehicle suspension, pedestrian/traffic collisions, and chunk collider streaming needs high-throughput, deterministic rigid-body physics.
* **Decision:** Adopt **Rapier 3D** (`@dimforge/rapier3d-compat`) running at a fixed `60 Hz` timestep (`dt = 1/60 s`, max accumulator clamp `0.05 s`).
* **Alternatives:** Cannon-es (pure JS); Ammo.js (Bullet Emscripten port); Jolt Physics WASM.
* **Advantages:** Rust/WASM performance; built-in kinematic character controller; collision-group bitmasks; CCD support; clean TypeScript bindings; much smaller and more ergonomic than Ammo.js.
* **Disadvantages:** Asynchronous WASM initialization required before physics starts; Next.js bundler requires client-only loading / compat package configuration.
* **Consequences:** `PhysicsEngine.init()` is async during boot; all Rapier handles remain encapsulated inside `PhysicsEngine` and never leak into React or `Zustand`.

---

## ADR-004: Zustand for UI Snapshot & Settings State

* **Context:** Menus, HUD overlays, settings, and inventory screens need reactive state updates from the game engine without causing 60 FPS re-render storms or heavy Redux boilerplate.
* **Decision:** Use **Zustand** for low-frequency UI snapshots, game screen state, settings, and UI preferences.
* **Alternatives:** Redux Toolkit; React Context + `useReducer`; Jotai.
* **Advantages:** Minimal bundle (~1 KB gzipped); selector-based subscriptions isolate HUD widget updates; `getState()` enables transient reads outside React (e.g., in `GameEngine` or `useFrame`).
* **Disadvantages:** Unstructured stores can grow messy without clear slice ownership.
* **Consequences:** Partition into focused stores (`useGameUiStore`, `useHudStore`, `useSettingsStore`, `usePrefsStore`). High-frequency 3D transforms are **never** stored in Zustand.

---

## ADR-005: IndexedDB for Local Persistent Game Saves

* **Context:** *Solara Bay* must persist full open-world save slots (position/rotation, vitals, inventory, vehicle ownership, mission progress, world flags) locally with **zero database** and **zero cloud**.
* **Decision:** Store all game save data in **`IndexedDB`** via `StorageService` with schema versioning, migrations (`v1 → v2`), integrity checksums, autosave, manual slots, and JSON export/import.
* **Alternatives:** Cookies (4 KB cap — impossible); `localStorage` (~5 MB cap, synchronous main-thread blocking); SQLite WASM/OPFS (unnecessary complexity).
* **Advantages:** Large asynchronous storage capacity (tens to hundreds of MB); structured object stores and indexes; transactional writes minimize partial-save corruption; testable via `fake-indexeddb`.
* **Disadvantages:** Asynchronous API adds slightly more code than `localStorage`; unavailable or restricted in some private-browsing modes (requires fallback warning).
* **Consequences:** All save/load operations are async, validated on read, and protected with error handling for `QuotaExceededError` and corrupt payloads.

---

## ADR-006: Browser Cookies Restricted to Small Settings Only

* **Context:** The project uses browser Cookies alongside `localStorage` and `IndexedDB`. Misusing cookies for game saves causes severe limits and request overhead.
* **Decision:** Restrict **Cookies** strictly to small user settings (**graphics, audio, and controls**), keeping total cookie payload well under `4 KB`. Use `localStorage` for simple UI prefs and `IndexedDB` for all game saves.
* **Alternatives:** Storing everything in `localStorage`; storing saves in cookies.
* **Advantages:** Zero HTTP header bloat on localhost asset requests; instant synchronous access for initial settings (e.g., volume/quality preset before canvas mount); clear separation of concerns.
* **Disadvantages:** Requires managing three local storage mechanisms behind one `StorageService` facade.
* **Consequences:** Automated checks/tests must verify no save slot or world-state fields are ever written to `document.cookie`.

---

## ADR-007: Modular Monolith Architecture (17 Modules)

* **Context:** A solo or small browser-game project benefits from clear boundaries without the operational overhead of microservices or multi-package monorepos during early development.
* **Decision:** Architect *Solara Bay* as a **Modular Monolith** inside one Next.js repository with **17 explicitly bounded TypeScript modules** communicating via `GameEngine` direct ticks, a typed `EventBus`, and throttled `Zustand` snapshots.
* **Alternatives:** Micro-frontends; tightly coupled monolithic R3F scene component; ECS framework from scratch (e.g., bitECS) before gameplay exists.
* **Advantages:** Simple refactoring, strong TypeScript type checking across boundaries, fast local builds, and clean extraction seams (e.g., moving `IGameNetwork` to Colyseus later).
* **Disadvantages:** Requires discipline (enforced via ESLint) to prevent circular dependencies or layer leakage.
* **Consequences:** All module interfaces are locked in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) and enforced by ESLint import rules.

---

## ADR-008: Strict Separation of Rendering and Gameplay Logic

* **Context:** Tightly coupling physics, AI, and mission state inside React components or R3F `useFrame` callbacks makes unit testing impossible and causes fragile re-render bugs.
* **Decision:** Keep all simulation, AI, physics, mission, progression, and persistence logic in headless TypeScript modules (`src/engine/`, `src/systems/`, `src/storage/`, `src/network/`) that **never import React, R3F, or DOM rendering helpers**.
* **Alternatives:** Putting gameplay loops directly in R3F scene components; storing world entities in React state.
* **Advantages:** Entire simulation core can be unit/integration tested in Node/Vitest; deterministic `60 Hz` tick; trivial to reuse simulation logic inside a future authoritative multiplayer server.
* **Disadvantages:** Requires a thin projection layer (`useFrame` ref sync + `HudSnapshotProducer`) between engine and UI.
* **Consequences:** `src/components/` strictly consumes engine state and emits user intent commands; never mutates simulation state directly.

---

## ADR-009: Colyseus + WebSockets for Future Multiplayer Only

* **Context:** The vision includes optional future multiplayer without compromising the zero-backend, localhost-only single-player roadmap (Phases 1–12).
* **Decision:** Target **Colyseus + WebSockets** as the future authoritative server stack. During Phases 1–12, implement **only** the `IGameNetwork` contract and `LocalLoopbackNetwork` adapter — **no live server, no WebSockets, no Colyseus package installed**.
* **Alternatives:** Socket.IO; raw WebRTC peer-to-peer; implementing live multiplayer immediately in Phase 1.
* **Advantages:** TypeScript-native room/schema delta sync aligns well with our TS simulation; zero single-player schedule risk; future server can reuse headless `src/systems/` contracts.
* **Disadvantages:** Deferred validation of real network latency/reconciliation until post-Phase 12.
* **Consequences:** Every player input and networked entity state flows through `IPlayerInput`, `IPlayerState`, `IVehicleState`, `IWorldState`, and `IGameEvent` contracts from Phase 11 onward.

---

## ADR-010: Low-Poly Visual Style & Palette/Atlas Pipeline

* **Context:** Open-world web games are tightly bounded by WebGL2 draw calls, GPU texture RAM, initial download size, and solo/small-team asset production bandwidth.
* **Decision:** Commit to a stylized **low-poly** visual identity with flat/faceted shading, shared color-palette atlases, aggressive `InstancedMesh` batching, and Blender → GLB export budgets.
* **Alternatives:** Realistic PBR textures (4K albedo/normal/roughness maps); voxel blocks.
* **Advantages:** Dramatic reduction in texture memory and asset creation time; consistent 60 FPS target on mid-range desktop GPUs; strong daylight silhouette readability suited to **Solara Bay**.
* **Disadvantages:** Relies heavily on lighting, color harmony, and silhouette quality rather than texture detail to look polished.
* **Consequences:** Asset pipeline specs in [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) enforce strict triangle and material limits per asset class.

---

## ADR-011: Chunk-Based City Loading (`8 × 8` Grid, `200 m` Chunks)

* **Context:** Loading all geometry, props, AI nav graphs, and physics colliders for a `1.6 km × 1.6 km` city simultaneously spikes initial load time, memory, and Rapier broad-phase cost.
* **Decision:** Partition **Solara Bay** into an **`8 × 8` grid of `200 m × 200 m` chunks** (`64` chunks total) with distance-based streaming rings (**Active Physics/AI**, **Visual Only**, and **Unloaded**).
* **Alternatives:** Single monolithic city GLB; smaller `50 m` chunks (excessive boundary thrashing); infinite procedural generation.
* **Advantages:** Bounded active collider and entity count; smooth driving transitions with budgeted `1 chunk/frame` commit; maps naturally to future multiplayer Area-of-Interest (AOI) filtering.
* **Disadvantages:** Requires careful seam alignment across chunk borders (roads, sidewalks, nav-graph links) and deterministic unload/disposal cleanup.
* **Consequences:** Chunk coordinates (`cx`, `cz`) are canonical keys across `SceneManager`, `PhysicsEngine`, `NpcAiSystem`, `TrafficAiSystem`, and future `ColyseusNetwork` AOI sync.

---

## Cross-References

* System Architecture: [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)
* Technology Stack: [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md)
* Canonical Contracts: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
* Local Storage: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
* Future Multiplayer: [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)
