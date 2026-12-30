# Phase 02 — City Environment (*Solara Bay*)

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 2 of 12 · **Priority:** Critical (P0) · **Complexity:** High · **Estimated Effort:** 8–12 dev days (mid: 10)  
**Milestone Gate:** M1 — Playable Vertical Slice  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 02 replaces the Phase 01 flat test plane with **Solara Bay**: a `1.6 km × 1.6 km` low-poly coastal city organized on an `8 × 8` grid of `200 m × 200 m` chunks across 4 distinct districts (**Harborfront**, **Downtown**, **Sunridge Hills**, and **Industrial Flats**). `SceneManager` becomes a full chunk-streaming subsystem managing asset caching, visual/physics ring transitions, `InstancedMesh` props/foliage, static Rapier colliders, and GPU/WASM disposal.

Placeholder low-poly procedural geometry (exact bounding dimensions per [16_ASSET_PIPELINE.md](../16_ASSET_PIPELINE.md)) ensures development is never blocked on Blender art while allowing seamless drop-in GLB swaps later.

**Related Docs:** [05_GAME_WORLD_DESIGN.md](../05_GAME_WORLD_DESIGN.md) · [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md) · [16_ASSET_PIPELINE.md](../16_ASSET_PIPELINE.md) · [17_PERFORMANCE_OPTIMIZATION.md](../17_PERFORMANCE_OPTIMIZATION.md) · Previous: [PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md) · Next: [PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md)

---

## 2. Objectives

1. Define the canonical `world_chunks.json` manifest covering all 64 chunks (`cx ∈ [0..7]`, `cz ∈ [0..7]`), district assignments, elevation bounds, road tiles, and landmarks.
2. Implement `SceneManager` chunk streaming with deterministic **Active Physics Ring (`3 × 3`)**, **Visual-Only Ring (`5 × 5`)**, and **Unloaded Ring (beyond `5 × 5`)** around the current focus position.
3. Build a ref-counted GLB/procedural asset cache (`AssetManager` helper inside `SceneManager`) supporting both placeholder primitives and `public/assets/models/` GLBs.
4. Generate/place connected road networks, intersections, sidewalks, curbs, street lamps, trees, and district landmarks with aligned static Rapier colliders (`StaticWorld` layer `0x0001`).
5. Implement `TimeOfDay` lighting rig (directional sun with shadow map, hemisphere ambient, horizon fog, sky tint) tuned for crisp low-poly readability.
6. Guarantee zero dangling GPU geometries/materials or Rapier rigid bodies across repeated chunk load/unload cycles.

---

## 3. Scope

### In-Scope
- `public/assets/manifests/world_chunks.json` and `public/assets/manifests/asset_manifest.json`.
- `SceneManager` streaming queue capped at **max 1 chunk load/build per frame** to prevent hitches.
- All 4 districts (*Harborfront*, *Downtown*, *Sunridge Hills*, *Industrial Flats*) represented with distinct color palettes, building heights, road density, and props.
- Basic free-fly debug camera mode (`F4`) to inspect every district and verify chunk streaming before Phase 03 introduces the player capsule.
- Static Rapier colliders (`Fixed` rigid bodies with Box primitives for buildings/curbs, simplified `TriMesh` for Sunridge Hills slopes).
- `InstancedMesh` batching for repeated props (streetlights, trees, benches, bollards, containers).
- `DebugPhysicsOverlay` wireframe toggle (`F5`) using Rapier's `world.debugRender()` for collider alignment verification.

### Out-of-Scope
- Kinematic player capsule or third-person spring-arm camera ([PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md)).
- Drivable vehicles or traffic splines runtime AI ([PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md), [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)).
- Pedestrian sidewalks runtime AI ([PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)).
- Dynamic mission markers or garage interior scenes ([PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md), [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)).
- Final high-detail Blender art polish (swappable later via `asset_manifest.json`).

---

## 4. Features

- **8×8 Chunk Grid (`1,600 m × 1,600 m`):** Centered at `(0, 0, 0)`, covering `X, Z ∈ [-800, +800]`. Each chunk maps cleanly via `cx = floor((x + 800) / 200)`, `cz = floor((z + 800) / 200)`.
- **4 Distinct Biomes/Districts:**
  - *Harborfront* (south-west/south): flat docks, piers, cargo cranes, low warehouses, turquoise coastal water plane.
  - *Downtown* (center): high-rise low-poly towers, plazas, wide avenues, traffic-light gantries (static).
  - *Sunridge Hills* (north/north-east): sloped terrain, winding hillside roads, villas, pine/palm clusters.
  - *Industrial Flats* (east/south-east): factories, smokestacks, silos, wide concrete yards, shipping containers.
- **Dual-Ring Streaming:** `3 × 3` chunks hold full meshes + Rapier static colliders; outer ring up to `5 × 5` holds low-detail visual-only meshes; anything farther is disposed.
- **Instanced Props:** Shared geometries/materials batched per chunk via `THREE.InstancedMesh` to keep Downtown draw calls `<= 250`.
- **Day-Night Cycle Core:** `TimeOfDay` drives sun angle, color temperature, hemisphere intensity, and exponential fog (default locked to crisp golden-late-morning `10:30` for visual inspection, adjustable via debug slider).
- **Collider Debug Wireframes:** Optional `F5` Rapier debug render line overlay verifying roads, sidewalks, ramps, and buildings match visuals within `0.05 m`.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P2-FR-01** | `worldToChunk(x, z)` maps every valid world coordinate `[-800, +800)` to `cx, cz ∈ [0..7]` and clamps out-of-bounds values safely. | Vitest unit test |
| **P2-FR-02** | Entering a new chunk updates desired rings: `3 × 3` chunks marked `active_physics`, outer `5 × 5` marked `visual_only`, others queued for `unload`. | Vitest unit test |
| **P2-FR-03** | Chunk builder processes at most `1` pending chunk load or collider creation per frame tick (configurable for tests). | Vitest unit test |
| **P2-FR-04** | Every chunk collider created in `PhysicsEngine` is registered under `ChunkKey` and removed via `world.removeRigidBody()` when leaving the `3 × 3` ring. | Headless Rapier integration test |
| **P2-FR-05** | `chunk:loaded` and `chunk:unloaded` events fire on `EventBus` with accurate `ChunkCoord` and `DistrictId`. | Vitest unit test |
| **P2-FR-06** | Visual geometry and physics colliders for roads, sidewalks (`0.18 m` curb height), and building footprints align within `±0.05 m`. | `F5` wireframe manual check + Rapier raycast test |
| **P2-FR-07** | Coastal boundary and outer map walls prevent leaving `[-800, +800]` (invisible barrier colliders on chunk perimeter `cx/cz ∈ {0, 7}`). | Headless Rapier raycast test |
| **P2-FR-08** | Missing GLB entries in `asset_manifest.json` automatically fall back to exact-dimension placeholder low-poly boxes with warning log (never crashes boot). | Vitest unit test |

---

## 6. Technical Requirements

- **Chunk Dimensions:** `200 m × 200 m`, world origin at `(0, 0, 0)`.
- **Road Standards:** Two-lane residential (`10 m` wide), four-lane arterial (`16 m` wide), sidewalk width (`3.0 m`), curb elevation (`0.18 m`) for consistent Phase 03 autostep and Phase 04 suspension.
- **Asset Format:** GLB/GLTF (`Y-up`, `-Z` forward, `1 unit = 1 m`), flat-shaded/palette-atlas materials (`MeshStandardMaterial` with `roughness: 0.85, metalness: 0.05`).
- **Rapier Colliders:** `Fixed` rigid bodies using `COLLISION_LAYER.STATIC_WORLD` (`0x0001`). Prefer `cuboid` for buildings/curbs; use `trimesh` solely for sloped Sunridge Hills road/terrain tiles.
- **GPU Disposal:** Every unloaded chunk must call `geometry.dispose()`, `material.dispose()` (for non-shared materials), and `instancedMesh.dispose()` via `SceneManager` disposal queue.
- **Fallback Safety Floor:** Keep a single low-priority fallback collider under the active spawn coordinate while initial chunks finish streaming so nothing falls into the void during load.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    Focus["Focus Position (Player or Debug Cam)"] --> Coord["worldToChunk(x, z)"]
    Coord --> SceneMgr["SceneManager (Streaming Orchestrator)"]
    Manifest["world_chunks.json & asset_manifest.json"] --> SceneMgr
    SceneMgr --> Queue["Load / Unload Queue (max 1 chunk/frame)"]
    Queue --> Cache["Asset Cache (GLB / Procedural Placeholder)"]
    Queue --> Physics["PhysicsEngine (StaticWorld 3x3 Ring)"]
    Queue --> Visual["WorldChunksView (R3F 5x5 Ring + InstancedMesh)"]
    SceneMgr --> Bus["EventBus (chunk:loaded / chunk:unloaded)"]
    Time["TimeOfDay"] --> Rig["LightingRig (Sun / Hemi / Fog)"]
    Physics --> DebugWire["DebugPhysicsOverlay (F5 Wireframe)"]
```

---

## 8. Module Dependencies

| Module | Role in Phase 02 | Dependencies |
| :--- | :--- | :--- |
| `SceneManager` | **Full Chunk Streaming & Cache** | `PhysicsEngine`, `EventBus`, `src/lib/math.ts`, manifests |
| `PhysicsEngine` | Adds `addStaticChunkColliders` / `removeChunkColliders` / `getDebugBuffers` | `@dimforge/rapier3d-compat` |
| `RenderingEngine` | Exposes active chunk render descriptors + `TimeOfDay` state | `SceneManager`, `TimeOfDay`, `three` |
| `GameEngine` | Calls `SceneManager.updateStreaming(focusPos)` and `TimeOfDay.update(dt)` | All core engine modules |

---

## 9. Expected Folder Structure

Additions/updates over Phase 01:

```text
public/assets/
├── manifests/
│   ├── world_chunks.json
│   └── asset_manifest.json
├── models/city/                    # Placeholder-ready GLB drop-in directory
└── textures/                       # Optional low-poly palette atlas PNG
src/
├── engine/
│   ├── ChunkLoader.ts              # Builds meshes, InstancedMesh & collider specs per chunk
│   ├── AssetCache.ts               # Ref-counted GLTFLoader + placeholder generator
│   └── TimeOfDay.ts                # Sun angle, hemisphere, fog interpolation
└── components/canvas/
    ├── WorldChunksView.tsx         # Renders active 5x5 chunk groups
    ├── LightingRig.tsx             # Directional sun + shadow camera + sky/fog
    ├── WaterPlane.tsx              # Coastal ocean surround
    └── DebugPhysicsOverlay.tsx     # F5 Rapier wireframe renderer
tests/
├── unit/
│   ├── ChunkMath.test.ts
│   └── SceneManager.test.ts
├── integration/
│   └── ChunkPhysicsLifecycle.test.ts
└── e2e/
    └── city-traversal.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `public/assets/manifests/world_chunks.json` — All 64 chunk entries with district, roads, buildings, props, landmarks, and spawn hints.
- `public/assets/manifests/asset_manifest.json` — Asset IDs, GLB paths, fallback box sizes, tri budgets, LOD flags.
- `src/engine/ChunkLoader.ts` — Converts chunk JSON descriptors into Three.js `Group` / `InstancedMesh` bundles and Rapier collider descriptors.
- `src/engine/AssetCache.ts` — Loads GLBs via Three `GLTFLoader` with ref-counting, fallback box builder, and disposal.
- `src/engine/TimeOfDay.ts` — Smooth solar cycle and fog/ambient preset calculator.
- `src/components/canvas/WorldChunksView.tsx` — Mounts/unmounts streamed chunk groups cleanly.
- `src/components/canvas/LightingRig.tsx`, `WaterPlane.tsx`, `DebugPhysicsOverlay.tsx`.
- `tests/unit/ChunkMath.test.ts`, `tests/unit/SceneManager.test.ts`, `tests/integration/ChunkPhysicsLifecycle.test.ts`, `tests/e2e/city-traversal.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/SceneManager.ts` — Replace flat plane stub with 8×8 chunk streaming orchestrator.
- `src/engine/PhysicsEngine.ts` — Add `Map<ChunkKey, RAPIER.RigidBody[]>`, static chunk collider helpers, and `world.debugRender()` helper.
- `src/engine/GameEngine.ts` — Wire `TimeOfDay`, `SceneManager.updateStreaming()`, and free-fly debug camera toggle (`F4`).
- `src/components/canvas/GameCanvas.tsx` — Swap `TestPlaneScene` for `WorldChunksView`, `LightingRig`, `WaterPlane`, and `DebugPhysicsOverlay`.
- `src/components/hud/DebugOverlay.tsx` — Add current `ChunkKey`, `DistrictId`, loaded visual/physics chunk counts, and draw call readout.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
// Additions in src/types/world.ts (re-exported via src/types/engine.ts)
export type ChunkRingState = 'unloaded' | 'visual_only' | 'active_physics';

export interface ChunkBuildingPlacement {
  assetId: string;
  position: [number, number, number]; // Chunk-local meters
  rotationY: number;
  scale: [number, number, number];
  colliderBox?: [number, number, number]; // Full width, height, depth
}

export interface ChunkPropCluster {
  assetId: string;
  matrices: number[]; // Flat 16-float matrices for InstancedMesh
}

export interface WorldChunkManifestEntry {
  key: ChunkKey;
  cx: number;
  cz: number;
  district: DistrictId;
  elevationM: number;
  hasSlopedTerrain: boolean;
  roadTileId: string;
  buildings: ChunkBuildingPlacement[];
  propClusters: ChunkPropCluster[];
  landmarks: string[];
}

export interface WorldChunksManifest {
  version: 1;
  worldSizeM: 1600;
  chunkSizeM: 200;
  gridCount: 8;
  chunks: WorldChunkManifestEntry[];
}
```

---

## 13. Component Responsibilities

- **`SceneManager`:** Computes desired `3 × 3` and `5 × 5` rings from focus coordinates, throttles builds to `1 chunk/frame`, emits `chunk:loaded` / `chunk:unloaded`, and triggers teardown of exited chunks.
- **`ChunkLoader`:** Pure factory building visual `THREE.Group` + `InstancedMesh` props and matching physics collider specs from a `WorldChunkManifestEntry`.
- **`AssetCache`:** Deduplicates GLB fetches, tracks reference counts across chunks, provides instant fallback primitives when GLBs are absent, and disposes assets when ref-count hits `0`.
- **`PhysicsEngine`:** Owns Rapier chunk collider lifetimes, ensures `STATIC_WORLD` bitmask, and supplies line buffers for `DebugPhysicsOverlay`.
- **`TimeOfDay`:** Maintains `timeOfDayHours` (`0..24`), returning sun direction, color, intensity, ambient tint, and fog distance.
- **`WorldChunksView`:** Declaratively attaches/detaches `THREE.Group` references provided by `SceneManager` without re-creating geometry in React render.

---

## 14. Implementation Sequence

1. Add `worldToChunk`, `chunkToWorldCenter`, and ring-calculation helpers in `src/lib/math.ts` + unit tests (`ChunkMath.test.ts`).
2. Author `world_chunks.json` (deterministic generator script can be run externally or JSON written directly) defining all 64 chunks across the 4 districts with connected road grid and coastal perimeter.
3. Author `asset_manifest.json` with low-poly building, road, prop, tree, and landmark dimensions matching [16_ASSET_PIPELINE.md](../16_ASSET_PIPELINE.md).
4. Extend `PhysicsEngine.ts` with `addChunkColliders()`, `removeChunkColliders()`, and `getDebugRenderBuffers()` + write `ChunkPhysicsLifecycle.test.ts`.
5. Build `AssetCache.ts` (placeholder fallback first, GLTF loader path wired) and `ChunkLoader.ts`.
6. Upgrade `SceneManager.ts` with ring state machine, per-frame load budget (`max 1`), and disposal queue + write `SceneManager.test.ts`.
7. Implement `TimeOfDay.ts`, `LightingRig.tsx`, `WaterPlane.tsx`, `WorldChunksView.tsx`, and `DebugPhysicsOverlay.tsx`.
8. Add free-fly debug camera (`F4`) to traverse all 4 districts and inspect streaming seams, sidewalks, ramps, and collider alignment (`F5`).
9. Run full validation suite (`tsc`, `eslint`, `vitest`, `next build`, Playwright traversal smoke).

---

## 15. Third-Party Packages Required

No new runtime packages beyond Phase 01 are strictly required. Uses already-planned:
- `three` (includes `GLTFLoader` under `three/examples/jsm/loaders/GLTFLoader.js`)
- `@react-three/fiber`, `@react-three/drei`
- `@dimforge/rapier3d-compat`

*Optional (deferred to Phase 12 or when Blender GLBs grow large):* `meshoptimizer` for compressed GLBs.

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `ChunkMath.test.ts`: Boundary coords (`-800`, `-200`, `0`, `+799.9`), ring sizes (`3×3 = 9` active, `5×5 - 3×3 = 16` visual-only inside interior, clamped at corners).
  - `SceneManager.test.ts`: Moving across chunk boundaries schedules exact loads/unloads, caps builds to 1/frame, falls back cleanly on missing GLB IDs.
- **Vitest Headless Integration:**
  - `ChunkPhysicsLifecycle.test.ts`: Load and unload all 64 chunks across 20 simulated cycles; assert final `activeColliderCount === 0` (excluding safety floor) and zero thrown Rapier errors.
- **Playwright E2E (`city-traversal.spec.ts`):**
  - Load Downtown center, sweep debug camera across all 4 districts, verify `chunk:loaded` increments, verify 0 console errors, capture screenshot of each district, assert canvas non-blank.
- **Manual Checks:** Inspect `F5` wireframe alignment over roads/curbs/ramps/buildings; fly across `cx=0` and `cx=7` borders to verify coastal/outer barriers.

---

## 17. Performance Requirements

| Metric | Budget (Downtown View, 1080p) |
| :--- | :--- |
| Sustained Desktop FPS | `60 FPS` (`<= 16.67 ms`) |
| Draw Calls | `<= 250` |
| Visible Triangles | `<= 250,000` |
| Chunk Load Spike (single chunk build) | `< 8 ms` (max 1 chunk per frame) |
| Net JS Heap Drift (20 load/unload cycles) | `< 5 MB` |
| Dangling Rapier Bodies / Colliders | `0` |

---

## 18. Potential Problems

1. **Streaming Frame Hitches:** Building geometry + Rapier TriMesh for a heavy Downtown chunk in one frame causes visible stutters. *Mitigation:* Enforce `1 chunk/frame`, prefer Box colliders over TriMesh, and batch props via `InstancedMesh`.
2. **Visual-to-Collider Drift:** Wrong pivot offset in GLB or placeholder box causes floating buildings or sunken wheels. *Mitigation:* Standardize bottom-center (`y = 0`) pivots and inspect with `F5` Rapier wireframe debug mode.
3. **Shadow Map Shimmering:** Huge directional shadow frustum across `1.6 km` makes low-poly shadows pixelated and jittery. *Mitigation:* Center a tighter `120 m × 120 m` shadow frustum around the player/focus position snapped to texel increments.
4. **GPU Memory Leaks on Rapid Traversal:** Forgetting to dispose dynamic geometries/textures inflates VRAM. *Mitigation:* Centralize disposal inside `SceneManager` + `AssetCache` ref-counting and verify with `renderer.info.memory` in `DebugOverlay`.

---

## 19. Error-Handling Strategy

- **Corrupt/Invalid `world_chunks.json`:** Validate schema on load; fail fast with a readable error banner via `error.tsx` logging the offending `ChunkKey`.
- **Missing or Failed GLB Fetch:** Catch HTTP 404/parse errors inside `AssetCache`, log once (deduplicated), and substitute exact-dimension flat-shaded fallback primitive so gameplay continues uninterrupted.
- **Out-of-Bounds Coordinates:** Clamp focus coordinates to `[-800, +799.9]` before ring calculation to prevent negative or `>= 8` chunk indices.

---

## 20. Acceptance Criteria

- [ ] All 64 chunks across the 4 districts are declared in `world_chunks.json` and load seamlessly via `SceneManager`.
- [ ] `3 × 3` active physics ring and `5 × 5` visual-only ring transition deterministically around the focus camera.
- [ ] Draw calls in Downtown center measure `<= 250` and visible triangles `<= 250,000`.
- [ ] Headless chunk lifecycle test runs 20 load/unload cycles with `0` dangling Rapier handles.
- [ ] Net JS heap drift across 20 streaming cycles stays `< 5 MB`.
- [ ] Visual meshes and `StaticWorld` colliders align within `±0.05 m` under `F5` wireframe review.
- [ ] `tsc --noEmit`, `eslint`, `vitest`, `next build`, and `city-traversal.spec.ts` all pass.

---

## 21. Completion Checklist

- [ ] `world_chunks.json` and `asset_manifest.json` created and validated.
- [ ] `SceneManager`, `ChunkLoader`, `AssetCache`, and `TimeOfDay` implemented cleanly with zero React imports.
- [ ] `WorldChunksView`, `LightingRig`, `WaterPlane`, and `DebugPhysicsOverlay` integrated.
- [ ] All 4 districts inspected visually via `F4` debug camera with screenshots archived.
- [ ] Phase 02 acceptance criteria signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** Requires working `GameEngine` 60 Hz loop, `EventBus`, `PhysicsEngine` (Rapier WASM + `STATIC_WORLD` layer), `RenderingEngine`, `GameCanvas`, and test harness.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Streamed *Solara Bay* 8×8 city with aligned static Rapier colliders (roads, curbs, sidewalks, buildings, Sunridge slopes, map perimeter walls).
2. Clean `SceneManager` API accepting any focus `Vec3` for streaming (player position in Phase 03, vehicle position in Phase 04).
3. Verified GPU/physics disposal with zero dangling handles across 20 cycles.
4. Verified `F5` Rapier wireframe debug tool and Downtown draw call budget `<= 250`.

Unblocks [PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md) and [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md).
