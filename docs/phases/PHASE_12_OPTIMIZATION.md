# Phase 12 — Optimization & Polish

**Document Type:** Implementation Blueprint  
**Phase:** 12 of 12  
**Primary Modules:** Cross-cutting (`RenderingEngine`, `SceneManager`, `PhysicsEngine`, `GameEngine`, `HudModule`)  
**Previous Phase:** [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md)  
**Next Phase:** Production Release (Localhost v1.0)  
**Parent Specifications:** [17_PERFORMANCE_OPTIMIZATION.md](../17_PERFORMANCE_OPTIMIZATION.md) · [16_ASSET_PIPELINE.md](../16_ASSET_PIPELINE.md) · [19_TESTING_STRATEGY.md](../19_TESTING_STRATEGY.md) · [20_DEPLOYMENT_STRATEGY.md](../20_DEPLOYMENT_STRATEGY.md)

---

## 1. Phase Overview

Phase 12 brings *Solara Bay* from a feature-complete open-world build to a smooth, polished, release-ready localhost experience targeting a sustained **60 FPS at 1920×1080** on desktop browsers. It audits and optimizes GPU draw calls, geometry/material instancing, chunk streaming & frustum/distance LODs, Rapier physics step times, React/R3F re-render boundaries, GPU memory disposal, graphics quality presets (`Low`, `Medium`, `High`, `Ultra`), subtle audio/visual polish, and final automated regression verification.

No new core gameplay systems are introduced in Phase 12; every change targets measurable frame-time, memory, bundle size, loading-speed, or stability improvements backed by profiling data.

---

## 2. Objectives

1. Hit sustained `60 FPS` (`<= 16.6 ms` frame time, P95 `< 20 ms`) at `1080p` on the Medium/High reference desktop preset across all 4 districts.
2. Reduce GPU draw calls (`<= 250` active), triangle count (`<= 450,000` visible tris), and Rapier WASM step time (`< 4.0 ms`).
3. Verify zero GPU/CPU memory leaks across 10-minute free-roam + mission + chunk-crossing soak tests.
4. Ship complete Graphics Quality Presets (`Low`, `Medium`, `High`, `Ultra`) persisted via Phase 10 settings cookies.
5. Add final polish: WebGL context-loss recovery overlay, audio mute/volume hook wiring, loading screen progress polish, and subtle camera/FX feedback.
6. Execute final end-to-end QA suite (Vitest, Playwright, `tsc --noEmit`, ESLint, production `next build`).

---

## 3. Scope

### 3.1 In-Scope
- Profiling baseline & after-measurements across Downtown, Harborfront, Sunridge Hills, and Industrial Flats (Stats.js, Chrome DevTools Performance, `renderer.info`).
- `InstancedMesh` batching for repeated low-poly props (streetlights, trees, benches, hydrants, traffic cones, mission gates).
- Distance LOD tuning for buildings, NPCs, traffic vehicles, and shadows across the 8×8 chunk grid.
- Strict React/R3F re-render audit confirming zero `setState` calls inside `useFrame`.
- Explicit GPU resource disposal (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`) during chunk unload and unmount.
- Graphics presets (`Low`, `Medium`, `High`, `Ultra`) controlling DPR, shadow map resolution, active chunk view radius, NPC/traffic caps, and anti-aliasing.
- WebGL context-loss listener (`webglcontextlost` / `webglcontextrestored`) with graceful fallback UI.
- Bundle analysis and code-splitting heavy modals/dev panels away from initial route load.
- Final static export production build verification (`next build` -> serve `out/` on `127.0.0.1:3000`).

### 3.2 Out-of-Scope
- Rewriting core gameplay mechanics, mission scripts, or police AI rules.
- Adding cloud telemetry/analytics SDKs or online crash reporters.
- Mobile/touch control overhaul (desktop browser target per [01_REQUIREMENTS.md](../01_REQUIREMENTS.md)).
- Implementing live multiplayer (future-only per [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md)).

---

## 4. Features

- **Graphics Quality Presets:**
  - **Low:** DPR `1.0`, shadows off, view radius `2` chunks, traffic cap `12`, NPC cap `15`.
  - **Medium:** DPR `1.0`, `1024` shadow map, view radius `3` chunks, traffic cap `20`, NPC cap `25`.
  - **High (Default):** DPR up to `1.5`, `2048` shadow map, view radius `3` chunks, traffic cap `30`, NPC cap `40`.
  - **Ultra:** DPR up to `2.0`, `2048` soft shadows, view radius `4` chunks, traffic cap `40`, NPC cap `50`.
- **Dev Perf Overlay (Toggleable):** Compact read-only HUD card (`[F3]`) displaying FPS, frame time ms, draw calls, triangles, active chunks, physics step ms, and JS heap MB.
- **WebGL Context-Loss Recovery:** Clean modal informing the user if GPU context resets, automatically restoring scene state or offering one-click reload.
- **Progressive Loading Screen:** Tracks real initialization milestones (Rapier WASM → City Manifest → Initial Chunks → Mission JSON → Ready) with smooth bar transitions.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-O01** | Graphics presets (`Low`, `Medium`, `High`, `Ultra`) shall apply immediately without requiring a full page reload and persist in settings cookies. | E2E |
| **FR-O02** | Press `[F3]` to toggle the read-only performance overlay showing FPS, frame time, draw calls, tris, active chunks, and physics ms. | E2E |
| **FR-O03** | Chunk unloading shall dispose unreferenced geometries, materials, and Rapier colliders deterministically. | Soak test |
| **FR-O04** | Zero React component re-renders may occur inside HUD/World layers solely due to 60 Hz simulation ticks (except throttled HUD stores). | React Profiler |
| **FR-O05** | `webglcontextlost` event must pause `GameEngine` cleanly and show the recovery UI without unhandled exceptions. | Manual + Unit |
| **FR-O06** | Production build (`next build`) must complete with zero TypeScript, ESLint, or hydration errors and run 100% offline on `localhost`. | Build + E2E |
| **FR-O07** | Initial playable frame on `localhost` production build must reach interactive state in `< 5.0 s` on reference desktop hardware. | Perf check |

---

## 6. Technical Requirements

- **Profiling Tools:** Chrome DevTools Performance + Memory tabs, Three.js `renderer.info`, optional dev-only `stats.js` / Spector.js manual capture.
- **Disposal Helper:** Centralized `disposeObject3D(root)` utility ensuring nested meshes, instanced attributes, and textures are freed cleanly.
- **Shadow Optimization:** Single directional sun shadow camera snapped to texel increments around the player to stop shadow shimmering and avoid full-city shadow maps.
- **Code Splitting:** Lazy-load `SaveLoadModal`, `SettingsModal`, `InventoryModal`, `GarageModal`, and dev perf overlay via `React.lazy` / dynamic `import()`.
- **Compression Audit:** Confirm any GLB assets follow [16_ASSET_PIPELINE.md](../16_ASSET_PIPELINE.md) low-poly budgets and palette atlas reuse.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    Profile["Baseline Profiling (DevTools + renderer.info)"] --> Bottleneck["Bottleneck Matrix"]
    Bottleneck --> GPU["RenderingEngine (Instancing, LOD, Shadow Snap, Presets)"]
    Bottleneck --> Stream["SceneManager (Chunk Culling & Disposal)"]
    Bottleneck --> Phys["PhysicsEngine (Collider Cleanup, Sleeping, Step Budget)"]
    Bottleneck --> UI["HudModule (React Profiler, Lazy Modals, F3 Perf Overlay)"]
    GPU --> Verify["Regression Suite (Vitest, Playwright, Soak Test)"]
    Stream --> Verify
    Phys --> Verify
    UI --> Verify
```

---

## 8. Module Dependencies

| Module | Optimization Scope |
|---|---|
| `RenderingEngine` | DPR clamp, graphics presets, shadow camera follow, `webglcontextlost` handler |
| `SceneManager` | Chunk LOD radii, `InstancedMesh` prop batching, GPU disposal on unload |
| `PhysicsEngine` | Step-time profiling, collider disposal, sleeping thresholds |
| `GameEngine` | Fixed-timestep frame clamp verification, pause on hidden tab (`visibilitychange`) |
| `NpcAiSystem` / `TrafficAiSystem` / `PoliceAiSystem` | Preset-driven entity caps, staggered tick budgets |
| `HudModule` | Lazy modals, `F3` perf overlay, loading screen progress hooks |
| `StorageService` | Persist selected graphics preset in settings cookie |

---

## 9. Expected Folder Structure

```text
src/
├── engine/
│   ├── graphicsPresets.ts
│   ├── gpuDisposal.ts
│   └── perfMetrics.ts
├── components/
│   ├── hud/
│   │   ├── PerfOverlay.tsx
│   │   └── ContextLostOverlay.tsx
│   └── world/
│       └── InstancedPropsLayer.tsx
tests/
├── unit/
│   └── engine/
│       ├── graphicsPresets.test.ts
│       └── gpuDisposal.test.ts
└── e2e/
    └── performance-smoke.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/engine/graphicsPresets.ts` — Strongly typed `Low`/`Medium`/`High`/`Ultra` preset config table.
- `src/engine/gpuDisposal.ts` — Recursive Three.js geometry/material/texture disposal utility.
- `src/engine/perfMetrics.ts` — Rolling frame-time, draw-call, physics-step, and heap sampler (zero-alloc ring buffer).
- `src/components/hud/PerfOverlay.tsx` — Toggleable `[F3]` read-only metrics overlay.
- `src/components/hud/ContextLostOverlay.tsx` — WebGL context-loss recovery panel.
- `src/components/world/InstancedPropsLayer.tsx` — Batched static city props per loaded chunk.
- `tests/unit/engine/graphicsPresets.test.ts`, `gpuDisposal.test.ts`, and `tests/e2e/performance-smoke.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Pause simulation on `document.visibilitychange`, collect `perfMetrics`, apply preset caps.
- `src/engine/RenderingEngine.ts` — Wire `graphicsPresets`, shadow camera texel snap, `webglcontextlost`/`restored` handlers.
- `src/engine/SceneManager.ts` — Call `disposeObject3D()` on chunk unload; apply preset view radius.
- `src/components/hud/SettingsModal.tsx` — Add Graphics Preset selector bound to `StorageService` cookies.
- `src/components/hud/HudRoot.tsx` — Lazy-load secondary modals; mount `PerfOverlay` and `ContextLostOverlay`.
- `src/components/hud/LoadingScreen.tsx` — Display granular boot milestone progress.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type GraphicsPresetId = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsPresetConfig {
  id: GraphicsPresetId;
  label: string;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: 0 | 1024 | 2048;
  chunkViewRadius: 2 | 3 | 4;
  maxTrafficVehicles: number;
  maxPedestrians: number;
  antialias: boolean;
}

export interface PerfSnapshot {
  fps: number;
  frameMsAvg: number;
  frameMsP95: number;
  physicsMs: number;
  drawCalls: number;
  triangles: number;
  activeChunks: number;
  geometries: number;
  textures: number;
  jsHeapMb: number | null;
}
```

---

## 13. Component Responsibilities

- **`graphicsPresets`:** Maps preset IDs to exact render/simulation limits shared by `RenderingEngine`, `SceneManager`, and AI systems.
- **`gpuDisposal`:** Guarantees zero leaked GPU buffers/textures when chunks stream out.
- **`perfMetrics`:** Tracks rolling `120`-frame timing windows using pre-allocated `Float32Array` buffers.
- **`PerfOverlay`:** Displays live diagnostic snapshot when `[F3]` is active (`<= 4 Hz` refresh).
- **`ContextLostOverlay`:** Provides graceful UX recovery if GPU driver resets WebGL context.

---

## 14. Implementation Sequence

1. Capture baseline metrics in all 4 districts using `renderer.info` and Chrome DevTools Performance.
2. Implement `perfMetrics.ts`, `graphicsPresets.ts`, and `gpuDisposal.ts` with Vitest unit tests.
3. Convert remaining repeated prop meshes to `InstancedPropsLayer` per chunk.
4. Wire `disposeObject3D()` into `SceneManager` chunk unloading and verify `renderer.info.memory` stability.
5. Apply directional shadow camera texel snapping and preset switching in `RenderingEngine`.
6. Lazy-load non-critical modals in `HudRoot.tsx` and wire `visibilitychange` pause in `GameEngine.ts`.
7. Add `PerfOverlay` (`[F3]`) and `ContextLostOverlay`.
8. Run full soak test (10 min driving across all 4 districts + missions + 5-star chase), capture post-optimization metrics, and compare against Section 17 budgets.
9. Execute final `tsc --noEmit`, ESLint, Vitest, Playwright, and static export (`next build` -> serve `out/`) verification.

---

## 15. Third-Party Packages Required

- **Runtime:** None beyond existing stack in [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md).
- **Optional Dev Profiling:** `stats.js` (optional manual dev tool, excluded from production bundle) or native Chrome DevTools + `renderer.info`.
- **Dev/Test:** `vitest`, `@playwright/test`.

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `graphicsPresets.test.ts` — Validates preset bounds and fallback on unknown ID.
  - `gpuDisposal.test.ts` — Verifies nested geometries, materials, and textures have `.dispose()` called exactly once.
- **Playwright E2E (`tests/e2e/performance-smoke.spec.ts`):**
  - Load production localhost build, assert zero console errors, toggle `[F3]` Perf Overlay, switch graphics presets in Settings, verify no crash across district navigation.
- **10-Minute Soak Test (Manual):**
  - Drive loop across Harborfront → Downtown → Sunridge Hills → Industrial Flats, start/complete 1 mission, trigger police pursuit, evade, save, reload. Verify geometry/texture counts return to baseline after chunk unloads.
- **Full Release Gate:** `npx tsc --noEmit && npm run lint && npx vitest run && npx playwright test && npm run build`.

---

## 17. Performance Requirements

| Metric | Target Budget (1080p High Preset) |
|---|---|
| Average Frame Rate | `>= 60 FPS` (`<= 16.6 ms`) |
| P95 Frame Time | `<= 20.0 ms` |
| Active Draw Calls | `<= 250` |
| Visible Triangles | `<= 450,000` |
| Rapier Physics Step Time | `< 4.0 ms` |
| Texture VRAM Estimate | `<= 256 MB` |
| JS Heap (steady state) | `<= 350 MB` (`< 10 MB` drift over 10-min soak) |
| Initial Time-to-Interactive (localhost prod build) | `< 5.0 s` |
| Main App Initial JS Bundle (gzipped, excl. WASM/GLB) | `<= 500 KB` |

---

## 18. Potential Problems

- **Shader Compilation Stutter on First District Entry:** *Mitigation:* Pre-warm shared low-poly palette materials during loading screen rather than lazily on first visibility.
- **Shadow Map Shimmering:** Moving directional shadow frustum continuously causes edge crawl. *Mitigation:* Snap shadow camera target to texel-grid multiples.
- **React StrictMode Double-Mount Leaks (Dev):** *Mitigation:* Ensure all `GameEngine` and R3F effect cleanups are strictly idempotent.
- **Background Tab Throttling Catch-Up:** Switching back after 30 s causes huge `dt`. *Mitigation:* Fixed accumulator already clamps `dt <= 0.05 s`, plus explicit pause on `document.hidden`.

---

## 19. Error-Handling Strategy

- **`webglcontextlost`:** Prevent default, pause physics/audio/render loop, display `ContextLostOverlay`; resume cleanly on `webglcontextrestored`.
- **Invalid Saved Preset ID:** Fall back silently to `'high'` preset.
- **Slow Hardware Detection:** If rolling FPS stays `< 25` for `10 s` on initial load, show a non-intrusive toast suggesting switching to `'low'` or `'medium'` preset.

---

## 20. Acceptance Criteria

- [ ] Sustained `>= 60 FPS` (P95 `<= 20 ms`) achieved on reference desktop hardware at `1080p` High preset.
- [ ] Draw calls `<= 250`, visible triangles `<= 450,000`, physics step `< 4.0 ms`.
- [ ] `renderer.info.memory` (geometries/textures) stays flat across 10-minute chunk-streaming soak test.
- [ ] All 4 graphics presets apply live and persist across page reloads via settings cookies.
- [ ] `[F3]` Perf Overlay displays accurate real-time metrics with zero impact when hidden.
- [ ] `webglcontextlost` triggers clean pause and recovery UI.
- [ ] Zero console errors or hydration warnings in static export production build (`out/`).
- [ ] Full test gate (`tsc --noEmit`, ESLint, Vitest, Playwright, `next build`) passes 100%.

---

## 21. Completion Checklist

- [ ] Baseline vs. post-optimization profiling metrics recorded.
- [ ] All files in Sections 9–10 created and integrations completed.
- [ ] All 12 phases' acceptance criteria in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md) marked satisfied.
- [ ] Localhost zero-cloud verification checklist from [20_DEPLOYMENT_STRATEGY.md](../20_DEPLOYMENT_STRATEGY.md) signed off.
- [ ] Release tag ready (`v1.0.0-localhost`).

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md)** through **[PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md):** All 17 modules must be feature-complete before final profiling, instancing, memory-leak auditing, and release sign-off.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Phase 12 is the final phase of the *Solara Bay* v1.0 localhost roadmap. Deliverables required for release sign-off:
1. Verified static export production build (`out/`) passing all automated tests and manual 4-district soak test.
2. Documented before/after performance measurements meeting every budget in Section 17.
3. Confirmed zero database, zero cloud, and zero live networking dependencies.
4. Clean handoff ready for any future optional phase (e.g., audio polish or separate Colyseus multiplayer implementation branch per [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](../14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)).
