# 05 — Game World Design: Solara Bay

> **Document Scope:** Canonical spatial layout, district topology, road network, chunk streaming grid, lighting/day-night mood, and low-poly visual palette for *Solara Bay*.  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) · [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) · [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)

---

## 1. World Overview & Coordinate System

**Solara Bay** is a compact, sunny coastal low-poly open-world city designed to feel dense, readable, and fast to traverse in a desktop browser without long empty stretches.

| Property | Value | Notes |
| --- | --- | --- |
| Playable Footprint | `1,600 m × 1,600 m` (`2.56 km²`) | Surrounded by a visual ocean skirt and low distant mountain ring |
| Coordinate System | Right-handed, Y-up (`1 unit = 1 m`) | Matches Three.js, Rapier 3D, and glTF/Blender export (`-Z` forward) |
| World Bounds | `x ∈ [0, 1600]`, `z ∈ [0, 1600]` | World center at `(800, 0, 800)` |
| Elevation Range | `y ∈ [-4, 62] m` | Sea level at `y = 0 m`; Harborfront docks at `y = 2.0 m`; Sunridge peak at `y = 62 m` |
| Chunk Grid | `8 × 8` (`64` chunks) | Each chunk is `200 m × 200 m` |
| Outer Boundary | Natural ocean seawalls, cliff faces, and highway barrier ends | Soft warning at `15 m` from edge; physical barrier at playable limit |

### 1.1 District Allocation

The 64 chunks are partitioned into four distinct districts arranged around a central coastal bay boulevard loop so players can drive from any district to another in **35–55 seconds** at city cruising speed.

| District | Grid Coverage (`cx`, `cz`) | Chunks | Elevation | Identity & Atmosphere |
| --- | --- | --- | --- | --- |
| **Sunridge Hills** | `cx: 0–3, cz: 0–3` (NW) | 16 | `14 m – 62 m` | Winding hillside switchbacks, stucco villas, palm terraces, scenic overlook, private driveways |
| **Downtown** | `cx: 4–7, cz: 0–3` (NE) | 16 | `4 m – 12 m` | High-density mid/high-rise towers, glass-flat plazas, arterial avenues, central bank, police HQ |
| **Harborfront** | `cx: 0–3, cz: 4–7` (SW) | 16 | `0 m – 6 m` | Coastal boardwalk, marina slips, pier market, lighthouse, beach strip, sunset promenade |
| **Industrial Flats** | `cx: 4–7, cz: 4–7` (SE) | 16 | `2 m – 8 m` | Shipping container yard, cargo cranes, warehouses, rail spur, stunt ramp yard, impound lot |

---

## 2. Solara Bay Map & Zone Diagram

```mermaid
flowchart TD
    subgraph GRID["Solara Bay — 1.6 km x 1.6 km (8x8 Chunks, 200 m each)"]
        direction TB
        subgraph NORTH["North Row (cz 0..3)"]
            SH["Sunridge Hills (NW: cx 0..3, cz 0..3)<br/>Villas, Switchbacks, Overlook, Safe House #2"]
            DT["Downtown (NE: cx 4..7, cz 0..3)<br/>Towers, Bank, Police HQ, Safe House #1, Garage #1"]
        end
        subgraph SOUTH["South Row (cz 4..7)"]
            HF["Harborfront (SW: cx 0..3, cz 4..7)<br/>Marina, Boardwalk, Lighthouse, Pier, Garage #2"]
            IF["Industrial Flats (SE: cx 4..7, cz 4..7)<br/>Container Yard, Cranes, Warehouses, Impound Lot"]
        end
        SH <-->|"Hillcrest Ave (2-lane)"| DT
        SH <-->|"Coastline Hwy (4-lane)"| HF
        DT <-->|"Bayfront Blvd (4-lane)"| IF
        HF <-->|"Dockside Ring Rd (4-lane)"| IF
        SH <-.->|"Central Overpass / Grand Cross"| IF
        DT <-.->|"Marina Connector Bridge"| HF
    end
```

---

## 3. District Specifications

### 3.1 Harborfront (SW)
- **Playstyle focus:** Sightseeing, coastal cruising, boat-slip deliveries, chase escapes along the boardwalk.
- **Street profile:** Wide pedestrian promenade bordering the bay, palm-lined dual carriageway, brick-colored boardwalk edges.
- **Key sightline:** The red-and-white striped **Solara Lighthouse** at the SW pier end guides orientation from anywhere along the southern coast.

### 3.2 Downtown (NE)
- **Playstyle focus:** High-speed grid intersections, police pursuits, bank/heist-style mission hubs, garage access.
- **Street profile:** Orthogonal grid aligned to chunk boundaries (`200 m` block spacing with `100 m` internal secondary alleys).
- **Key sightline:** **Solara Tower** (stepped low-poly skyscraper, `96 m` tall) serves as the central skyline compass.

### 3.3 Sunridge Hills (NW)
- **Playstyle focus:** Hairpin driving, time trials, rooftop/overlook jump spots, evading police via narrow side roads.
- **Street profile:** Curved terraced roads with guardrails on outer bends, `8%–14%` controlled grades (well within vehicle climb capability).
- **Key sightline:** **Sunridge Overlook Arch** at `(310, 58, 220)` overlooks the entire bay.

### 3.4 Industrial Flats (SE)
- **Playstyle focus:** High-speed drifts, warehouse ambushes, container maze evasion, stunt ramps, vehicle impound retrieval.
- **Street profile:** Wide apron lanes for heavy turns, long straight freight corridors, loading bay cut-ins.
- **Key sightline:** Twin orange **Gantry Cranes** at the eastern container terminal (`1380, 0, 1280`).

---

## 4. Road Network Topology

All roads snap to a consistent metric cross-section so `TrafficAiSystem`, `NpcAiSystem`, and `PhysicsEngine` share exact lane/sidewalk geometry.

| Road Class | Total Width | Lanes | Lane Width | Sidewalk Width | Curb Height | Max Speed Limit | Primary Districts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Bayfront Arterial (4-Lane)** | `24 m` | 2 + 2 + `2 m` median | `3.5 m` | `4.0 m` each | `0.18 m` | `72 km/h` (`20 m/s`) | Ring loop & Downtown spine |
| **District Collector (2-Lane)** | `15 m` | 1 + 1 | `3.5 m` | `4.0 m` each | `0.18 m` | `54 km/h` (`15 m/s`) | Downtown, Harborfront, Industrial |
| **Hillside Road (2-Lane Tight)** | `11 m` | 1 + 1 | `3.2 m` | `2.3 m` (one-side path + guardrail) | `0.15 m` | `45 km/h` (`12.5 m/s`) | Sunridge Hills |
| **Service Alley / Pier Lane** | `6 m` | 1 shared | `6.0 m` | None (bollard edge) | `0.0 m` | `29 km/h` (`8 m/s`) | Downtown blocks, Industrial, Docks |

### 4.1 Intersections & Sidewalks
- **Intersection Types:**
  - **4-Way Signalized:** Placed on Arterial ↔ Arterial and Arterial ↔ Collector junctions (12 total). Equipped with traffic light phase timers (`Green -> Yellow -> All-Red`).
  - **4-Way Stop / Priority:** Placed on interior Collector junctions (16 total). East-West carries priority when no signal is mounted.
  - **3-Way T-Junctions:** Used at Harborfront pier access, Sunridge switchbacks, and Industrial yard entrances.
- **Crosswalks:** Zebra-striped markings at all signalized junctions (`3.5 m` wide), linked to pedestrian `WaitCrosswalk` nodes (see [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md)).
- **Curb Ramps:** Every crosswalk includes a `1:8` slope curb ramp so kinematic pedestrians, bicycles/motorcycles, and vehicles transition smoothly without snagging.
- **Vertical Clearance:** Bridges and overpasses maintain a minimum `6.5 m` clear height above road surface.

---

## 5. Landmarks, Safe Houses, Garages & Key POIs

| POI Name | Type | District | Chunk `(cx, cz)` | World Coords `(x, y, z)` | Gameplay Role |
| --- | --- | --- | --- | --- | --- |
| **Solara Tower** | Landmark | Downtown | `(5, 2)` | `(1100, 6, 480)` | Skyline anchor; high-value delivery drop-off |
| **Solara Central Bank** | Landmark | Downtown | `(6, 1)` | `(1280, 6, 300)` | Mission target & heat escalation hub |
| **Solara Police HQ** | Service / Landmark | Downtown | `(4, 2)` | `(920, 6, 540)` | Police vehicle spawn & Busted respawn point |
| **Solara General Hospital** | Service | Downtown | `(5, 3)` | `(1040, 5, 660)` | Wasted respawn point & med-kit vendor |
| **Bayfront Safe House #1** | Safe House | Downtown | `(4, 1)` | `(860, 6, 280)` | Initial player spawn, manual save terminal, wardrobe |
| **Sunset Ridge Villa** | Safe House | Sunridge Hills | `(2, 1)` | `(460, 42, 290)` | Unlockable safe house (Level 3), save + health restore |
| **Downtown Garage #1** | Garage | Downtown | `(6, 2)` | `(1320, 6, 440)` | Vehicle storage, repair (`$150`), respray (`$100`) |
| **Harbor Customs Garage #2** | Garage | Harborfront | `(2, 5)` | `(480, 3, 1080)` | Coastal garage & motorcycle tuning bay |
| **Solara Lighthouse** | Landmark | Harborfront | `(0, 7)` | `(90, 2, 1490)` | Iconic vista, race finish line, collectible cache |
| **Marina Pier Market** | Landmark | Harborfront | `(1, 6)` | `(300, 2, 1300)` | Pedestrian hub, courier pickup point |
| **Sunridge Overlook Arch** | Landmark | Sunridge Hills | `(1, 1)` | `(310, 58, 220)` | Stunt jump overlook & time-trial start |
| **East Terminal Container Yard** | Landmark | Industrial Flats | `(6, 6)` | `(1380, 2, 1280)` | Stealth/evasion maze, mission ambush arena |
| **Industrial Impound Lot** | Service | Industrial Flats | `(5, 5)` | `(1100, 3, 1080)` | Recover destroyed/impounded owned vehicles |

---

## 6. Chunk Grid & Streaming Radii

The `SceneManager` divides Solara Bay into 64 deterministic chunks identified by `chunk_${cx}_${cz}` (`cx, cz ∈ [0..7]`). Every static mesh, road segment, prop group, collider descriptor, and spawn graph node belongs to exactly one chunk.

### 6.1 Chunk States & Radii

Measured as Chebyshev distance (grid ring) and Euclidean radius from the player's current world position:

| Chunk State | Distance from Player | Rendered Geometry | Physics Colliders | AI & Spawners | Max Chunks Active |
| --- | --- | --- | --- | --- | --- |
| **Active** | `0 – 300 m` (3×3 inner ring) | Full-detail GLB, shadows, animated props | Static trimesh/box colliders loaded in Rapier | Pedestrians, traffic, mission props active | `9` |
| **Visual (LOD)** | `300 – 700 m` (5×5 outer ring) | Merged low-LOD impostor buildings & roads, no shadows | Unloaded (except road-border safety slabs on ring edge) | Despawned / pooled | `16` |
| **Unloaded** | `> 700 m` | Distant skyline silhouette billboard only (for hero landmarks) | Unloaded | Unloaded | `39` |

### 6.2 Streaming Hysteresis
To prevent thrashing when a player drives back and forth across a `200 m` chunk border:
- **Load threshold:** Enter Active when distance to chunk center `< 290 m`.
- **Unload threshold:** Demote Active → Visual when distance `> 330 m` (`40 m` hysteresis band).
- **Frame budget:** At most **1 chunk load/unload** is processed per rendered frame, with collider registration amortized inside `SceneManager` (see [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) and [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)).

---

## 7. Day-Night Cycle & Lighting Mood

Solara Bay supports a configurable **24-minute real-time day-night cycle** (`1 in-game hour = 60 real seconds`), starting at golden morning **`09:30`** on a new game. Time progression can be paused or locked to a preset from Settings (useful for screenshots and QA).

| Time Window | Phase | Sun Elevation | Key Light Color | Sky / Zenith Color | Ambient / Fog | Mood |
| --- | --- | --- | --- | --- | --- | --- |
| `05:30 – 07:30` | Dawn | `0° – 18°` | `#FFAA78` | `#5B87B5` | Warm coral haze (`#F2C6A6`) | Calm coastal wake-up |
| `07:30 – 16:30` | Day | `18° – 68°` | `#FFF6E0` | `#4FA3E3` | Crisp pale blue (`#CBE6F7`) | Signature bright low-poly |
| `16:30 – 19:30` | Golden Hour | `18° – 0°` | `#FF9650` | `#4F6DA8` | Amber horizon glow (`#F5B885`) | High-contrast postcard look |
| `19:30 – 21:00` | Dusk | `-5° – -15°` | `#8070B8` | `#242B52` | Indigo mist (`#3A3F68`) | Streetlights & headlights fade on |
| `21:00 – 05:30` | Night | Moonlight `28°` | `#9BB8E8` | `#0F1629` | Deep navy fog (`#1A233A`) | High-readability emissive windows & neon signs |

### 7.1 Night Lighting Rules
- **Headlights & Brakelight:** Real `SpotLight` only on the player's driven vehicle; NPC traffic uses additive emissive light-cone planes to protect WebGL2 fill-rate.
- **Streetlamps & Windows:** Baked/emissive material swap driven by a single shared uniform (`uNightFactor ∈ [0, 1]`).
- **Shadow Map:** Single `2048 × 2048` directional shadow map snapped to a texel grid centered on the player (`80 m` frustum coverage on High preset).

---

## 8. Low-Poly Palette & Biome Specification

Solara Bay uses a **flat-shaded / vertex-palette low-poly art direction** driven by a single `512 × 512` color atlas (see [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md)). Every district has a distinct value and hue split for instant spatial navigation.

| Surface / Biome | Primary Hex | Secondary / Accent Hex | Roughness | Usage |
| --- | --- | --- | --- | --- |
| Ocean Water | `#1E88B5` | `#63C5DA` (shore foam) | `0.25` | Animated low-poly displaced sea plane |
| Beach Sand | `#E8D4A2` | `#D4BC82` | `0.95` | Harborfront shoreline |
| Asphalt Road | `#3A3F47` | `#E6E8EC` (lane paint) | `0.90` | Universal road mesh |
| Concrete Sidewalk | `#BFC5CC` | `#9AA2AC` (curb bevel) | `0.88` | Walkable paths, plazas |
| Sunridge Hills Grass | `#6FA355` | `#88B86A` | `0.92` | Hillside terrain, parks |
| Villa Stucco | `#F4EDE1` | `#D96B4F` (terracotta roof) | `0.85` | Sunridge Hills residences |
| Downtown Towers | `#8AA6BC` | `#4E667A` (glass tint) | `0.35 / 0.70` | Mid/high-rise commercial facades |
| Harborfront Boardwalk | `#A9744F` | `#2FA8A2` (awnings) | `0.82` | Pier decking, market stalls |
| Industrial Steel | `#5D656D` | `#E07A2B` / `#C83E3B` (containers) | `0.65` | Warehouses, cranes, freight |
| Emergency / Police | `#F5F7FA` | `#1C2A44` + `#2979FF` / `#FF3D57` | `0.35` | Police cruisers, HQ, beacons |

---

## 9. Related Documents

- [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) — `SceneManager` chunk lifecycle orchestration
- [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) — Sidewalk & road spline placement rules
- [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) — Mission POI coordinates
- [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) — Static chunk collider registration
- [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) — Palette atlas and Blender export rules
