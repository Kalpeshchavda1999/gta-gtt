# 17 — Performance Optimization

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [01_REQUIREMENTS.md](./01_REQUIREMENTS.md) · [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) · [PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md)

---

## 1. Concrete Desktop Performance Budgets

Baseline target hardware: **mid-range desktop / modern laptop GPU** (e.g., integrated Intel Iris Xe / Apple M1 / GTX 1650 class) running Chrome/Edge/Firefox at **1920×1080**.

| Metric | Target Budget (High Preset) | Hard Ceiling (Do Not Exceed) |
| :--- | :---: | :---: |
| **Frame Rate** | `60 FPS` (`16.67 ms/frame`) | `≥ 45 FPS` worst-case dense downtown pursuit |
| **Draw Calls / Frame** | `≤ 150` | `250` |
| **Visible Triangles / Frame** | `≤ 150,000` | `250,000` |
| **Texture VRAM** | `≤ 128 MB` | `256 MB` |
| **JS Heap Memory** | `≤ 256 MB` | `400 MB` |
| **Rapier WASM Step Time** | `< 2.5 ms` | `< 4.0 ms` |
| **JS Simulation Tick (AI/Missions/HUD)** | `< 2.0 ms` | `< 3.5 ms` |
| **Initial Load to Interactive Title** | `< 3.0 s` (localhost) | `< 6.0 s` |
| **Garbage Collection Spikes** | Zero per-frame allocations in `useFrame` / physics tick | `> 1` minor GC per `10 s` |

---

## 2. Rendering Optimization Techniques

### 2.1 `InstancedMesh` & Static Batching
- **Street Props & Foliage:** Group repeated trees, streetlights, benches, bollards, cones, and hydrants per chunk into a single `THREE.InstancedMesh` per archetype—reducing hundreds of draw calls down to `1` per prop type per chunk.
- **Static Chunk Geometry:** Merge non-interactive buildings sharing the palette atlas per chunk (when not individually destructible) via `BufferGeometryUtils.mergeGeometries`.
- **Shared Materials:** Reuse a single `MeshStandardMaterial` (or `MeshLambertMaterial` on Low preset) backed by `atlas_solara_palette_v1.png` across the majority of world geometry.

### 2.2 Chunk Culling, Frustum Culling & Distance LOD
| Ring / Distance | Behavior |
| :--- | :--- |
| **`0 – 250 m` (Active `3×3` Chunks)** | LOD0 geometry, full physics colliders, shadows enabled, active NPC/traffic ticks |
| **`250 – 500 m` (Visual `5×5` Outer Ring)** | LOD1 simplified meshes, **no physics colliders**, shadow casting disabled, minimal/no AI ticks |
| **`> 500 m` (Beyond `5×5`)** | Unmounted and disposed (hidden behind subtle coastal horizon fog) |

- Keep `frustumCulled = true` on every mesh and compute accurate bounding spheres after geometry merges.
- Tune **atmospheric distance fog** (`THREE.Fog`) to blend the `5×5` outer chunk edge seamlessly into the sky dome.

### 2.3 Shadows & Lighting
- Use **one** directional sun light with a tight shadow frustum (`±60 m` to `±100 m` snapping to texel increments around the player) to prevent shimmering.
- Use `THREE.PCFSoftShadowMap` on Medium/High and disable real-time shadows on Low preset (use cheap blob shadow decals under vehicles/characters instead).
- Avoid dynamic point lights on traffic cars at scale; use emissive headlight cones/sprites and reserve at most `2–4` dynamic lights for hero effects.

---

## 3. Object Pooling Strategy

Avoid allocating/destroying Three.js objects, Rapier bodies, or particle meshes during gameplay spikes:

| Pool | Pre-allocated Size | Behavior |
| :--- | :---: | :--- |
| **Pedestrian NPC Pool** | `40` active max | Recycle instances outside spawn radius; reset animation, path index, and health on respawn |
| **Traffic Vehicle Pool** | `30` active max | Recycle despawned cars onto lane entry nodes ahead of player |
| **Police Unit Pool** | `12` units max | Activated proportionally by wanted stars (1–5) |
| **Particle Pool (Dust, Sparks, Smoke)** | `1` `InstancedMesh` (`500` slots) | Ring-buffer cursor updates position/scale/alpha matrices in place |
| **Audio Source Pool** | `16` Web Audio nodes | Recycle shortest-remaining or lowest-priority SFX channel |

---

## 4. React & R3F Re-Render Avoidance

| Rule | Why It Matters |
| :--- | :--- |
| **Never call `setState` inside `useFrame`** | React reconciliation at 60 Hz destroys frame pacing and spikes GC |
| **Mutate Three.js `Object3D` via `useRef`** | Zero React virtual DOM diffing for moving player, vehicles, camera, and NPCs |
| **Transient Zustand reads (`getState()` / `subscribe`)** | Inside `useFrame`, read `store.getState().key` directly without subscribing the component |
| **Throttle UI pushes (`HudModule`)** | Push text/bar updates at `10 Hz` (speedometer/radar DOM refs at `20–30 Hz`) |
| **Reuse Scratch Math Objects** | Pre-allocate module-level `_vec3`, `_quat`, `_mat4` helpers instead of `new THREE.Vector3()` inside hot loops |

---

## 5. GPU Disposal Checklist

Every unloadable chunk, temporary effect, or destroyed entity must pass this cleanup check to avoid VRAM leaks over long play sessions:

- [ ] Remove object from parent `THREE.Scene` / `Group`
- [ ] For `THREE.Mesh` / `THREE.InstancedMesh`: call `mesh.geometry.dispose()` **only if not still referenced in `AssetCache`**
- [ ] For unique materials: call `material.dispose()` (skip shared palette material unless shutting down)
- [ ] For unique textures / `CanvasTexture` / `RenderTarget`: call `texture.dispose()`
- [ ] Remove associated Rapier rigid bodies via `world.removeRigidBody(body)`
- [ ] Clear JS array/map references and event listeners (`AbortController` / unsubscribe callbacks)
- [ ] Verify VRAM & `renderer.info.memory` (`geometries`, `textures`) remain **flat** after traveling across chunks and back 5 times

---

## 6. Graphics Presets (Fallback Tiers)

Configurable in Settings (persisted in `sb_settings_v1` Cookie):

| Setting | Low | Medium | High (Default) | Ultra |
| :--- | :---: | :---: | :---: | :---: |
| **Pixel Ratio (`dpr`)** | `1.0` | `1.0` | `Math.min(dpr, 1.5)` | `Math.min(dpr, 2.0)` |
| **Shadows** | Off (blob shadows) | `1024×1024` | `2048×2048` | `4096×4096` |
| **Antialiasing** | Off | On | On | On |
| **Visual Chunk Ring** | `3×3` (`300 m`) | `5×5` (`400 m`) | `5×5` (`500 m`) | `5×5+` (`650 m`) |
| **Max Active NPCs / Traffic** | `16 / 12` | `24 / 20` | `40 / 30` | `48 / 36` |
| **Particles** | Reduced | Standard | Full | Full |
| **Post-Processing** | None | None | Optional Bloom | Bloom + Tone Map |

---

## 7. Profiling Workflow

Use this repeatable checklist in Phase 12 (and whenever frame time regresses):

1. **In-Game Telemetry (`F3` Overlay):** Check FPS, frame ms, physics step ms, draw calls, triangles, active chunks, and `renderer.info.memory`.
2. **Stats.js / `r3f-perf` (Dev Only):** Monitor real-time frame-time spikes while driving across district borders.
3. **Chrome DevTools Performance Tab:** Record `10 s` of driving Downtown -> Harborfront -> back; inspect Long Tasks (`> 16 ms`), scripting vs rendering vs GC share.
4. **Chrome DevTools Memory Tab:** Take heap snapshots before and after driving a full loop; verify detached Three.js nodes do not accumulate.
5. **Spector.js (WebGL Capture):** Capture a single dense Downtown frame to audit redundant shader binds, state changes, and unexpected draw calls.

---

## 8. Cross-References

- Non-functional performance requirements: [01_REQUIREMENTS.md](./01_REQUIREMENTS.md)
- Zustand subscription boundaries for UI: [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md)
- Physics step & chunk collider streaming: [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md)
- Phase 12 optimization blueprint: [PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md)
