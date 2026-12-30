# Phase 01 — Foundation

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 1 of 12 · **Priority:** Critical (P0) · **Complexity:** Medium · **Estimated Effort:** 4–6 dev days (mid: 5)  
**Milestone Gate:** M1 — Playable Vertical Slice (entry phase)  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 01 establishes the runnable engineering foundation for *Solara Bay* on `http://127.0.0.1:3000` with zero cloud services, zero backend databases, and strict separation between the Next.js/React shell and the headless game simulation. At the end of this phase, the application boots a client-only React Three Fiber (`<Canvas>`) scene backed by an initialized Rapier 3D WASM physics world, a deterministic `60 Hz` fixed-timestep `GameEngine` orchestrator, a typed `EventBus`, a clean `InputManager`, a stub `LocalLoopbackNetwork` adapter, and a minimal debug overlay over an empty flat test plane.

Every subsequent phase (city streaming, player capsule, raycast vehicles, HUD, AI, missions, police, progression, local saves, multiplayer prep, and optimization) builds directly on the module boundaries, TypeScript strict contracts, and test harness established here.

**Related Docs:** [02_SYSTEM_ARCHITECTURE.md](../02_SYSTEM_ARCHITECTURE.md) · [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md) · [04_PROJECT_STRUCTURE.md](../04_PROJECT_STRUCTURE.md) · [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md) · [19_TESTING_STRATEGY.md](../19_TESTING_STRATEGY.md) · [20_DEPLOYMENT_STRATEGY.md](../20_DEPLOYMENT_STRATEGY.md) · [24_ARCHITECTURE_DECISIONS.md](../24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) · Next: [PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md)

---

## 2. Objectives

1. Scaffold a Next.js App Router + React + TypeScript (`strict: true`) + Tailwind CSS project wired to run exclusively on localhost.
2. Enforce ESLint architectural import boundaries separating `src/engine/` and `src/systems/` (headless) from `src/components/` and `src/app/` (UI shell).
3. Implement the core engine skeleton: `GameEngine` (60 Hz fixed-timestep loop with `0.05 s` delta clamp), `EventBus`, `RenderingEngine`, `PhysicsEngine` (client-only Rapier WASM via `@dimforge/rapier3d-compat`), `InputManager`, and a minimal `SceneManager` stub holding a flat test plane collider + mesh.
4. Establish `src/types/` canonical shared contracts matching [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) and stub `LocalLoopbackNetwork` behind `IGameNetwork`.
5. Configure Vitest (unit + headless integration), Playwright (localhost Chromium WebGL smoke), `tsc --noEmit`, and ESLint so every phase inherits working quality gates.
6. Confirm clean HMR teardown (no duplicate canvases, no leaked `RAPIER.World` WASM allocations) and zero SSR/hydration errors in static export (`next build` -> serve `out/`).

---

## 3. Scope

### In-Scope
- Next.js App Router thin shell (`src/app/layout.tsx`, `page.tsx`, `globals.css`, `error.tsx`) with client-only dynamic import (`ssr: false`) for `GameViewport`.
- Strict TypeScript config (`tsconfig.json`), ESLint boundary rules (`eslint.config.mjs`), Tailwind CSS setup, `next.config.ts` localhost security headers.
- Core modules: `GameEngine`, `EventBus`, `RenderingEngine`, `PhysicsEngine`, `InputManager`, minimal `SceneManager` (flat ground plane + unit cube test object).
- Shared contracts in `src/types/` (`engine.ts`, `modules.ts`, `entities.ts`, `events.ts`, `network.ts`, `storage.ts`, `missions.ts`) and pure utilities in `src/lib/` (`constants.ts`, `math.ts`, `logger.ts`).
- Minimal `useGameUiStore` and `DebugOverlay` displaying FPS, physics tick count, accumulator ms, and lifecycle state.
- Unit, headless integration, and Playwright WebGL boot smoke tests.
- `LocalLoopbackNetwork` stub implementing `IGameNetwork` (no live networking).

### Out-of-Scope
- *Solara Bay* 8×8 city chunk geometry, districts, roads, or Blender GLB models ([PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md)).
- Player kinematic capsule controller or spring-arm camera ([PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md)).
- Vehicles, suspension, or traffic ([PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md), [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)).
- Full HUD, minimap, Pause/Settings/Save screens ([PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md)).
- IndexedDB save games or cookie persistence logic ([PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)).
- Any live WebSocket server, Colyseus package, backend API route, database, or cloud SDK.

---

## 4. Features

- **Client-Only Boot Pipeline:** Dynamic non-SSR mount guards both WebGL2 and Rapier WASM initialization during Next.js App Router rendering.
- **Deterministic 60 Hz Loop:** Fixed timestep (`FIXED_DT = 1 / 60 s`) with `MAX_FRAME_DELTA = 0.05 s` and `MAX_STEPS_PER_FRAME = 3` spiral-of-death guard plus interpolation `alpha`.
- **Typed EventBus:** Synchronous, strongly-typed pub/sub bus (`IGameEventMap`) with unsubscribe functions and debug logging gate.
- **Headless Rapier Physics:** `PhysicsEngine` initializes `@dimforge/rapier3d-compat`, creates `RAPIER.World({ x: 0, y: -9.81, z: 0 })`, exposes collision bitmasks (`0x0001`–`0x0080`), spawns a `200 m × 200 m` static ground plane, and frees WASM memory on `dispose()`.
- **Input Sampling:** `InputManager` tracks keyboard (`WASD`, `Space`, `Shift`, `C`, `E`, `F`, `Esc`, `P`) and pointer-lock mouse deltas, emitting immutable `IPlayerInput` snapshots with monotonic `seq`.
- **Minimal Test Scene:** R3F `<Canvas>` renders a lit flat grid plane, origin axis helper, sky background color, and a falling dynamic test box proving physics-to-render sync.
- **WebGL Context-Loss Guard:** Listens for `webglcontextlost` / `webglcontextrestored`, emits `render:context_lost`, and displays a non-crashing recovery notice.
- **Lightweight Debug Readout:** Toggleable dev panel (`F3`) reading engine stats via throttled `4 Hz` polling (zero 60 FPS React re-renders).

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P1-FR-01** | App loads at `http://127.0.0.1:3000/` (served from static `out/`) with zero SSR/hydration warnings and transitions engine state `booting -> loading -> running`. | Playwright + static `out/` console check |
| **P1-FR-02** | `GameEngine.tick(rawDeltaSec)` clamps `rawDeltaSec` to `[0, 0.05]`, advances fixed steps at `1/60 s`, caps steps at `3` per frame, and outputs interpolation `alpha ∈ [0, 1)`. | Vitest unit test |
| **P1-FR-03** | `EventBus.emit(type, payload)` invokes registered listeners synchronously in registration order; calling returned unsubscribe removes only that listener. | Vitest unit test |
| **P1-FR-04** | `PhysicsEngine.init()` loads Rapier WASM once (idempotent); `step(dt)` advances `RAPIER.World`; `dispose()` invokes `world.free()` and clears all handle maps. | Headless Vitest integration test |
| **P1-FR-05** | Test box spawned at `(0, 5, 0)` falls under `-9.81 m/s²` and comes to rest on the static ground plane at `y = 0.5` (unit cube half-height `0.5 m`). | Headless Vitest integration test |
| **P1-FR-06** | `InputManager.consumeInput()` returns normalized `IPlayerInput`, increments `seq`, resets transient look deltas, and ignores key auto-repeat for edge-triggered actions. | Vitest unit test (jsdom) |
| **P1-FR-07** | Pressing `F3` toggles the debug overlay showing FPS, frame time ms, physics step ms, tick count, and Rapier active body count. | Manual + Playwright check |
| **P1-FR-08** | React/Next.js build succeeds with zero `window`/`document`/`WebGLRenderingContext` references evaluated during SSR. | `next build` |
| **P1-FR-09** | Zero outbound HTTP/WebSocket requests occur outside `127.0.0.1:3000` during boot and idle runtime. | Playwright network assertion |

---

## 6. Technical Requirements

- **Runtime:** Node.js LTS (`>= 20.x`), npm, modern desktop browser with WebGL2 + WebAssembly (Chrome/Edge latest, Firefox spot check).
- **TypeScript:** `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, path alias `@/* -> ./src/*`, zero `any` in engine/types.
- **Coordinate Standard:** Right-handed, **Y-up**, **`-Z` forward**, `1.0 unit = 1.0 m`, mass in `kg`, time in `s`.
- **Physics Import:** Use `@dimforge/rapier3d-compat` loaded via dynamic `await import('@dimforge/rapier3d-compat')` inside `PhysicsEngine.init()` so Next.js SSR never executes WASM loader code at build time.
- **HMR Safety:** `GameEngine.dispose()` must be called from the R3F/viewport cleanup effect; double-invoke in React Strict Mode must initialize cleanly without orphaned RAF loops or duplicate canvases.
- **Security Headers (localhost):** Configure `next.config.ts` with CSP allowing `'self'` + `'wasm-unsafe-eval'` (required for WebAssembly compilation) and blocking external origins (`connect-src 'self'`).
- **No Cloud / No DB:** No API routes that call external hosts, no analytics scripts, no database drivers, no Colyseus packages.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    NextPage["src/app/page.tsx (SSR Shell)"] -->|dynamic ssr:false| Viewport["GameViewport (Client Boundary)"]
    Viewport --> Canvas["GameCanvas (R3F WebGL2)"]
    Viewport --> Debug["DebugOverlay (F3, 4 Hz Poll)"]
    Canvas --> Bridge["EngineBootstrap (useEffect / useFrame)"]
    Bridge --> Engine["GameEngine (60 Hz Fixed Loop)"]
    Engine --> Bus["EventBus (Typed Pub/Sub)"]
    Engine --> Input["InputManager (Keyboard / Pointer)"]
    Engine --> Physics["PhysicsEngine (Rapier 3D WASM)"]
    Engine --> Scene["SceneManager (Minimal Plane Stub)"]
    Engine --> Render["RenderingEngine (Snapshot Bridge)"]
    Engine --> Net["LocalLoopbackNetwork (IGameNetwork Stub)"]
    Render -.->|Transient Read| Canvas
    Engine -.->|Lifecycle Events| UIStore["useGameUiStore (Zustand)"]
    UIStore --> Debug
```

### Boot Sequence
1. Next.js renders `page.tsx` with an empty loading placeholder.
2. `GameViewport` mounts client-side and instantiates `GameEngine` once (guarded against Strict Mode double-mount).
3. `GameEngine.boot()` sequentially initializes `EventBus` → `PhysicsEngine.init()` (WASM) → `SceneManager` (test plane + dynamic box) → `InputManager` → `LocalLoopbackNetwork.connect()` → transitions lifecycle to `'running'`.
4. `EngineBootstrap`'s `useFrame` feeds clamped frame delta to `GameEngine.update(delta)` and syncs the test box mesh transform from `RenderingEngine` refs—**never** calling React `setState` per frame.

---

## 8. Module Dependencies

| Module (from 17-Module Roster) | Status in Phase 01 | Direct Dependencies |
| :--- | :--- | :--- |
| `GameEngine` | **Full Core Loop** | `EventBus`, `PhysicsEngine`, `SceneManager`, `RenderingEngine`, `InputManager`, `IGameNetwork` |
| `EventBus` | **Full** | `src/types/events.ts` |
| `PhysicsEngine` | **Full Core + Bitmasks** | `@dimforge/rapier3d-compat`, `src/lib/constants.ts` |
| `RenderingEngine` | **Minimal Bridge** | `three`, `SceneManager`, `EventBus` |
| `SceneManager` | **Stub (Flat Plane)** | `PhysicsEngine`, `EventBus` |
| `InputManager` | **Full Core Sampling** | `src/types/network.ts` (`IPlayerInput`) |
| `IGameNetwork` (`LocalLoopbackNetwork`) | **Stub Loopback** | `src/types/network.ts`, `EventBus` |
| Remaining 10 modules | Deferred to Phases 03–10 | Interfaces declared in `src/types/modules.ts` only |

---

## 9. Expected Folder Structure

```text
/var/www/html/gtt/
├── next.config.ts
├── tsconfig.json
├── eslint.config.mjs
├── vitest.config.ts
├── playwright.config.ts
├── package.json
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── page.tsx
│   │   └── error.tsx
│   ├── components/
│   │   ├── canvas/
│   │   │   ├── GameViewport.tsx
│   │   │   ├── GameCanvas.tsx
│   │   │   ├── EngineBootstrap.tsx
│   │   │   └── TestPlaneScene.tsx
│   │   └── hud/
│   │       └── DebugOverlay.tsx
│   ├── engine/
│   │   ├── GameEngine.ts
│   │   ├── EventBus.ts
│   │   ├── RenderingEngine.ts
│   │   ├── SceneManager.ts
│   │   ├── PhysicsEngine.ts
│   │   └── InputManager.ts
│   ├── network/
│   │   ├── LocalLoopbackNetwork.ts
│   │   └── NetworkFactory.ts
│   ├── stores/
│   │   └── useGameUiStore.ts
│   ├── types/
│   │   ├── engine.ts
│   │   ├── modules.ts
│   │   ├── entities.ts
│   │   ├── missions.ts
│   │   ├── storage.ts
│   │   ├── network.ts
│   │   └── events.ts
│   └── lib/
│       ├── constants.ts
│       ├── math.ts
│       └── logger.ts
└── tests/
    ├── unit/
    │   ├── GameEngine.test.ts
    │   ├── EventBus.test.ts
    │   └── InputManager.test.ts
    ├── integration/
    │   └── PhysicsEngine.test.ts
    └── e2e/
        └── boot-smoke.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

| Category | File Path | Purpose |
| :--- | :--- | :--- |
| Config | `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts` | Project tooling, strict TS, boundary lint rules, CSP headers, test runners |
| App Shell | `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/error.tsx` | Thin Next.js App Router entry and Tailwind setup |
| Types & Lib | `src/types/{engine,modules,entities,missions,storage,network,events}.ts`, `src/lib/{constants,math,logger}.ts` | Canonical contracts mirroring doc 25, world/physics constants, helpers |
| Engine | `src/engine/{GameEngine,EventBus,RenderingEngine,SceneManager,PhysicsEngine,InputManager}.ts` | Headless simulation loop, Rapier wrapper, input sampling |
| Network Stub | `src/network/{LocalLoopbackNetwork,NetworkFactory}.ts` | Offline zero-latency `IGameNetwork` stub |
| Stores & UI | `src/stores/useGameUiStore.ts`, `src/components/canvas/{GameViewport,GameCanvas,EngineBootstrap,TestPlaneScene}.tsx`, `src/components/hud/DebugOverlay.tsx` | Client WebGL2 viewport, test plane, F3 telemetry overlay |
| Tests | `tests/unit/{GameEngine,EventBus,InputManager}.test.ts`, `tests/integration/PhysicsEngine.test.ts`, `tests/e2e/boot-smoke.spec.ts` | Unit, headless Rapier, and Playwright boot verification |

---

## 11. Files Expected to Be Modified

- `README.md` — Add brief localhost setup/run/test commands once scaffolding lands (no cloud instructions).
- `.gitignore` — Ensure `node_modules/`, `.next/`, `test-results/`, `playwright-report/`, and `.env*.local` are ignored.

---

## 12. TypeScript Interfaces and Data Contracts

All core contracts live in `src/types/` and mirror [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md). Key Phase 01 constants and interfaces:

```ts
// src/lib/constants.ts
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DELTA = 0.05;
export const MAX_STEPS_PER_FRAME = 3;
export const WORLD_SIZE_M = 1600;
export const CHUNK_SIZE_M = 200;
export const WORLD_GRID_COUNT = 8; // 8x8 chunks

export const COLLISION_LAYER = {
  STATIC_WORLD: 0x0001,
  PLAYER: 0x0002,
  VEHICLE: 0x0004,
  NPC: 0x0008,
  POLICE: 0x0010,
  TRIGGER: 0x0020,
  PROJECTILE: 0x0040,
  WHEEL_RAY: 0x0080,
} as const;

export const packCollisionGroups = (membership: number, filter: number): number =>
  ((membership & 0xffff) << 16) | (filter & 0xffff);
```

```ts
// src/types/engine.ts (excerpt)
export interface EngineMetrics {
  fps: number;
  frameTimeMs: number;
  physicsStepMs: number;
  tickCount: number;
  accumulatorMs: number;
  activeBodyCount: number;
  activeColliderCount: number;
}

export interface IGameModule {
  readonly name: string;
  init?(): Promise<void> | void;
  fixedUpdate?(dt: number): void;
  dispose?(): void;
}
```

---

## 13. Component Responsibilities

- **`GameEngine`:** Owns lifecycle FSM (`booting -> loading -> running -> paused -> disposed`), fixed-timestep accumulator, module tick ordering, and graceful `dispose()`.
- **`EventBus`:** Decouples cross-module notifications without direct circular references.
- **`PhysicsEngine`:** Exclusively owns `RAPIER` module instance, `RAPIER.World`, collision group helpers, body/collider handle registries, and WASM teardown.
- **`RenderingEngine`:** Stores frame interpolation `alpha` and non-React transform refs queried by R3F `useFrame`.
- **`SceneManager`:** In Phase 01, spawns and removes the `200 m × 200 m` static ground plane and single dynamic test cube; expands to 8×8 chunk streaming in Phase 02.
- **`InputManager`:** Attaches/detaches DOM keyboard and pointer listeners cleanly, manages Pointer Lock requests on canvas click, and emits immutable `IPlayerInput`.
- **`GameViewport` / `GameCanvas`:** Client-only boundary configuring WebGL2 (`antialias`, `powerPreference: 'high-performance'`, DPR cap `<= 2`), error boundary, and context-loss handling.
- **`DebugOverlay`:** Passive read-only telemetry panel polled at `4 Hz`; hidden by default unless toggled with `F3`.

---

## 14. Implementation Sequence

1. Initialize `package.json`, `tsconfig.json`, `next.config.ts` (`output: "export"`, `images: { unoptimized: true }`, optional `NEXT_PUBLIC_BASE_PATH` support), Tailwind CSS, and `.gitignore`.
2. Configure `eslint.config.mjs` with `no-restricted-imports` enforcing the boundary table from [04_PROJECT_STRUCTURE.md](../04_PROJECT_STRUCTURE.md).
3. Create `src/lib/constants.ts`, `math.ts`, `logger.ts`, and all canonical type files under `src/types/`.
4. Implement `EventBus.ts` and write `tests/unit/EventBus.test.ts`.
5. Implement `PhysicsEngine.ts` with dynamic `@dimforge/rapier3d-compat` init and disposal; write `tests/integration/PhysicsEngine.test.ts` (falling box rest check).
6. Implement `InputManager.ts`, `LocalLoopbackNetwork.ts`, `NetworkFactory.ts`, `SceneManager.ts` (plane stub), `RenderingEngine.ts`, and `GameEngine.ts`; write unit tests for `GameEngine` and `InputManager`.
7. Build `src/app/` shell, `useGameUiStore.ts`, `GameViewport.tsx`, `GameCanvas.tsx`, `EngineBootstrap.tsx`, `TestPlaneScene.tsx`, and `DebugOverlay.tsx`.
8. Configure `vitest.config.ts` and `playwright.config.ts`; add `tests/e2e/boot-smoke.spec.ts` (verifying canvas mount, zero console errors, zero external requests).
9. Run `tsc --noEmit`, `eslint . --max-warnings=0`, `vitest run`, `next build` (emits static `out/`), and Playwright smoke against static `out/` served on `127.0.0.1:3000`.

---

## 15. Third-Party Packages Required

| Package | Role | Notes |
| :--- | :--- | :--- |
| `next`, `react`, `react-dom` | App Router UI shell | Pin current compatible LTS versions |
| `typescript` | Strict type checking | `strict: true` |
| `tailwindcss`, `@tailwindcss/postcss` | Utility styling | Minimal HUD/overlay styling |
| `three`, `@types/three` | 3D rendering core | Single pinned version to avoid R3F mismatch |
| `@react-three/fiber` | React renderer for Three.js | Match React major version |
| `@react-three/drei` | Helpers (Stats/grid/lights) | Lightweight helpers only |
| `@dimforge/rapier3d-compat` | Rapier 3D WASM physics | Self-contained WASM compat build for Next.js |
| `zustand` | Lightweight UI/snapshot store | No Redux boilerplate |
| `vitest`, `@vitest/coverage-v8`, `jsdom` | Unit & integration tests | Headless engine/physics tests |
| `@playwright/test` | Localhost E2E & WebGL smoke | Chromium desktop target |
| `eslint`, `eslint-config-next`, `@typescript-eslint/*` | Lint & import boundary checks | Enforce zero React imports in `src/engine/` |

---

## 16. Testing Strategy

- **Static Checks:** `tsc --noEmit` (0 errors) and `eslint . --max-warnings=0` (confirms zero React imports inside `src/engine/` and `src/systems/`).
- **Vitest Unit Tests:**
  - `GameEngine.test.ts`: Fixed timestep accuracy across variable frame deltas (`16.6 ms`, `8.3 ms`, `100 ms` clamped to `50 ms`, `0 ms`), step cap (`<= 3`), lifecycle transitions, pause freezing.
  - `EventBus.test.ts`: Subscribe, emit, multiple listeners, unsubscribe isolation, zero leaks after `clear()`.
  - `InputManager.test.ts`: Simultaneous keys, diagonal input normalization, `seq` increment, look delta reset after consume, listener detach on `dispose()`.
- **Vitest Headless Integration:**
  - `PhysicsEngine.test.ts`: Init WASM idempotently, drop unit cube from `y = 5` for 180 ticks, assert resting `y ≈ 0.50 ± 0.02`, assert `dispose()` frees world cleanly without throwing.
- **Playwright E2E (`boot-smoke.spec.ts`):**
  - Launch `http://127.0.0.1:3000`, verify `<canvas>` width/height `> 0`, assert 0 `console.error` and 0 `pageerror`, assert 0 external network requests, toggle `F3` debug overlay and verify tick counter increments over `1 s`.
- **Manual Checks:** Verify HMR edits in `src/components/` do not spawn duplicate WebGL contexts; confirm React Strict Mode double-mount leaves exactly 1 active canvas and 1 `RAPIER.World`.

---

## 17. Performance Requirements

| Metric | Budget (Phase 01 Baseline) |
| :--- | :--- |
| Sustained Desktop FPS (1080p) | `60 FPS` (`<= 16.67 ms` frame budget) |
| `GameEngine` fixed timestep | `60 Hz` (`16.67 ms` step, clamp `<= 50 ms`) |
| `PhysicsEngine.step()` (plane + 1 box) | `< 0.5 ms` |
| React HUD re-renders while idle | `0` per frame (`DebugOverlay` polls at `<= 4 Hz`) |
| Draw calls (test plane scene) | `<= 15` |
| Localhost cold boot to running | `< 5.0 s` |

---

## 18. Potential Problems

1. **Rapier WASM SSR Failure:** Importing `@dimforge/rapier3d-compat` in a Server Component or top-level module crashes `next build`. *Mitigation:* Dynamic `import()` strictly inside `PhysicsEngine.init()` behind a `'use client'` boundary.
2. **React Strict Mode Double-Mount Leaks:** Dev mode mounts, unmounts, and remounts `useEffect`, risking duplicate `requestAnimationFrame` loops or unfreed `RAPIER.World`. *Mitigation:* Guard async init with an `aborted` cancellation token and always call `dispose()` on unmount.
3. **CSP Blocking WASM Compilation:** Overly strict CSP without `'wasm-unsafe-eval'` fails silently or throws `WebAssembly.CompileError`. *Mitigation:* Include `'wasm-unsafe-eval'` in `script-src` on localhost.
4. **Three.js / R3F Version Mismatch:** Peer dependency skew causes runtime shader or reconciler errors. *Mitigation:* Pin matching `react`, `@react-three/fiber`, and `three` versions in `package.json`.

---

## 19. Error-Handling Strategy

- **WASM Load Failure:** Catch in `GameEngine.boot()`, log structured fatal error via `logger.ts`, transition to safe error UI via `src/app/error.tsx` with a Retry button (no blank white screen).
- **WebGL2 Unavailable / Context Lost:** Detect missing WebGL2 context or `webglcontextlost`, pause `GameEngine`, emit `render:context_lost`, and render an inline fallback banner explaining recovery/reload.
- **Input Listener Safety:** Always detach listeners inside `InputManager.dispose()`; gracefully handle rejected `requestPointerLock()` calls when invoked outside a user gesture.

---

## 20. Acceptance Criteria

- [ ] `tsc --noEmit` exits `0` with strict mode enabled.
- [ ] `eslint . --max-warnings=0` exits `0` and rejects any test import of `react` inside `src/engine/`.
- [ ] `vitest run` passes 100% of `GameEngine`, `EventBus`, `InputManager`, and headless `PhysicsEngine` tests.
- [ ] `next build` exits `0` with zero SSR/hydration warnings referencing `window` or WASM.
- [ ] Playwright `boot-smoke.spec.ts` passes on `http://127.0.0.1:3000` with `0` console errors, `0` page errors, and `0` external network requests.
- [ ] `F3` debug overlay displays advancing physics tick count at `~60 ticks/s` and `~60 FPS` on test plane scene.
- [ ] Test cube falls onto ground plane and rests stably at `y ≈ 0.50 m`.

---

## 21. Completion Checklist

- [ ] All config files created and clean (`tsconfig`, `eslint`, `next.config`, `vitest`, `playwright`).
- [ ] Canonical `src/types/` contracts match [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).
- [ ] `GameEngine`, `EventBus`, `PhysicsEngine`, `InputManager`, `RenderingEngine`, `SceneManager` stub, and `LocalLoopbackNetwork` stub implemented.
- [ ] React Strict Mode double-mount verified leak-free manually.
- [ ] Static export (`next build` -> `out/` served on `127.0.0.1:3000`) verified.
- [ ] Phase 01 acceptance criteria signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

None — Phase 01 is the root node of the project dependency DAG ([21_DEVELOPMENT_ROADMAP.md](../21_DEVELOPMENT_ROADMAP.md)).

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Working localhost Next.js + R3F + Rapier 3D WASM shell running at `60 FPS` on `http://127.0.0.1:3000`.
2. Verified `GameEngine` 60 Hz fixed-timestep loop with `EventBus`, `InputManager`, `PhysicsEngine` (with collision bitmasks), and clean `dispose()`.
3. Frozen base TypeScript contracts in `src/types/` (`engine.ts`, `modules.ts`, `events.ts`, `network.ts`).
4. Green `tsc --noEmit`, `eslint`, `vitest`, `next build`, and Playwright boot smoke suite.
5. Open Question resolved: Confirm `@dimforge/rapier3d-compat` bundles cleanly in `next build` (document decision if switching to manual `public/wasm/`).

These deliverables directly unblock [PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md) and the static UI shells of [PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md).
