# 15 — Physics Architecture (Rapier 3D)

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) · [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Engine Selection & WASM Lifecycle

*Solara Bay* uses **Rapier 3D** (`@dimforge/rapier3d-compat` for reliable Next.js bundler compatibility without manual WASM webpack hacks). All physics simulation lives inside `PhysicsEngine` (`src/engine/physics/PhysicsEngine.ts`)—completely decoupled from React components and R3F render loops.

### 1.1 Initialization & Next.js SSR Safety

1. **Client-Only Guard:** Rapier WASM is initialized exclusively inside a client-only module (`'use client'` boundary via dynamic `import()`). Never import `@dimforge/rapier3d-compat` at top level in Next.js Server Components.
2. **Explicit Async Init:** Call `await RAPIER.init()` once during `GameEngine.boot()` inside the Loading Screen before creating the `RAPIER.World`.
3. **Teardown / Disposal:** On unmount, level reset, or return to Title, call `world.free()` and clear all JS handle maps (`bodyHandles`, `colliderHandles`, `chunkColliders`) to prevent WASM heap leaks.

---

## 2. World Scale, Units & Coordinate Convention

| Property | Standard |
| :--- | :--- |
| **Linear Units** | `1.0 unit = 1.0 meter` |
| **Time Units** | Seconds (`s`) |
| **Mass Units** | Kilograms (`kg`) |
| **Coordinate System** | Right-handed, **Y-up**, `-Z` forward (matches Three.js and glTF/Blender export) |
| **Gravity** | `{ x: 0, y: -9.81, z: 0 }` m/s² (vehicles may apply minor extra downforce for arcade-sim feel) |
| **World Extents** | `1,600 m × 1,600 m` centered around `(0, 0, 0)` (`X, Z ∈ [-800, +800]`, 8×8 chunks of `200 m × 200 m`) |

---

## 3. Fixed Timestep Accumulator (60 Hz)

Physics runs deterministically at **60 Hz** (`FIXED_DT = 1 / 60 ≈ 0.01667 s`) regardless of monitor refresh rate (`60`, `120`, or `144 Hz`).

```ts
const FIXED_DT = 1 / 60;
const MAX_FRAME_DELTA = 0.05; // Clamp spiral-of-death on tab switch / lag spike
const MAX_STEPS_PER_FRAME = 3;

let accumulator = 0;

function onAnimationFrame(rawDeltaSec: number): void {
  const clampedDt = Math.min(Math.max(rawDeltaSec, 0), MAX_FRAME_DELTA);
  accumulator += clampedDt;

  let steps = 0;
  while (accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
    physicsEngine.step(FIXED_DT); // Pre-physics controllers -> world.step() -> post-physics events
    accumulator -= FIXED_DT;
    steps += 1;
  }

  // Interpolation factor for smooth visual rendering between physics ticks
  const alpha = accumulator / FIXED_DT;
  renderingEngine.syncTransforms(alpha);
}
```

### Rules
- Never pass raw `requestAnimationFrame` delta directly into `world.step()`.
- Always clamp `rawDeltaSec <= 0.05 s` so returning from a background tab never triggers hundreds of catch-up steps.
- When `pause` is active, stop advancing `accumulator`.

---

## 4. Collision Groups & Bitmask Table

Rapier encodes collision groups as a 32-bit integer: **high 16 bits = membership**, **low 16 bits = filter** (`(membership << 16) | filter`).

| Layer Name | Bit | Hex Value | Collides With (Filter) | Typical Usage |
| :--- | :---: | :---: | :--- | :--- |
| `StaticWorld` | `0` | `0x0001` | Player, Vehicle, Npc, Police, Projectile | Ground, roads, buildings, curbs, guardrails |
| `Player` | `1` | `0x0002` | StaticWorld, Vehicle, Npc, Police, Trigger | Player capsule collider |
| `Vehicle` | `2` | `0x0004` | StaticWorld, Player, Vehicle, Npc, Police, Trigger, Projectile | Cars, motorcycles, police cruisers |
| `Npc` | `3` | `0x0008` | StaticWorld, Player, Vehicle, Npc, Police, Projectile | Pedestrians |
| `Police` | `4` | `0x0010` | StaticWorld, Player, Vehicle, Npc, Police, Trigger, Projectile | Police officers & pursuit units |
| `Trigger` | `5` | `0x0020` | Player, Vehicle, Police | Mission checkpoints, garage zones, interaction sensors (`sensor: true`) |
| `Projectile` | `6` | `0x0040` | StaticWorld, Vehicle, Npc, Police | Future projectile/raycast queries |
| `WheelRay` | `7` | `0x0080` | StaticWorld (filter only) | Suspension raycasts ignore player/NPC/triggers |

> Sensors (`Trigger`) emit `CollisionEvent` notifications without applying physical impulse.

---

## 5. Body Types: Player vs. Vehicles vs. World

| Entity Class | Rapier Body Type | Collider Shape | Rationale |
| :--- | :--- | :--- | :--- |
| **Player (On Foot)** | `KinematicPositionBased` + `KinematicCharacterController` | Capsule (`radius = 0.35 m`, `halfHeight = 0.55 m`, total height `1.8 m`) | Crisp, responsive arcade movement, reliable slope climbing (`maxSlopeClimb = 45°`), automatic stair/curb autostep (`0.35 m`), zero unwanted tipping or sliding |
| **Player / Traffic Vehicles** | `Dynamic` rigid body + custom 4-wheel (or 2-wheel) **raycast suspension** | Compound/Convex chassis hull (`mass: 900–2200 kg`, low CoM offset `-0.35 m`) | Realistic weight transfer, drifts, ramps, collisions, and flipping resistance without unstable physical wheel joints |
| **Static City Chunks** | `Fixed` rigid body | Box primitives (buildings, curbs), simplified `TriMesh` for uneven terrain/hills | High performance, zero solver cost when idle |
| **Props (Crates, Cones)** | `Dynamic` (sleep enabled) | Box / Cylinder | Interactive polish; asleep by default until bumped |
| **Pedestrians (NPC)** | `KinematicPositionBased` (active) / `Dynamic` (ragdoll down state) | Capsule | Deterministic sidewalk pathing with minimal solver cost |
| **Mission Zones / Garages** | `Fixed` (`sensor: true`) | Cuboid / Cylinder | Zero-bounce overlap detection |

---

## 6. Chunk Collider Streaming & Disposal

Aligning physics with *Solara Bay*'s `8 × 8` chunk grid (`200 m × 200 m` each) keeps memory and broadphase cost bounded:

| Ring Around Player | Distance | Physics State | Visual State |
| :--- | :---: | :--- | :--- |
| **Active Physics Ring** | `3 × 3` chunks (up to `300 m`) | Static colliders loaded & active in Rapier broadphase | Full detail meshes |
| **Visual-Only Ring** | `5 × 5` chunks (excluding active) | **No Rapier colliders** (unloaded) | Low-detail / LOD meshes |
| **Unloaded Ring** | Beyond `5 × 5` | Disposed | Disposed / not mounted |

### Streaming Rules
- Track every created collider handle in `Map<ChunkKey, RAPIER.RigidBody[]>`.
- When unloading a chunk, iterate and call `world.removeRigidBody(body)` (which automatically removes attached colliders) and delete the map key.
- Budget collider creation to **max 1 chunk per frame** to eliminate traversal hitches.
- Always keep an emergency safety ground plane collider only under active fallback spawns so falling through an unstreamed edge is impossible.

---

## 7. Continuous Collision Detection (CCD), Sleeping & Solver Tuning

| Setting | Value / Policy | Reason |
| :--- | :--- | :--- |
| **CCD on Player** | `false` (handled via KCC sweep/cast) | KinematicCharacterController already sweeps against colliders |
| **CCD on Fast Vehicles** | `true` when speed `> 20 m/s` (`72 km/h`) or enabled on player-driven vehicles | Prevents tunneling through thin walls, guardrails, or narrow buildings |
| **CCD on Static / Slow NPCs** | `false` | Saves significant CPU time in WASM |
| **Sleeping** | Enabled for dynamic props and parked unattended vehicles | Keeps idle world solver cost near zero |
| **Solver Iterations** | `integrationParameters.numSolverIterations = 4` (default; bump to `6` only if stacked stability issues occur) | Hits `< 4 ms` WASM step budget |
| **Event Queue** | Drain `eventQueue.drainCollisionEvents(...)` once per fixed step, forward mapped IDs through `EventBus` | Zero JS closure allocation inside WASM loop |

---

## 8. Debug Wireframe Toggle

Pressing `F3` (or enabling in Dev/Debug settings) activates `PhysicsDebugRenderer`:
- Reads `const { vertices, colors } = world.debugRender()` from Rapier.
- Updates a single pre-allocated `THREE.LineSegments` `BufferGeometry` (zero per-frame mesh creation).
- Auto-disabled in normal gameplay and excluded from performance benchmark runs.

---

## 9. Web Worker Offloading Evaluation

| Option | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| **Main Thread (Selected for v1)** | Zero serialization overhead, trivial KCC/raycast sync with camera & rendering, works without `SharedArrayBuffer` / COOP/COEP headers | Shares 16.6 ms frame budget with JS & WebGL | **Adopt for Phases 1–12.** At `< 4 ms` step budget for low-poly *Solara Bay*, main-thread Rapier is fast, predictable, and simpler to debug. |
| **Web Worker (Deferred Option)** | Isolates physics spikes from render thread | Requires `postMessage` or `SharedArrayBuffer` (COOP/COEP headers), adds 1-frame latency, complicates synchronous raycasts | **Re-evaluate only if Phase 12 profiling** shows WASM step consistently exceeding `6 ms` on target hardware. |

---

## 10. Cross-References

- Player kinematic controller details: [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md)
- Vehicle raycast suspension tuning: [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md)
- Performance budgets & profiling: [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)
- ADR for Rapier 3D selection: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
- Canonical `IPhysicsEngine` contract: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
