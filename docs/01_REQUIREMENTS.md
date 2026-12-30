# 01 — Requirements Specification

**Document Status:** Architecture Blueprint (Pre-Implementation)  
**Requirement Conventions:** `FR-*` = Functional Requirement, `NFR-*` = Non-Functional Requirement, `CON-*` = Constraint, `OOS-*` = Out of Scope.  
**Priority Levels:** `P0` (Critical / MVP), `P1` (Core Experience), `P2` (Polish / Future-Ready).

---

## 1. Functional Requirements

### 1.1 Core Engine & World (`FR-ENG-*`, `FR-WLD-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-ENG-01** | P0 | The system shall initialize a deterministic fixed-timestep game loop (`60 Hz`, `dt = 1/60 s`, frame delta accumulator clamped to `0.05 s`) decoupled from React render cycles. | Unit test verifies accumulator clamping & fixed-step count over variable frame deltas. |
| **FR-ENG-02** | P0 | The system shall load and manage an `8 × 8` chunk grid (`200 m × 200 m` per chunk, `1.6 km × 1.6 km` total) for **Solara Bay** across four districts: **Harborfront**, **Downtown**, **Sunridge Hills**, and **Industrial Flats**. | World loader activates/unloads chunks based on player coordinates and enforces streaming radii. |
| **FR-ENG-03** | P0 | The system shall pause, resume, reset, and cleanly dispose physics worlds, WebGL resources, event listeners, and timers without leaking memory. | Lifecycle test confirms zero dangling listeners and disposed Rapier/Three resources on unmount. |
| **FR-WLD-01** | P1 | The city shall include connected road networks, sidewalks, intersections, landmarks, at least one safe house, and at least one vehicle garage per primary zone. | Navigation and chunk manifests validate connectivity across all four districts. |
| **FR-WLD-02** | P2 | The world shall support dynamic time-of-day lighting moods (dawn, noon, sunset, night) with sun/hemisphere/fog transitions and headlight/streetlight toggles. | Settings/debug control cycles time-of-day cleanly with stable draw calls. |

### 1.2 Player, Camera & Interaction (`FR-PLY-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-PLY-01** | P0 | Players shall control an on-foot kinematic capsule avatar using `WASD` movement, mouse look (Pointer Lock), `Shift` sprint, `Space` jump, `C`/`Ctrl` crouch, and `E`/`F` interact. | Playtest and E2E smoke verify forward/strafe/jump/crouch displacement and camera rotation. |
| **FR-PLY-02** | P0 | The player controller shall implement the movement state machine (`Idle`, `Walk`, `Sprint`, `Jump`, `Fall`, `Land`, `Crouch`, `EnterVehicle`, `ExitVehicle`, `Stagger`, `Dead`). | Vitest FSM tests cover valid/invalid transitions for all 11 states. |
| **FR-PLY-03** | P0 | The third-person spring-arm camera shall avoid clipping into static world geometry using ray/sweep collision checks against `StaticWorld` colliders. | Camera pulls inward smoothly near walls and recovers when unobstructed. |
| **FR-PLY-04** | P1 | The interaction system shall detect nearby interactables (vehicles, mission markers, pickups, garage doors, safe houses) via proximity + raycast and expose a HUD prompt. | Prompt updates within 100 ms of entering/exiting interaction radius. |

### 1.3 Vehicles (`FR-VEH-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-VEH-01** | P0 | The system shall support drivable cars and motorcycles using Rapier raycast/wheel suspension dynamics, steering, braking, reverse, handbrake, and controlled drift. | Driving tests validate acceleration, steering response, and suspension stability on flat & sloped roads. |
| **FR-VEH-02** | P0 | Players shall be able to enter and exit nearby vehicles cleanly, aligning to valid seat doors and falling back to safe alternate exit points if obstructed. | Blocked-door test confirms player spawns on opposite side or safe offset without clipping inside buildings. |
| **FR-VEH-03** | P1 | Vehicles shall track hull health, visual damage states (smoke/fire/wrecked), and headlights/brake lights, supporting chase, orbit, and look-back camera modes. | Collision reduces hull health; reaching 0 disables driving and triggers wreck state. |

### 1.4 AI Systems: NPC, Traffic & Police (`FR-AI-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-AI-01** | P1 | Ambient pedestrians shall navigate sidewalks and crosswalks using a waypoint/nav-graph FSM (`Walk`, `Idle`, `WaitCrosswalk`, `Flee`, `React`, `Down`) with pooling around active player chunks. | Unit tests confirm FSM transitions and cap enforcement. |
| **FR-AI-02** | P1 | Ambient traffic vehicles shall follow lane splines, obey signalized intersections and right-of-way, avoid obstacles, and despawn/recycle outside active radii. | 5-minute soak test shows no persistent deadlocks or entity-count leaks. |
| **FR-AI-03** | P1 | The police system shall implement a 5-star wanted level with heat accumulation, line-of-sight & last-known-position memory, pursuit FSM (`Patrol`, `Alert`, `Investigate`, `ChaseFoot`, `ChaseVehicle`, `Search`, `Cooldown`, `Clear`), roadblocks/spawns per star, and busted/respawn flow. | Triggering offenses increments stars; breaking LOS initiates search/cooldown decay back to 0. |

### 1.5 Missions, Progression & Inventory (`FR-MSN-*`, `FR-PRG-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-MSN-01** | P1 | Missions shall be defined as validated JSON data assets following the lifecycle FSM (`Locked`, `Available`, `Active`, `ObjectiveComplete`, `Succeeded`, `Failed`, `Abandoned`). | Schema validator rejects malformed mission definitions; FSM tests verify transitions. |
| **FR-MSN-02** | P1 | The mission manager shall support objective types: `ReachLocation`, `EnterVehicle`, `CollectItem`, `Deliver`, `EvadePolice`, `DefeatTarget`, and `TimedRace`. | Sample Solara Bay mission suite exercises all 7 objective types. |
| **FR-PRG-01** | P1 | The system shall track player cash, XP, level, health, armor, stamina, wanted level, unlock tiers, inventory slots/items, and owned vehicles in garages. | Inventory add/remove/stack and XP level-up calculations verified by unit tests. |
| **FR-PRG-02** | P1 | On death (`Wasted`) or arrest (`Busted`), the player shall respawn at the nearest valid hospital/station/safe house with configurable penalty rules and state reset. | Respawn resets wanted stars, restores vitals, and clears active soft-locks. |

### 1.6 UI, HUD & Local Persistence (`FR-UI-*`, `FR-STR-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-UI-01** | P0 | The UI shall provide Title, Loading, Active HUD, Pause, Settings, Save/Load, Map, Inventory, Mission Summary, and Busted/Wasted screens. | Playwright E2E verifies Title → Loading → Active HUD → Pause → Resume transitions. |
| **FR-UI-02** | P0 | HUD elements shall include minimap/radar, health/armor/stamina bars, wanted stars, cash, active objective, vehicle speedometer, interaction prompt, and notification toasts. | Visual verification across `1280×720`, `1920×1080`, and `2560×1440`. |
| **FR-STR-01** | P0 | Graphics, audio, and control settings **only** shall be persisted in browser Cookies (small payload, `< 4 KB` total). | Cookie inspector confirms no save slots or world state appear in `document.cookie`. |
| **FR-STR-02** | P0 | Simple UI preferences (HUD scale, hints, last save slot ID, accessibility flags) shall be persisted in `localStorage`. | Changing UI toggles persists across full page reload. |
| **FR-STR-03** | P0 | Complete game saves (slots, position/rotation, stats, inventory, vehicle ownership, mission progress, world state) shall be persisted in `IndexedDB` with schema versioning, migrations, integrity checksum, autosave, manual slots, JSON export/import, and reset. | Vitest (`fake-indexeddb`) verifies CRUD, migration `v1 → v2`, corrupt-data recovery, and import validation. |

### 1.7 Future Multiplayer Abstraction (`FR-NET-*`)

| ID | Priority | Requirement | Acceptance / Verification |
| :--- | :---: | :--- | :--- |
| **FR-NET-01** | P2 | Core gameplay systems shall depend solely on `IGameNetwork` (implemented locally by `LocalLoopbackNetwork`) using canonical contracts: `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, and `IPlayerInput`. | Static check confirms zero WebSocket/Colyseus imports in single-player simulation code. |

---

## 2. Non-Functional Requirements

### 2.1 Performance & Resource Budgets

| ID | Metric | Target (1080p Medium/High) | Hard Ceiling / Floor |
| :--- | :--- | :--- | :--- |
| **NFR-PRF-01** | Frame Rate (Desktop) | `60 FPS` sustained (`16.6 ms` frame time) | `≥ 45 FPS` worst-case dense Downtown pursuit |
| **NFR-PRF-02** | Physics Step Time (Rapier WASM) | `< 4.0 ms` per fixed `60 Hz` tick | `< 6.0 ms` peak |
| **NFR-PRF-03** | Draw Calls per Frame | `≤ 180` | `≤ 300` |
| **NFR-PRF-04** | Visible Triangles per Frame | `≤ 250,000` | `≤ 450,000` |
| **NFR-PRF-05** | Initial JS Bundle (gzipped, excl. WASM/GLB) | `≤ 600 KB` | `≤ 950 KB` |
| **NFR-PRF-06** | JS Heap Memory (steady state) | `≤ 350 MB` | `≤ 550 MB` (no monotonic growth over 30 min) |
| **NFR-PRF-07** | GPU Texture / Buffer Memory | `≤ 256 MB` | `≤ 400 MB` |
| **NFR-PRF-08** | Initial Playable Load (localhost) | `≤ 4.0 s` | `≤ 7.0 s` |

Detailed profiling and fallback presets live in [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md).

### 2.2 Reliability, Quality & Maintainability

| ID | Requirement |
| :--- | :--- |
| **NFR-REL-01** | The game must handle WebGL context loss gracefully with a user-facing recovery notice and safe pause/save attempt. |
| **NFR-REL-02** | Storage errors (`QuotaExceededError`, blocked cookies/IndexedDB in private mode, corrupted JSON) must degrade gracefully without crashing the game loop. |
| **NFR-QLT-01** | TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`) must pass with zero errors (`tsc --noEmit`). |
| **NFR-QLT-02** | Core simulation modules (`src/engine/`, `src/systems/`, `src/storage/`) must remain headless and testable in Node/Vitest without a browser GPU. |
| **NFR-MNT-01** | All 17 modules must adhere to explicit interface contracts in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) and pass ESLint with zero errors. |

### 2.3 Accessibility & Usability

| ID | Requirement |
| :--- | :--- |
| **NFR-ACC-01** | Full keyboard navigation for menus, Settings, Pause, Save/Load, Inventory, and Map overlays (`Tab`, `Arrow`, `Enter`, `Esc`). |
| **NFR-ACC-02** | Minimum WCAG AA (`4.5:1`) contrast for HUD text, subtitles, prompts, and menus against translucent backing plates. |
| **NFR-ACC-03** | Configurable mouse sensitivity, Y-axis invert, toggle-vs-hold sprint/crouch, HUD scale (`80%`–`125%`), and reduced camera shake/motion options. |
| **NFR-ACC-04** | Audio categories (Master, SFX, Engine, Ambience, UI) must have independent volume controls and a mute toggle. |

### 2.4 Desktop Browser Support Matrix

| Browser | Minimum Version | WebGL2 | WASM | IndexedDB | Support Tier |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Google Chrome** | 115+ | Required | Required | Required | Tier 1 (Primary) |
| **Microsoft Edge** | 115+ | Required | Required | Required | Tier 1 (Primary) |
| **Mozilla Firefox** | 115+ | Required | Required | Required | Tier 1 (Verified) |
| **Safari (macOS)** | 17+ | Required | Required | Required | Tier 2 (Best Effort) |
| **Mobile Browsers** | N/A | — | — | — | Unsupported |

**Supported Desktop Viewports:** `1280×720` (minimum), `1920×1080` (baseline target), `2560×1440` (wide desktop).

---

## 3. Architectural & Project Constraints

| ID | Constraint |
| :--- | :--- |
| **CON-01** | **No Database:** No SQL, NoSQL, or embedded server database. |
| **CON-02** | **No Cloud Services:** No external APIs, cloud auth, CDN runtime dependencies, or telemetry endpoints. |
| **CON-03** | **Localhost Only:** Application is developed, built, and run locally (`http://localhost:3000`). |
| **CON-04** | **Cookies Restricted:** Cookies may store only small graphics, audio, and controls settings. |
| **CON-05** | **Documentation-First Gate:** No source code, `package.json`, or package installs until the documentation blueprint is approved. |

---

## 4. Out-of-Scope Items

| ID | Excluded Capability | Rationale |
| :--- | :--- | :--- |
| **OOS-01** | Live multiplayer servers, lobbies, voice chat, or PvP | Deferred to post-Phase-12 future work ([14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)). |
| **OOS-02** | Mobile/tablet touch controls and responsive portrait layouts | Desktop keyboard + mouse scope keeps controller & UI tuning focused. |
| **OOS-03** | User-generated mods, workshop, or runtime script injection | Introduces security and stability risks out of proportion for local MVP. |
| **OOS-04** | Complex interior streaming (enterable skyscrapers, multi-floor malls) | Exterior-focused city with minimal safe-house/garage interiors keeps asset budgets realistic. |
| **OOS-05** | Aircraft, boats, and underwater swimming | Scope control; land vehicles (cars + motorcycles) cover core GTA-inspired loop. |

---

## 5. Cross-References

* Overview: [00_PROJECT_OVERVIEW.md](./00_PROJECT_OVERVIEW.md)
* Architecture: [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)
* Performance Budgets: [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)
* Security & Integrity: [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md)
* Testing Strategy: [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md)
* Phase Acceptance Criteria: [22_PHASE_ACCEPTANCE_CRITERIA.md](./22_PHASE_ACCEPTANCE_CRITERIA.md)
