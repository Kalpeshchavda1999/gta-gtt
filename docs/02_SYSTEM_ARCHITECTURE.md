# 02 — System Architecture

**Architecture Style:** Modular Monolith (17 bounded TypeScript modules)  
**Simulation Model:** Fixed-timestep headless engine (`60 Hz`, `dt = 1/60 s`, max accumulator clamp `0.05 s`)  
**State Projection:** Typed `EventBus` + direct tick orchestrator + throttled `Zustand` UI snapshots

---

## 1. Architectural Principles

1. **Strict Headless/Rendering Separation:** Gameplay simulation, physics, AI, missions, progression, and persistence live in pure TypeScript modules under `src/engine/`, `src/systems/`, `src/storage/`, and `src/network/`. None of these modules import React or R3F.
2. **Single Orchestrator (`GameEngine`):** Only `GameEngine` owns the simulation clock, fixed-step accumulator, lifecycle state (`Booting`, `Menu`, `Loading`, `Running`, `Paused`, `Disposed`), and deterministic tick ordering.
3. **Zero 60 FPS React Re-renders:** High-frequency transforms (player, vehicles, NPCs, camera) live inside mutable engine state and are pushed straight to Three.js objects via refs in `useFrame`. `Zustand` receives only low-frequency or UI-relevant snapshots (vitals, speed rounded, cash, objective, wanted stars).
4. **Local-First & Cloud-Free:** `StorageService` persists strictly to Cookies (settings), `localStorage` (UI prefs), and `IndexedDB` (full save slots). Zero external network calls occur during play.
5. **Multiplayer-Ready Seam:** `GameEngine` submits inputs and emits state through `IGameNetwork`, implemented in Phases 1–12 by `LocalLoopbackNetwork` with zero latency and zero sockets.

---

## 2. Diagram 1 — Overall System Architecture

```mermaid
flowchart TB
    subgraph Browser["Desktop Browser (localhost:3000)"]
        subgraph Shell["Next.js App Router & React UI Layer"]
            UI["Screens & Overlays (Title, Pause, Map, Save/Load)"]
            HUD["HudModule (React HUD Components)"]
            Zustand["Zustand Stores (UI Snapshots & Settings)"]
        end

        subgraph Render["Rendering Layer (R3F + Three.js + Drei)"]
            RE["RenderingEngine (R3F Canvas, Lights, PostFX)"]
            SM["SceneManager (8x8 Chunks, InstancedMesh, GLB Pool)"]
            CC["CameraController (Spring-Arm, Chase, Orbit)"]
        end

        subgraph Core["Headless Core & Simulation (TypeScript + Rapier WASM)"]
            GE["GameEngine (60 Hz Fixed-Step Orchestrator)"]
            EB["Typed EventBus"]
            IM["InputManager (Keyboard, Mouse, Pointer Lock)"]
            PE["PhysicsEngine (Rapier 3D WASM World)"]
            PC["PlayerController"]
            VC["VehicleController"]
            NPC["NpcAiSystem"]
            TRF["TrafficAiSystem"]
            POL["PoliceAiSystem"]
            MSN["MissionManager"]
            INV["InventoryManager"]
            PRG["ProgressionManager"]
        end

        subgraph Net["Networking Abstraction"]
            IGN["IGameNetwork Interface"]
            LLN["LocalLoopbackNetwork (Single-Player)"]
            FUT["Future: ColyseusNetwork (Post-Phase 12)"]
        end

        subgraph Persist["Local Storage Layer (No DB / No Cloud)"]
            STG["StorageService"]
            CK["Cookies (Graphics/Audio/Controls)"]
            LS["localStorage (UI Prefs)"]
            IDB["IndexedDB (Versioned Save Slots)"]
        end
    end

    UI --> Zustand
    HUD --> Zustand
    Zustand -->|"commands / settings"| GE
    GE -->|"throttled snapshots"| Zustand
    IM --> GE
    GE --> PE
    GE --> PC
    GE --> VC
    GE --> NPC
    GE --> TRF
    GE --> POL
    GE --> MSN
    GE --> INV
    GE --> PRG
    GE --> IGN
    IGN --> LLN
    IGN -.->|"future swap"| FUT
    GE <--> EB
    MSN <--> EB
    POL <--> EB
    INV <--> EB
    PRG <--> EB
    HUD <--> EB
    GE -->|"mutable refs"| RE
    GE -->|"chunk requests"| SM
    GE -->|"camera targets"| CC
    RE --> SM
    RE --> CC
    GE --> STG
    STG --> CK
    STG --> LS
    STG --> IDB
```

---

## 3. The 17 Modular Monolith Modules

| # | Module | Layer | Responsibility | Key Collaborators |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **`GameEngine`** | Core | Owns lifecycle, `60 Hz` accumulator loop, deterministic tick order, module registry, and `EventBus`. | All modules |
| 2 | **`RenderingEngine`** | Rendering | Configures R3F `<Canvas>`, WebGL2 renderer, tone mapping, shadows, lighting rig, and context-loss handling. | `SceneManager`, `CameraController`, `GameEngine` |
| 3 | **`SceneManager`** | Rendering | Manages **Solara Bay** `8 × 8` chunk scene graph, GLB asset cache, `InstancedMesh` batching, and GPU disposal. | `RenderingEngine`, `PhysicsEngine`, `GameEngine` |
| 4 | **`InputManager`** | Core | Captures keyboard/mouse/Pointer Lock events, applies rebindings/sensitivity, outputs `IPlayerInput` snapshots. | `GameEngine`, `StorageService` |
| 5 | **`PlayerController`** | Simulation | Kinematic Rapier capsule movement, 11-state FSM, slope/step handling, interaction raycast/proximity checks. | `PhysicsEngine`, `VehicleController`, `CameraController` |
| 6 | **`CameraController`** | Rendering/Sim | Third-person spring-arm collision avoidance, vehicle chase/orbit/look-back modes, shake, FOV impulses. | `PhysicsEngine`, `PlayerController`, `VehicleController` |
| 7 | **`PhysicsEngine`** | Simulation | Rapier 3D WASM lifecycle, fixed `dt = 1/60 s` step, collision groups, raycasts, chunk collider streaming. | `PlayerController`, `VehicleController`, `SceneManager` |
| 8 | **`VehicleController`** | Simulation | Raycast wheel suspension, car/motorcycle tuning, drift/handbrake, damage states, seat alignment, enter/exit. | `PhysicsEngine`, `PlayerController`, `PoliceAiSystem` |
| 9 | **`NpcAiSystem`** | Simulation | Pedestrian sidewalk/crosswalk nav-graph FSM, chunk-based pooling, near/far/culled simulation LOD ticks. | `SceneManager`, `PhysicsEngine`, `PoliceAiSystem` |
| 10 | **`TrafficAiSystem`** | Simulation | Lane-spline traffic vehicles, intersection signals, right-of-way, obstacle avoidance, pooling & despawn. | `SceneManager`, `PhysicsEngine`, `VehicleController` |
| 11 | **`PoliceAiSystem`** | Simulation | 5-star wanted escalation, offense triggers, LOS & last-known-position memory, pursuit FSM, roadblocks, busted. | `PlayerController`, `VehicleController`, `NpcAiSystem` |
| 12 | **`MissionManager`** | Gameplay | Loads/validates JSON missions, drives lifecycle FSM, evaluates 7 objective types, checkpoints, rewards. | `ProgressionManager`, `InventoryManager`, `PoliceAiSystem` |
| 13 | **`InventoryManager`** | Gameplay | Item definitions, inventory slots, stack limits, equip/use actions, garage/owned vehicle registry. | `ProgressionManager`, `StorageService`, `EventBus` |
| 14 | **`ProgressionManager`** | Gameplay | Cash, XP/levels, health/armor/stamina, unlock tiers, death/busted penalties and respawn coordination. | `MissionManager`, `InventoryManager`, `StorageService` |
| 15 | **`HudModule`** | UI | Bridges `EventBus` + throttled `Zustand` slices to React HUD widgets (radar, vitals, stars, objective, speed). | `Zustand`, `EventBus`, `GameEngine` |
| 16 | **`StorageService`** | Persistence | Unified API over Cookies (settings), `localStorage` (UI prefs), `IndexedDB` (versioned saves, backup/restore). | `GameEngine`, `ProgressionManager`, `InventoryManager` |
| 17 | **`IGameNetwork`** (`LocalLoopbackNetwork`) | Networking | Abstract input/state/event sync boundary; runs in-process loopback in Phases 1–12; future Colyseus adapter. | `GameEngine`, `PlayerController`, `VehicleController` |

---

## 4. Diagram 2 — Component Architecture & Communication Bus

```mermaid
flowchart LR
    subgraph Simulation["Headless Simulation Tick (60 Hz)"]
        GE["GameEngine"]
        SYS["Controllers & AI Systems"]
        DATA["Mutable WorldState Buffers"]
    end

    subgraph Bus["Typed EventBus (Domain Events)"]
        EV["emit() / on()"]
    end

    subgraph Bridge["Snapshot Bridge (10-15 Hz or on change)"]
        SNAP["HudSnapshotProducer"]
        ZS["Zustand Stores"]
    end

    subgraph View["React & Three.js Consumers"]
        R3F["R3F useFrame() Mesh Sync"]
        REACT["React HUD & Menus"]
    end

    GE -->|"direct step(dt)"| SYS
    SYS -->|"in-place writes"| DATA
    SYS -->|"discrete events (e.g. mission:complete)"| EV
    EV -->|"cross-system reaction"| SYS
    EV --> SNAP
    DATA -->|"read transforms every frame"| R3F
    DATA -->|"throttled sample"| SNAP
    SNAP -->|"immutable partial slice"| ZS
    ZS -->|"selector subscription"| REACT
```

### Communication Rules

| Channel | Frequency | Allowed Payloads | Prohibited |
| :--- | :--- | :--- | :--- |
| **Direct Tick Orchestrator** | `60 Hz` fixed | Method calls with `dt`, `IPlayerInput`, mutable transform buffers | React `setState`, DOM mutations |
| **Typed `EventBus`** | Discrete / event-driven | `IGameEvent` variants (`vehicle:entered`, `wanted:changed`, `mission:completed`, `player:wasted`) | Per-frame position spam |
| **`Zustand` Snapshots** | `10–15 Hz` or on discrete change | Immutable flat UI slices (health, armor, cash, speed km/h, active objective, toast queue) | Raw Three.js objects, Rapier handles |

---

## 5. Diagram 3 — Game Initialization Sequence

```mermaid
sequenceDiagram
    actor User
    participant Next as "Next.js Shell"
    participant STG as "StorageService"
    participant GE as "GameEngine"
    participant PE as "PhysicsEngine (Rapier WASM)"
    participant RE as "RenderingEngine (R3F)"
    participant SM as "SceneManager"
    participant NET as "IGameNetwork (LocalLoopback)"

    User->>Next: Open http://localhost:3000
    Next->>STG: Load Cookies (settings) & localStorage (UI prefs)
    STG-->>Next: Settings & UIPrefs (or validated defaults)
    Next->>GE: bootstrap(config)
    GE->>NET: connect(sessionConfig)
    NET-->>GE: connected (LocalLoopback mode)
    GE->>PE: init() (load Rapier WASM module)
    PE-->>GE: PhysicsWorld ready (60 Hz)
    GE->>RE: mount Canvas & lighting rig
    RE-->>GE: WebGL2 context ready
    GE->>SM: loadInitialChunks(spawnCoord, radius)
    SM->>PE: registerChunkColliders(chunkData)
    SM-->>GE: initial 3x3 active chunks ready
    GE->>STG: listSaveSlots() (IndexedDB)
    STG-->>GE: slot metadata
    GE-->>Next: state = Menu (Title screen ready)
    User->>Next: Click "New Game" or "Continue"
    Next->>GE: startSession(slotId?)
    GE->>STG: loadSlot(slotId) [if Continue]
    STG-->>GE: SaveGameData (validated & migrated)
    GE-->>Next: state = Running (lock pointer, show HUD)
```

---

## 6. Diagram 10 — Game Loop and Physics Update Flow

```mermaid
flowchart TD
    RAF["requestAnimationFrame(nowMs)"] --> CLAMP["Compute rawDt = (now - last) / 1000<br/>Clamp accumulator: acc = min(acc + rawDt, 0.05)"]
    CLAMP --> STATE{"GameEngine state == Running?"}
    STATE -->|"No (Paused/Menu)"| RENDER_IDLE["Render static/pause frame (no physics step)"]
    STATE -->|"Yes"| CHECK{"acc >= 1/60 s?"}

    CHECK -->|"Yes"| INPUT["InputManager.sample() -> IPlayerInput"]
    INPUT --> NET_TX["IGameNetwork.sendInput(input)"]
    NET_TX --> CTRL["PlayerController & VehicleController step(1/60)"]
    CTRL --> AI["NpcAiSystem, TrafficAiSystem, PoliceAiSystem step(1/60)"]
    AI --> PHYS["PhysicsEngine.step(1/60) [Rapier WASM]"]
    PHYS --> POST["MissionManager, InventoryManager, ProgressionManager evaluate()"]
    POST --> CHUNK["SceneManager & PhysicsEngine update chunk streaming"]
    CHUNK --> DEC["acc -= 1/60"]
    DEC --> CHECK

    CHECK -->|"No"| ALPHA["alpha = acc / (1/60) for visual interpolation"]
    ALPHA --> CAM["CameraController.update(rawDt, alpha)"]
    CAM --> MESH["RenderingEngine sync mutable refs -> Three.js meshes"]
    MESH --> SNAP{"Snapshot interval elapsed (66-100 ms) or dirty?"}
    SNAP -->|"Yes"| PUSH["Push immutable slice to Zustand -> HudModule"]
    SNAP -->|"No"| DRAW["WebGL2 draw frame"]
    PUSH --> DRAW
    DRAW --> RAF
    RENDER_IDLE --> RAF
```

### Fixed-Timestep Guarantees

* `FIXED_DT = 1 / 60` (`0.0166667 s`).
* `MAX_ACCUMULATOR = 0.05` (`3` fixed steps max per animation frame) prevents the "spiral of death" after tab switches or GC pauses.
* Visual interpolation factor `alpha = accumulator / FIXED_DT` smooths rendering between physics ticks when refresh rate exceeds or diverges from `60 Hz` (e.g., `120 Hz` or `144 Hz` monitors).
* Chunk collider registration/disposal is budgeted per tick (max `1` chunk commit per frame) to avoid spikes during fast driving.

---

## 7. Cross-References

* Technology Stack: [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md)
* Folder Structure: [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md)
* Physics Details: [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md)
* UI & Zustand Boundaries: [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md)
* Local Storage Architecture: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
* Future Multiplayer Architecture: [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)
* ADRs: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
* Canonical Contracts: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
