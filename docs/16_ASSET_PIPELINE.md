# 16 — Asset Pipeline (Blender → GLB/GLTF → Three.js)

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) · [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) · [PHASE_02_CITY_ENVIRONMENT.md](./phases/PHASE_02_CITY_ENVIRONMENT.md) · [PHASE_12_OPTIMIZATION.md](./phases/PHASE_12_OPTIMIZATION.md)

---

## 1. Visual Style & Blender Authoring Standards

*Solara Bay* uses a cohesive, crisp **low-poly flat/palette-shaded** visual style inspired by sunlit coastal California cities—maximizing readability, charm, and 60 FPS browser performance while keeping art production lean.

| Rule | Standard |
| :--- | :--- |
| **Scene Units** | Metric (`1 Blender unit = 1 meter`), Unit Scale `1.0` |
| **Orientation** | Export with **+Y Up**, **-Z Forward** (matches Three.js and Rapier) |
| **Transforms Applied** | Always run `Ctrl+A → Apply Rotation & Scale` before exporting |
| **Pivot / Origin Placement** | Buildings/props: **bottom center** (`Y = 0`). Vehicles: **center bottom between axles** (`Y = 0`). Characters: **between feet** (`Y = 0`). Wheels: **axle center**. |
| **Shading** | Flat shading (`Shade Flat`) with crisp edges; optional slight bevels only on hero vehicles/landmarks |
| **Materials & Textures** | Shared **color-palette atlas PNG** (`512×512` or `1024×1024`) with UV islands snapped to palette swatches—minimizes draw calls and material switches |
| **Vertex Colors** | Supported as optional tint/AO baking layer; keep UV channel 0 clean for atlas |
| **Collider Naming** | Separate simplified meshes prefixed with `COL_` (e.g., `COL_building_downtown_01`) so loaders extract Rapier colliders and hide them from rendering |

### 1.1 Low-Poly Triangle Budgets per Asset Class

| Asset Class | Max Triangles (LOD0) | Max Triangles (LOD1) | Material / Draw Call Target |
| :--- | :---: | :---: | :--- |
| **City Chunk Ground / Roads** | `4,000` | `1,200` | `1–2` (shared atlas) |
| **Standard Building** | `300 – 1,200` | `100 – 400` | `1` (shared atlas) |
| **Hero Landmark** | `2,500 – 6,000` | `800 – 1,500` | `1–2` |
| **Street Props (lamp, bench, tree, sign)** | `50 – 300` | `20 – 100` | `1` (InstancedMesh) |
| **Sedan / SUV / Police Cruiser** | `1,800 – 3,500` | `600 – 1,200` | `2` (body + glass/emissive) |
| **Motorcycle** | `1,200 – 2,200` | `400 – 800` | `2` |
| **Player Character (rigged)** | `1,800 – 3,000` | N/A | `1` |
| **Pedestrian NPC (rigged/simple)** | `800 – 1,500` | `300 – 600` | `1` (Instanced/palette tint) |

---

## 2. GLB / GLTF Export Checklist

Before committing any `.glb` into `public/assets/models/`, verify every item:

- [ ] Format: **glTF Binary (`.glb`)** — single self-contained file per asset or district kit
- [ ] Selected Objects only (no stray lights, cameras, or reference planes)
- [ ] Transform: `+Y Up` checked
- [ ] Apply Modifiers: checked (triangulate optional; exporter handles it cleanly)
- [ ] UVs, Normals, Vertex Colors: exported as needed; strip unused tangent spaces
- [ ] Animations (characters only): bake NLA actions (`Idle`, `Walk`, `Run`, `Jump`, `Crouch`, `EnterVehicle`) at `30 FPS`
- [ ] File size check: props `< 100 KB`, buildings `< 250 KB`, vehicles `< 500 KB`, character `< 1 MB`
- [ ] No absolute texture paths embedded

---

## 3. Compression Options (Draco / Meshopt / KTX2)

| Method | Best For | Runtime Cost | Adoption Plan |
| :--- | :--- | :--- | :--- |
| **Uncompressed GLB** | Early phases (Phases 1–6), small low-poly meshes (`< 250 KB`) | Zero decode latency | Default during active development |
| **Meshopt (`EXT_meshopt_compression`)** | Final production bundle for props, buildings, vehicles, animations | Very fast WASM decode (~2–5 ms) | **Recommended** in Phase 12 for assets `> 200 KB` |
| **Draco (`KHR_draco_mesh_compression`)** | Large static terrain/landmark geometry | Higher decode latency & extra WASM decoder (~300 KB) | Optional fallback if Meshopt savings are insufficient |
| **KTX2 / Basis Universal** | Large photographic/gradient textures | Near-zero GPU upload, tiny VRAM | Not needed for flat palette atlases; adopt only if high-res textures are added later |

> Because *Solara Bay* is **localhost-only** with a shared palette atlas, keep Phases 1–11 uncompressed for zero-friction iteration, then evaluate Meshopt selectively in Phase 12.

---

## 4. Naming Conventions & Directory Layout

Pattern: `<category>_<district_or_type>_<name>_<variant>.glb` (lowercase `snake_case`, no spaces).

| Category | Directory | Example |
| :--- | :--- | :--- |
| Chunks | `public/assets/models/chunks/` | `chunk_03_04_downtown.glb` |
| Buildings | `public/assets/models/buildings/` | `bld_harbor_warehouse_01.glb` |
| Vehicles | `public/assets/models/vehicles/` | `veh_sedan_civic_01.glb`, `veh_police_cruiser_01.glb` |
| Characters | `public/assets/models/characters/` | `chr_player_default.glb`, `chr_npc_ped_01.glb` |
| Props | `public/assets/models/props/` | `prop_palm_tree_01.glb`, `prop_streetlight_01.glb` |
| Textures | `public/assets/textures/` | `atlas_solara_palette_v1.png` |
| Audio | `public/assets/audio/` | `sfx_engine_sedan_loop.ogg` |
| Manifest | `public/assets/manifest.json` | Single registry of all assets |

---

## 5. Asset Manifest JSON Schema

`AssetManager` reads `/assets/manifest.json` during boot so code references **logical asset IDs** rather than fragile hardcoded URLs.

```json
{
  "manifestVersion": 1,
  "paletteAtlas": "/assets/textures/atlas_solara_palette_v1.png",
  "assets": [
    {
      "id": "veh_sedan_civic_01",
      "category": "vehicle",
      "url": "/assets/models/vehicles/veh_sedan_civic_01.glb",
      "format": "glb",
      "compression": "none",
      "approxBytes": 184320,
      "preload": true,
      "lod": {
        "lod1Url": "/assets/models/vehicles/veh_sedan_civic_01_lod1.glb",
        "switchDistanceM": 90
      },
      "collider": {
        "type": "convex_hull",
        "meshPrefix": "COL_"
      }
    }
  ]
}
```

---

## 6. Asset Loading Pipeline Diagram

```mermaid
flowchart TD
    Manifest["Read /assets/manifest.json"] --> CacheCheck{"In AssetCache?"}
    CacheCheck -->|"Hit (refCount++)"| Clone["Return Clone / Shared Geometry"]
    CacheCheck -->|"Miss"| Source{"Real GLB Available?"}
    Source -->|"No (Early Phase / Fallback)"| Placeholder["Build Procedural Low-Poly Placeholder"]
    Source -->|"Yes"| Fetch["Fetch GLB via GLTFLoader (Abortable)"]
    Fetch --> Decode["Optional Meshopt / Draco Decode"]
    Decode --> Normalize["Normalize Scale, Extract COL_ Meshes, Apply Palette Material"]
    Normalize --> Store["Store Template in AssetCache (refCount = 1)"]
    Placeholder --> Store
    Store --> Mount["Mount into SceneManager / Chunk + Register Physics Colliders"]
    Mount --> DisposeCheck{"Chunk Unloaded & refCount == 0?"}
    DisposeCheck -->|"Yes"| Dispose["Dispose GPU Geometry, Materials, Textures & Clear Cache"]
```

---

## 7. Asset Caching & Disposal Lifecycle

- **Reference-Counted Cache (`AssetCache`):** Shared `BufferGeometry` and `Material` instances stay cached across identical props/vehicles. Instances clone only the `THREE.Group` transform wrapper (`SkeletonUtils.clone` for rigged characters).
- **Eviction Policy:** When a chunk unloads, decrement `refCount` for chunk-exclusive assets. Keep global preload assets (`player`, common vehicles, palette atlas) pinned in memory.
- **Explicit GPU Disposal:** On eviction (`refCount === 0`), recursively call `geometry.dispose()`, `material.dispose()`, and `texture.dispose()` (see disposal checklist in [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)).
- **Retry & Timeout:** Network fetches on localhost use an `AbortController` (`10 s` timeout) and up to 2 retries before falling back to a procedural placeholder mesh so missing art never blocks gameplay.

---

## 8. Placeholder Primitive Strategy (Early Phases)

To unblock engineering immediately in Phases 1–6 before final Blender models exist:

| Asset Class | Procedural Placeholder | Color Coding |
| :--- | :--- | :--- |
| Buildings | Extruded `BoxGeometry` with rooftop AC box | District palette (tan/coral/slate/concrete) |
| Roads / Sidewalks | Flat `PlaneGeometry` / thin `BoxGeometry` strips | Dark asphalt `#334155`, sidewalk `#cbd5e1`, markings `#facc15` |
| Vehicles | Box body + cabin wedge + 4 cylinders | Body color + tinted glass `#0f172a` |
| Player / NPCs | Capsule body + head sphere + visor band (shows facing) | Player `#f97316`, NPC muted pastels, Police `#1d4ed8` |
| Trees / Props | Stacked cones/icosahedron + cylinder trunk | Tropical greens `#22c55e` / `#15803d` |

Every placeholder matches the **exact physical bounding box & pivot** of its eventual GLB replacement, allowing drop-in art swaps with zero physics or gameplay code changes.

---

## 9. Cross-References

- World districts, chunk grid & palette: [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md)
- GPU disposal & instancing budgets: [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)
- Collider extraction & physics layers: [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md)
- Directory structure for `public/assets/`: [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md)
