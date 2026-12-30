# Solara Bay — Implementation Handoff Guide

**Audience:** Future AI coding agents and engineers executing the *Solara Bay* blueprint  
**Purpose:** Ensure disciplined, **one-phase-at-a-time** implementation that strictly honors the approved architecture, contracts, constraints, and acceptance gates.  
**Current Repository State:** Documentation blueprint ONLY (`docs/`). No `package.json`, source code, configs, or packages exist yet.

---

## 1. Canonical Invocation Prompt

Use this exact pattern when assigning a coding agent to start or advance a phase:

> **Phase 1 prompt:**  
> *"Read all approved documentation under `docs/` — especially `DOCUMENTATION_INDEX.md`, `02_SYSTEM_ARCHITECTURE.md`, `04_PROJECT_STRUCTURE.md`, `25_API_AND_INTERFACE_CONTRACTS.md`, `22_PHASE_ACCEPTANCE_CRITERIA.md`, and `phases/PHASE_01_FOUNDATION.md` — and implement **Phase 1 only**. Stop after verification and report gate readiness before touching Phase 2."*

> **Subsequent phases (N = 2..12):**  
> *"Verify Phase N-1 exit criteria are green, read `phases/PHASE_XX_*.md` and its referenced architecture docs, and implement **Phase N only**. Do not implement features belonging to later phases. Run all Phase N verification checks, report results, and stop."*

---

## 2. Pre-Implementation Checklist

Before editing or creating any code file in Phase N, confirm:

- [ ] **Prior Phases Complete:** Every direct dependency listed in [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md) and Section 22 of the target phase doc is complete and verified.
- [ ] **Index & Contracts Loaded:** You have read [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md), [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md), and the target `./phases/PHASE_XX_*.md`.
- [ ] **Scope Boundary Known:** You have reviewed Section 3 (*Scope: in-scope & out-of-scope*) of the target phase doc so no future-phase features leak in.
- [ ] **Environment Ready:** Node.js `>= 20 LTS` and `npm >= 10` are available locally.
- [ ] **Existing Tests Green:** For Phases 2–12, the previous phase's `verify` command passes before making new edits.

---

## 3. Non-Negotiable Architectural Constraints

Any change violating these constraints must be rejected and fixed immediately:

| Constraint | Rule | Reference |
| --- | --- | --- |
| **No Database / No Cloud** | Zero external databases (PostgreSQL, MongoDB, SQLite, Prisma), zero cloud services, zero analytics/telemetry, zero external CDNs (fonts, WASM decoders, textures). | [01_REQUIREMENTS.md](./01_REQUIREMENTS.md), [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) |
| **Static Export & Local-First** | Build with `output: "export"` (`images: { unoptimized: true }`). Zero SSR, zero API routes, zero Server Actions. Serve `out/` on `127.0.0.1:3000` for offline verification; compatible with free static hosts (Cloudflare Pages, Vercel, GitHub Pages, Netlify). | [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) |
| **Storage Separation** | **Cookies:** small graphics/audio/controls settings ONLY (`< 4 KB` total). **`localStorage`:** simple UI prefs. **IndexedDB:** all game saves, world state, progression, inventory, vehicles, missions. | [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) |
| **Modular Monolith (17 Modules)** | Preserve clean boundaries for all 17 canonical modules (`GameEngine`, `RenderingEngine`, `SceneManager`, `InputManager`, `PlayerController`, `CameraController`, `PhysicsEngine`, `VehicleController`, `NpcAiSystem`, `TrafficAiSystem`, `PoliceAiSystem`, `MissionManager`, `InventoryManager`, `ProgressionManager`, `HudModule`, `StorageService`, `IGameNetwork`/`LocalLoopbackNetwork`). | [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md), [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md) |
| **Headless Simulation Boundary** | Pure engine/AI/storage/mission logic under `src/engine/`, `src/systems/`, `src/storage/`, `src/network/` must **not** import `three`, `@react-three/fiber`, `@react-three/drei`, or React. | [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) |
| **Fixed Physics Timestep** | Rapier 3D runs at `60 Hz` (`FIXED_DT = 1/60 s`) with clamped accumulator (`MAX_FRAME_DT = 0.05 s`). | [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) |
| **Zero 60 FPS React Re-Renders** | Never call React `setState` or trigger broad Zustand subscriptions per frame. Use refs/`useFrame`/transient reads and throttle HUD snapshots (`<= 10–15 Hz` or delta-gated). | [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md), [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) |
| **Strict TypeScript** | `"strict": true` with zero `any` leaks across module contracts; `tsc --noEmit` must pass with 0 errors. | [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) |
| **Multiplayer Future-Only** | Phases 1–12 implement `IGameNetwork` + `LocalLoopbackNetwork` **only**. Do **NOT** install `colyseus`, `ws`, `socket.io`, or build any live WebSocket server. | [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md), [PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md) |
| **City Canonical Scale** | *Solara Bay* = `1.6 km × 1.6 km`, `8×8` grid of `200 m × 200 m` chunks, 4 districts (Harborfront, Downtown, Sunridge Hills, Industrial Flats). | [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) |

---

## 4. Per-Phase Execution & Verification Protocol

Execute this exact loop for every phase (`1` through `12`):

1. **Plan Within Phase Scope:** Map Sections 9–14 of `phases/PHASE_XX_*.md` to the exact files you will create or modify.
2. **Implement Strictly Against Contracts:** Reuse exact interface/event names from [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md). If a contract change is genuinely required, document the delta explicitly in your handoff report.
3. **Write Required Tests:** Implement the unit, integration (headless Rapier / `fake-indexeddb`), and Playwright smoke tests specified in Section 16 of the phase doc and [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md).
4. **Run Verification Gates:**
   - Static checks: `npm run typecheck` (`tsc --noEmit`) and `npm run lint` (`eslint . --max-warnings=0`).
   - Unit + integration tests: `npm run test` (and `npm run test:coverage` against module targets).
   - Production build: `npm run build` (`next build`, confirming zero SSR/WASM errors).
   - Browser smoke (where required): `npm run test:e2e` against `127.0.0.1:3000`.
   - Performance/zero-cloud checks at milestone gates `M1`–`M4`.
5. **Audit Checklists:** Verify every checkbox in Section 20 (*Acceptance criteria*) and Section 21 (*Completion checklist*) of the phase doc and the matching row in [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 5. Stop-Gate Rules Between Phases

After finishing a phase, the coding agent **MUST STOP** and wait for human/reviewer approval before starting the next phase.

### Mandatory Handoff Report Format
Include all 6 items in the completion summary:
1. **Phase Completed:** e.g., `Phase 1: Foundation`.
2. **Files Created / Modified:** Grouped summary with links.
3. **Verification Results:** Exact pass/fail output of `typecheck`, `lint`, `test`, `build`, and `test:e2e` (plus coverage/perf numbers where applicable).
4. **Acceptance Gate Status:** Explicit pass/fail table for every criterion in [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md).
5. **Deviations & Open Questions:** Any contract adjustments, deferred items, or newly discovered risks (referencing `RSK-*` IDs in [23_RISK_REGISTER.md](./23_RISK_REGISTER.md)).
6. **Next Phase Readiness:** One-line confirmation that Phase N+1's Section 22 dependencies are satisfied (or exact blockers).

### Conditions That Force an Immediate Stop (No Workarounds)
- **Red Gate:** Any failing `tsc`, `eslint`, Vitest, `next build`, or Playwright smoke test.
- **Zero-Cloud Violation:** Any external HTTP/WebSocket request detected during localhost execution.
- **SSR / WASM Regression:** Any `window is not defined` or `.wasm` load failure in production build.
- **Critical Unmitigated Risk:** Any `RSK-*` remaining at Critical (9) past its owner phase without explicit user waiver.

---

## 6. Milestone Gates Summary

| Milestone | Completed Phase | Focus |
| --- | --- | --- |
| **M1: Playable Vertical Slice** | Phase 4 | Chunked city shell + walking/jumping player + drivable cars/motorcycle at 60 FPS |
| **M2: Open-World Core** | Phase 8 | Full HUD/screens + NPC/traffic AI + 5+ missions + 5-star police pursuit |
| **M3: Local-Save Complete** | Phase 10 | Progression/inventory/garage + versioned IndexedDB saves + cookie settings |
| **M4: Future-Ready & Optimized** | Phase 12 | Frozen `IGameNetwork` (`LocalLoopbackNetwork`) + 1080p 60 FPS polish + zero-cloud sign-off |

*Next action when implementation is approved:* Begin with **Phase 1** using [./phases/PHASE_01_FOUNDATION.md](./phases/PHASE_01_FOUNDATION.md).
