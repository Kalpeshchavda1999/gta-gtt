# 19 — Testing Strategy

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Scope:** Localhost-only testing architecture, tools, coverage targets, and CI-ready script plan  
**Status:** Blueprint (Documentation Only — No `package.json` or test files created yet)

---

## 1. Strategic Overview & Test Pyramid

*Solara Bay* separates headless simulation and state logic (`src/engine/`, `src/systems/`, `src/storage/`, `src/network/`) from React rendering (`src/components/`, `src/app/`). This architectural boundary (see [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)) enables fast, deterministic Node-based unit and integration tests for the majority of the codebase, reserving slower browser-based E2E tests for WebGL rendering, Rapier WASM initialization, input capture, and full user flows.

```mermaid
flowchart TD
    E2E["Playwright E2E & WebGL Smoke (5-10%)"] --> INT["Vitest Integration Tests (25-30%)"]
    INT --> UNIT["Vitest Unit Tests (60-65%)"]
    UNIT --> STATIC["Static Gates: tsc --noEmit & ESLint (100% of PRs/phases)"]
```

| Layer | Tooling | Execution Environment | Target Runtime | Primary Scope |
| --- | --- | --- | --- | --- |
| Static Analysis | `tsc --noEmit`, ESLint | Node CLI | < 10 s | Type safety (strict mode), lint rules, import boundary checks (e.g., no `three`/DOM imports inside pure logic modules) |
| Unit Tests | Vitest | Node (`jsdom` only for UI/cookie helpers) | < 15 s | Pure TS math, FSMs, AI state transitions, mission evaluation, inventory/economy rules, validation, checksums, event bus |
| Integration Tests | Vitest + `fake-indexeddb` + Rapier Node WASM | Node | < 45 s | Multi-module flows: `GameEngine` fixed-step tick, `PhysicsEngine` colliders/raycasts, `StorageService` save/load/migrate, `MissionManager` + `PoliceAiSystem` interactions, `LocalLoopbackNetwork` contracts |
| E2E & WebGL Smoke | Playwright (Chromium desktop) | Local static production build (`next build` -> serve `out/` on `127.0.0.1:3000`) | < 3 min | Boot sequence, canvas mount & non-blank WebGL2 render, keyboard/mouse controls, enter/exit vehicle, HUD updates, IndexedDB persistence across reload, zero console/page errors, zero external network requests |
| Performance Regression | Vitest micro-benchmarks + Playwright perf capture | Localhost Chromium + Node | On milestone gates | Physics step budget (< 4 ms avg), frame time @ 1080p, draw-call ceiling, heap growth over soak loop, bundle size |

### Related Documents
- [01_REQUIREMENTS.md](./01_REQUIREMENTS.md) — Functional and non-functional requirements (`FR-*`, `NFR-*`).
- [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) — 17-module boundaries and EventBus orchestration.
- [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) — Rationale for Vitest, Playwright, and ESLint.
- [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) — Cookies, `localStorage`, and IndexedDB schemas/migrations.
- [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) — Fixed 60 Hz timestep (`dt = 1/60 s`, max clamp `0.05 s`) and collision groups.
- [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) — Desktop performance budgets and profiling tools.
- [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md) — Phase-by-phase test gates.

---

## 2. Headless Physics Testing Strategy

Because *Solara Bay* uses Rapier 3D (`@dimforge/rapier3d-compat` or `@dimforge/rapier3d` initialized via WASM), physics simulation must be testable without a browser, DOM, or WebGL context.

### Rules for Headless Physics Tests
1. **Isolated WASM Initialization:** Initialize Rapier once per test suite in `beforeAll` using a shared test helper (`createHeadlessPhysicsWorld()`), and explicitly call `world.free()` in `afterEach`/`afterAll` to prevent WASM heap leaks.
2. **Deterministic Fixed Stepping:** Never rely on `requestAnimationFrame`, `performance.now()`, or wall-clock timers. Drive the simulation with an explicit step helper using the canonical fixed timestep:
   - `FIXED_DT = 1 / 60` seconds (60 Hz)
   - Frame delta accumulator clamped at `MAX_FRAME_DT = 0.05` seconds
3. **Zero Rendering Coupling:** `PhysicsEngine`, `PlayerController` math/capsule logic, and `VehicleController` suspension/drivetrain math must never import `three`, `@react-three/fiber`, or `@react-three/drei`.
4. **Canonical Scenarios to Cover:**
   - **Ground Contact & Gravity:** Dynamic and kinematic bodies settle on static ground colliders without sinking or jittering over 300 ticks (5 s).
   - **Tunneling Prevention (CCD):** High-speed vehicle raycast/body moving at top speed (e.g., `50 m/s`) toward a thin wall or curb does not pass through.
   - **Slope & Step Climbing:** Player capsule climbs stairs/ramps within `maxStepHeight` and `maxSlopeAngle`, and slides down overly steep terrain.
   - **Collision Group Bitmasks:** Verify matrix rules (e.g., `Trigger` sensors fire overlap events without physically blocking `Player` or `Vehicle`).
   - **Chunk Collider Streaming:** Loading and unloading adjacent 200 m x 200 m chunk colliders cleanly adds/removes rigid bodies with zero dangling handles.
   - **Vehicle Raycast Suspension:** 4-wheel suspension reaches equilibrium height, responds to steering/throttle/brake/handbrake, and enters/exits drift thresholds deterministically.

---

## 3. Local Storage & `fake-indexeddb` Testing Strategy

*Solara Bay* uses **zero databases and zero cloud services**. Persistence spans three browser storage mechanisms (see [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)).

| Storage Layer | Test Double / Environment | What Is Verified |
| --- | --- | --- |
| IndexedDB (save slots, world state, progression, inventory, vehicles, missions) | `fake-indexeddb/auto` in Vitest Node env | Create/read/update/delete slots, transaction atomicity, autosave throttling, backup/export JSON, import sanitization, checksum verification, schema migrations (`v1 -> v2`), corrupt payload rejection |
| Cookies (graphics, audio, controls settings only) | Lightweight in-memory cookie jar or Vitest `jsdom` `document.cookie` | Key whitelisting, 4 KB payload guard (explicitly rejecting oversized writes), `SameSite=Lax` / `Path=/` attributes, malformed cookie fallback to defaults |
| `localStorage` (simple UI preferences) | `jsdom` or mocked `Storage` interface | Read/write/reset UI flags, graceful degradation when storage throws `SecurityError` or `QuotaExceededError` |

### Fault-Injection Test Cases
- **`QuotaExceededError`:** Inject a failing `put()` transaction to confirm `StorageService` preserves the previous valid save, surfaces a typed error event, and never corrupts active runtime state.
- **Corrupt / Truncated JSON & Checksum Mismatch:** Mutate persisted save bytes and verify runtime validator rejects the payload cleanly and offers backup/default recovery.
- **Schema Version Upgrade:** Seed a `v1` save fixture, run `StorageService.loadSlot()`, assert automatic migration to current schema version with zero lost fields.
- **Storage Blocked Mode:** Simulate disabled IndexedDB/cookies (private browsing restrictions) and confirm the game still boots and plays in-memory with an explicit non-blocking warning toast.

---

## 4. Playwright E2E & WebGL Smoke Testing

Playwright runs against the **localhost production build** (`http://127.0.0.1:3000`) to catch Next.js App Router SSR issues, WASM bundling errors, asset MIME type problems, and WebGL regressions that unit tests cannot detect.

### Browser Configuration
- Primary target: Desktop Chromium (`1280x720` standard viewport, plus one responsive check at `1920x1080`).
- Headless WebGL flags: `--use-gl=angle`, `--use-angle=swiftshader`, `--enable-webgl`, `--ignore-gpu-blocklist` (documented as CI/headless fallback; note SwiftShader FPS is **not** used for hardware FPS gates).
- Zero-network assertion: Attach a Playwright `page.route` or request listener verifying **no outbound requests** leave `127.0.0.1` / `localhost`.

### Core E2E Smoke Flows
1. **Boot & Title Screen:** Load `/` -> zero uncaught `pageerror` or `console.error`, `<canvas>` element exists with non-zero bounding box, WebGL2 context is active (not lost).
2. **Start Game & Active Loop:** Click Start -> Loading screen clears -> Active HUD renders (minimap, health/armor/stamina, cash, wanted stars) -> Canvas frame pixels change after pressing `W` (confirming live render loop + movement).
3. **Player & Vehicle Flow:** Move player toward spawned vehicle -> interaction prompt appears -> press `F` (or mapped interact key) -> enter vehicle -> HUD switches to speedometer -> press `W` -> vehicle moves -> press `F` -> exit cleanly.
4. **Pause, Settings & Persistence:** Open Pause -> change graphics/audio setting -> verify cookie updated -> trigger manual Save -> `page.reload()` -> Load saved slot -> assert player coordinates, cash, and settings persist.
5. **UI Overlay Flows:** Toggle Map, Inventory, and Settings overlays via keyboard shortcuts without losing WebGL context or leaving stuck key states.
6. **Zero-Cloud Audit:** Confirm zero failed external fetches and zero WebSocket connections during single-player play.

---

## 5. Performance Regression Checks

Performance checks enforce the budgets defined in [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md):

| Check | Method | Pass Threshold | When Run |
| --- | --- | --- | --- |
| Physics Step Duration | Vitest benchmark stepping active world (player + 5 vehicles + 30 NPCs) for 600 ticks | Average `< 4.0 ms`, P99 `< 8.0 ms` | Phases 4, 6, 8, 12 |
| AI Tick Overhead | Vitest benchmark ticking `NpcAiSystem` + `TrafficAiSystem` + `PoliceAiSystem` at budget caps | Average `< 2.5 ms` | Phases 6, 8, 12 |
| Frame Time (Desktop Hardware) | Playwright + `window.__SOLARA_DEBUG_METRICS__` (dev/bench flag) or Chrome DevTools trace @ 1080p | 60 FPS target (`<= 16.67 ms` avg, P95 `<= 20 ms`) | Milestone gates M1–M4 |
| Draw Calls & Triangles | Three.js `renderer.info` snapshot in bench run | Draw calls `<= 250`, visible tris `<= 250k` | Phases 2, 12 |
| Memory / Disposal Leak Check | Automated chunk load/unload cycle (20 iterations) + GC check | Net JS heap drift `< 5 MB`, GPU geometries/textures return to baseline | Phases 2, 12 |
| Production Build Bundle Size | `next build` route output inspection | Initial JS payload (excl. lazy WASM/GLB) within budget defined in `17_PERFORMANCE_OPTIMIZATION.md` | Every milestone gate |

> **Note:** Automated headless Chromium using SwiftShader software rendering validates draw-call counts, geometry/texture disposal, and memory stability, **not** true GPU frame rate. Frame-rate sign-off (60 FPS @ 1080p) requires a local hardware-GPU browser run recorded in the phase checklist.

---

## 6. Test Coverage Targets per Module

Coverage is measured by Vitest (V8 coverage provider) on unit + integration tests across all 17 canonical modules from [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md):

| Module | Test Focus | Min Line Coverage | Min Branch Coverage | Primary Test Type |
| --- | --- | --- | --- | --- |
| `GameEngine` | Fixed-timestep loop, accumulator clamping, pause/resume, init/dispose lifecycle | 85% | 75% | Unit + Integration |
| `RenderingEngine` | Disposal helpers, preset config mapping, WebGL context-loss callbacks | 60% | 55% | Unit + Playwright Smoke |
| `SceneManager` | 8x8 chunk coordinate math, streaming radii (active/visual/unloaded), load queue ordering | 85% | 80% | Unit + Integration |
| `InputManager` | Keybinding lookup, deadzones, focus-loss key reset, input snapshot generation | 85% | 80% | Unit |
| `PlayerController` | FSM transitions, ground/slope/step logic, interaction raycast targeting | 85% | 80% | Unit + Headless Physics |
| `CameraController` | Spring-arm distance clamping, collision pullback math, mode switching | 80% | 75% | Unit |
| `PhysicsEngine` | WASM init/cleanup, collision bitmasks, CCD flags, chunk collider add/remove | 80% | 75% | Headless Physics Integration |
| `VehicleController` | Drivetrain torque curves, steering/drift math, damage states, seat enter/exit alignment | 85% | 75% | Unit + Headless Physics |
| `NpcAiSystem` | Waypoint graph traversal, FSM states, fleeing/reacting, LOD tick throttling, pool reuse | 80% | 75% | Unit + Integration |
| `TrafficAiSystem` | Lane spline following, intersection right-of-way/signals, obstacle avoidance, deadlock timeout | 80% | 75% | Unit + Integration |
| `PoliceAiSystem` | 5-star escalation, heat decay, LOS memory, pursuit FSM, roadblock spawn rules | 85% | 80% | Unit + Integration |
| `MissionManager` | JSON schema validation, lifecycle FSM, all objective types, checkpoints, fail/retry, rewards | 90% | 85% | Unit + Integration |
| `InventoryManager` | Item slots, stack limits, equip/use rules, serialization | 90% | 85% | Unit |
| `ProgressionManager` | XP/level curves, unlock triggers, cash economy clamping, stats aggregation | 90% | 85% | Unit |
| `HudModule` | Zustand snapshot selectors, throttling, alert queue, formatting helpers | 70% | 65% | Unit + Playwright Smoke |
| `StorageService` | Cookies/localStorage/IndexedDB adapters, migrations, checksums, error handling, import/export | 90% | 85% | Unit + `fake-indexeddb` |
| `IGameNetwork` (`LocalLoopbackNetwork`) | Contract compliance, input/event loopback, sequence numbering, disconnect resilience | 85% | 80% | Contract Integration |

> **Global Minimums (Pure Logic Layers):** `>= 80%` lines and `>= 75%` branches across `src/engine/`, `src/systems/`, `src/storage/`, and `src/network/`. Visual-only React/R3F wrapper components rely primarily on Playwright smoke and manual visual checks.

---

## 7. CI-Ready Local Scripts Plan

> **Important:** Per blueprint rules, **no `package.json` exists yet**. When Phase 1 (`PHASE_01_FOUNDATION.md`) initializes the project, it should define the following script contract so local developers and any future self-hosted CI runner execute identical gates.

| Planned Script Name | Command Intent | Purpose | Gate Level |
| --- | --- | --- | --- |
| `dev` | `next dev` | Localhost development server with HMR | Local dev |
| `build` | `next build` | Production build and SSR safety check | Every phase |
| `start` | `npx serve out -l tcp://127.0.0.1:3000` | Serve static export `out/` bound to localhost only | E2E / Smoke |
| `lint` | `eslint . --max-warnings=0` | Zero-warning lint & architecture boundary check | Every commit |
| `typecheck` | `tsc --noEmit` | Strict TypeScript verification | Every commit |
| `test` | `vitest run` | Full unit + integration test run | Every commit |
| `test:watch` | `vitest` | Watch mode during active development | Local dev |
| `test:coverage` | `vitest run --coverage` | Coverage report against module thresholds | Phase gates |
| `test:e2e` | `playwright test` | Localhost browser & WebGL smoke suite | Phase gates |
| `test:perf` | `vitest run tests/perf` | Headless physics/AI micro-benchmarks | M1–M4 gates |
| `verify` | `typecheck && lint && test && build` | Single local pre-gate verification command | Before phase handoff |
| `verify:full` | `verify && test:e2e` | Full release/milestone verification | M1–M4 gates |

### Recommended Test Directory Layout
Aligned with [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md):
- `tests/unit/` — Pure TypeScript unit tests mirroring `src/` modules.
- `tests/integration/` — Multi-module tests, headless Rapier physics, `fake-indexeddb`, and `LocalLoopbackNetwork` contract suites.
- `tests/e2e/` — Playwright specs (`boot.spec.ts`, `player-vehicle.spec.ts`, `save-persistence.spec.ts`, `zero-cloud.spec.ts`).
- `tests/fixtures/` — Sample mission JSONs, `v1`/`v2` save payloads, deterministic map chunk stubs.
- `tests/perf/` — Headless tick-time and memory-drift benchmarks.
