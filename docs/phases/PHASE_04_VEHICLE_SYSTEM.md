# Phase 04 — Vehicle System

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 4 of 12 · **Priority:** Critical (P0) · **Complexity:** High · **Estimated Effort:** 7–11 dev days (mid: 9)  
**Milestone Gate:** M1 — Playable Vertical Slice (closing phase of M1!)  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 04 delivers drivable **cars** and **motorcycles** in *Solara Bay* using Rapier dynamic rigid bodies with custom raycast suspension (4-wheel for cars/cruisers/trucks, 2-wheel lean-stabilized for motorcycles). It includes tuned arcade-sim drivetrain physics (torque curves, speed-sensitive steering, braking, reverse, handbrake drifts), enter/exit door clearance checks and seat alignment, chase/orbit/look-back camera modes, progressive damage states (`pristine -> damaged -> smoking -> critical -> wrecked`), headlights/brake-lights hooks, and engine audio event hooks.

Completing Phase 04 completes **Milestone Gate M1 (Playable Vertical Slice)**: walking, sprinting, jumping, entering a car or motorcycle, driving at high speed across streamed city chunks, drifting, and exiting cleanly at `60 FPS`.

**Related Docs:** [08_VEHICLE_SYSTEM.md](../08_VEHICLE_SYSTEM.md) · [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) · Previous: [PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md) · Next: [PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md)

---

## 2. Objectives

1. Define data-driven vehicle specs (`public/assets/manifests/vehicles.json`) for at least **2 distinct cars** (compact sedan + sports coupe) and **1 motorcycle** (plus schema slot for police cruiser used in Phase 08).
2. Implement `VehicleController` using Rapier `Dynamic` chassis rigid bodies with custom spring-damper raycast suspension (`WheelRay` filter against `STATIC_WORLD` only) and low center-of-mass stability.
3. Implement enter/exit flow seamlessly transitioning `PlayerController` ↔ `VehicleController`, including left-door/right-door obstacle clearance raycasts and fallback spawn roof/rear checks.
4. Implement damage tracking from collision impulses with 5 canonical `VehicleDamageState` tiers and wreck immobilization.
5. Extend `CameraController` with vehicle modes: dynamic **chase** (speed-reactive FOV + trailing yaw), free **orbit** (mouse look with auto-recenter), and **look-back** (`B`/`C` toggle).
6. Enable Continuous Collision Detection (`CCD`) on fast-moving vehicles to prevent tunneling through thin curbs, walls, or barriers at top speed (`50 m/s`).

---

## 3. Scope

### In-Scope
- `public/assets/manifests/vehicles.json` tuning specs (mass, suspension rest/stiffness/damping, engine force, top speed, steering curve, drift grip, hull HP).
- 4-wheel raycast suspension (sedan, sports coupe) and 2-wheel lean-stabilized raycast suspension (motorcycle).
- Throttle, brake/reverse, steering (speed-attenuated), handbrake drift (`Space`), headlights toggle (`L`), horn (`H`), exit/enter (`E`/`F`).
- `VehiclePool` manager tracking active vehicles in *Solara Bay* and spawning starter test vehicles near Downtown Plaza and Harborfront.
- Progressive damage states (`pristine`, `damaged`, `smoking`, `critical`, `wrecked`) with simple particle/color feedback hooks.
- Engine RPM / tire screech / impact audio event hooks (Web Audio synthesizer stub or event emitter ready for final polish).
- High-speed CCD tunneling tests and suspension equilibrium headless Rapier tests.

### Out-of-Scope
- Traffic AI driving autonomously ([PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)).
- Police siren pursuit behavior ([PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md) — `sirenOn` field exists in contract).
- Garage purchasing/ownership UI ([PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)).
- Diegetic speedometer/tachometer HUD UI ([PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md)).

---

## 4. Features

- **Raycast Wheel Suspension:** Casts rays from local wheel anchor points straight down along chassis `-Y` against `COLLISION_LAYER.STATIC_WORLD`, applying Hooke's law spring force (`F = k * compression - c * compressionVel`), longitudinal drive/brake forces, and lateral tire friction (reduced laterally during handbrake for controllable drifts).
- **Motorcycle Balance:** 2-wheel raycast rig with proportional roll-torque stabilizer aligning roll angle toward a speed-and-steer lean target (`maxLean = 32°`).
- **Seamless Enter/Exit:** Pressing `E`/`F` near an unoccupied vehicle locks player input into `enter_vehicle`, hides/seats avatar, switches `CameraController` to vehicle mode, binds `SceneManager` streaming to vehicle position, and emits `vehicle:entered`. Exiting tests left door → right door → rear → roof clearance rays before dropping the player.
- **Anti-Flip & Anti-Stuck:** Lowered center of mass (`-0.35 m`), gentle upright restoring torque if overturned beyond `75°` while holding steer (`A`/`D`), and hard speed clamp per vehicle spec.
- **Damage & Wreck System:** Collision impulses above `1,800 N·s` scale down `hullHealth` (`0..100`). At `0`, state becomes `wrecked`, engine cuts off, dark smoke hook triggers, and player can exit safely.
- **Lighting & Camera Polish:** Headlight emissive cones + brake-light emissives flip automatically from input/time-of-day; chase camera widens FOV smoothly from `60°` to `74°` at top speed.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P4-FR-01** | Pressing `E`/`F` within `3.0 m` of a non-wrecked vehicle enters the driver seat, sets `player.vehicleId`, and emits `vehicle:entered`. | Vitest + Playwright |
| **P4-FR-02** | Holding `W` accelerates vehicle smoothly up to spec `maxSpeedKmh` (sedan `140 km/h`, sports `180 km/h`, moto `170 km/h`). | Headless Rapier test |
| **P4-FR-03** | Holding `Space` (handbrake) drops rear lateral grip to enable controlled oversteer drift without spinning uncontrollably or flipping. | Manual + unit grip test |
| **P4-FR-04** | High-speed vehicle (`50 m/s`) impacting a `0.5 m` thick static wall does not tunnel through (CCD enabled). | Headless Rapier test |
| **P4-FR-05** | Pressing `E`/`F` while driving exits safely to the clearest unobstructed side (left → right → rear → top), preventing spawning inside walls. | Headless Rapier test |
| **P4-FR-06** | Impact impulses above threshold reduce `hullHealth`, transition `VehicleDamageState` accurately, emit `vehicle:damaged`, and trigger `vehicle:wrecked` at `0 HP`. | Vitest unit test |
| **P4-FR-07** | Camera mode toggle (`V`) cycles `chase` ↔ `orbit`; holding `B` activates `look_back`. | Unit + manual check |
| **P4-FR-08** | At rest on flat ground, raycast suspension settles at equilibrium height with vertical oscillation `< 0.02 m` after `2 s`. | Headless Rapier test |

---

## 6. Technical Requirements

- **Rapier Setup:**
  - Chassis body: `RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setLinearDamping(0.05).setAngularDamping(0.35)`.
  - Chassis collider: Rounded cuboid (`mass: 900–2200 kg`, cars; `240 kg`, moto) with lowered CoM offset.
  - Collision group: `packCollisionGroups(COLLISION_LAYER.VEHICLE, STATIC_WORLD | PLAYER | VEHICLE | NPC | POLICE | TRIGGER | PROJECTILE)`.
  - Wheel ray filter: Query `STATIC_WORLD` (`0x0001`) only, ignoring own chassis, players, NPCs, and triggers.
- **Anti-Substep Instability:** Compute suspension forces per fixed `60 Hz` tick; clamp single-wheel spring impulse magnitude to avoid launching cars skyward on sharp curb corners.
- **Data Contract:** Each vehicle exposes canonical `IVehicleState` (`position`, `rotation`, `linearVelocity`, `steerAngle`, `speedKmh`, `hullHealth`, `damageState`, `headlightsOn`, `brakingLightsOn`, `sirenOn`).
- **Zero React in Simulation:** `VehicleController`, `VehiclePool`, and `RaycastSuspension` live under `src/systems/vehicle/` with zero React imports.

---

## 7. Architecture and Component Design

```mermaid
sequenceDiagram
    participant Input as InputManager
    participant Engine as GameEngine (60 Hz)
    participant Player as PlayerController
    participant Vehicle as VehicleController
    participant Physics as PhysicsEngine (Rapier)
    participant Cam as CameraController
    participant View as VehiclesView (R3F)

    Note over Player,Vehicle: Enter Vehicle Flow
    Player->>Engine: event player:interacted (kind=vehicle)
    Engine->>Vehicle: tryEnter(playerId, vehicleId)
    Vehicle-->>Engine: seatIndex = 0
    Engine->>Player: setVehicleMode(vehicleId, 0)
    Engine->>Cam: setMode('vehicle_chase', vehicleId)

    Note over Input,View: Driving Fixed Tick (60 Hz)
    Engine->>Input: consumeInput()
    Engine->>Vehicle: fixedUpdate(dt, input)
    Vehicle->>Physics: castWheelRays(STATIC_WORLD)
    Physics-->>Vehicle: hitDistance, surfaceNormal
    Vehicle->>Physics: applyImpulseAtPoint(spring + drive + lateralGrip)
    Engine->>Physics: step(dt)
    Engine->>Cam: fixedUpdate(dt, vehicleTransform, speedKmh)
    View->>Vehicle: sync chassis, wheel spin/steer & lights (useFrame)
```

---

## 8. Module Dependencies

| Module | Role in Phase 04 | Dependencies |
| :--- | :--- | :--- |
| `VehicleController` | **Full Raycast Driving System** | `PhysicsEngine`, `EventBus`, `VehiclePool`, `vehicles.json` |
| `VehiclePool` | Manages spawned vehicle instances & door clearance | `PhysicsEngine`, `src/types/entities.ts` |
| `PlayerController` | Delegates control when seated; syncs transform to seat | `VehicleController` (via `GameEngine` coordinator) |
| `CameraController` | Adds `vehicle_chase`, `vehicle_orbit`, `vehicle_look_back` | `PhysicsEngine`, `VehicleController` snapshot |
| `SceneManager` | Follows active vehicle `Vec3` while driving | `GameEngine` focus resolver |

---

## 9. Expected Folder Structure

Additions over Phase 03:

```text
public/assets/manifests/
└── vehicles.json                   # Car & motorcycle tuning specs
src/
├── systems/vehicle/
│   ├── VehicleController.ts        # Raycast suspension, drivetrain, damage, enter/exit
│   ├── VehiclePool.ts              # Entity registry, spawn/despawn, door checks
│   └── VehicleDamage.ts            # Pure damage tier & impulse calculator
└── components/canvas/
    └── VehiclesView.tsx            # Syncs chassis, wheels, lean, lights & smoke hook
tests/
├── unit/
│   ├── VehicleDamage.test.ts
│   └── VehicleDrivetrain.test.ts
├── integration/
│   └── VehiclePhysics.test.ts      # Suspension equilibrium, accel, high-speed CCD wall
└── e2e/
    └── vehicle-drive.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `public/assets/manifests/vehicles.json` — Specs for `solara_sedan`, `bay_coupe`, `ridge_moto`, and `sbpd_cruiser` (police reserved for Phase 08).
- `src/systems/vehicle/VehicleDamage.ts` — Pure impulse-to-HP and `VehicleDamageState` helper.
- `src/systems/vehicle/VehiclePool.ts` — Creates/destroys vehicle rigid bodies, tracks occupancy, runs exit clearance raycasts.
- `src/systems/vehicle/VehicleController.ts` — 60 Hz raycast suspension, torque/steering/drift model, headlights/brakes/siren toggles, `IVehicleState` snapshot exporter.
- `src/components/canvas/VehiclesView.tsx` — Low-poly chassis + spinning/steering wheel groups synced via `useFrame` (zero `setState`).
- `tests/unit/{VehicleDamage,VehicleDrivetrain}.test.ts`, `tests/integration/VehiclePhysics.test.ts`, `tests/e2e/vehicle-drive.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Register `VehicleController` / `VehiclePool`, route `player:interacted` (`kind: 'vehicle'`) enter/exit transitions, switch streaming focus between player and active vehicle.
- `src/engine/CameraController.ts` — Add vehicle chase, orbit, look-back modes and speed-sensitive FOV.
- `src/systems/player/PlayerController.ts` — Support hiding capsule collider while seated and repositioning cleanly on exit.
- `src/components/canvas/GameCanvas.tsx` — Mount `VehiclesView`.
- `src/components/hud/DebugOverlay.tsx` — Add vehicle speed (`km/h`), RPM ratio, gear, damage state, and wheel contact count readout.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export interface WheelConfig {
  id: string;                 // "fl", "fr", "rl", "rr" or "front", "rear"
  localAnchor: Vec3;          // Attachment point relative to chassis center
  restLengthM: number;        // e.g., 0.55
  wheelRadiusM: number;       // e.g., 0.34
  steerable: boolean;
  driven: boolean;
}

export interface VehicleSpec {
  modelId: string;
  displayName: string;
  type: VehicleType;          // 'car' | 'motorcycle' | 'police_cruiser' | 'truck'
  massKg: number;
  chassisSize: Vec3;          // Width, height, length for collider & fallback box
  comOffsetY: number;         // e.g., -0.35 m for anti-flip stability
  suspensionStiffness: number;
  suspensionDamping: number;
  engineForceN: number;
  brakeForceN: number;
  maxSpeedKmh: number;
  maxSteerDeg: number;
  lateralGrip: number;
  handbrakeGrip: number;
  maxHullHealth: number;
  wheels: WheelConfig[];
}
```

Uses canonical `IVehicleState`, `VehicleType`, and `VehicleDamageState` from [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`VehicleController`:** Owns active driving simulation loop, wheel raycast suspension forces, steering attenuation, drift friction, headlights/brake flags, and seat enter/exit orchestration.
- **`VehiclePool`:** Creates/disposes Rapier bodies, prevents duplicate occupancy, and guarantees unobstructed door exit positions.
- **`VehicleDamage`:** Computes deterministic collision damage and state transitions (`pristine` → `wrecked`).
- **`VehiclesView`:** Reads live transform + wheel compression/rotation arrays inside `useFrame` to animate chassis pitch/roll, wheel spin, front steer angle, motorcycle lean, and emissive headlights/brakes.

---

## 14. Implementation Sequence

1. Author `public/assets/manifests/vehicles.json` (`solara_sedan`, `bay_coupe`, `ridge_moto`, `sbpd_cruiser`).
2. Implement `VehicleDamage.ts` + unit tests (`VehicleDamage.test.ts`).
3. Implement `VehiclePool.ts` with Rapier `Dynamic` + `CCD` body creation, lowered CoM, and door clearance checks.
4. Implement `VehicleController.ts` with 4-wheel raycast suspension, torque/brake/steer/handbrake math, and motorcycle lean stabilizer + `VehicleDrivetrain.test.ts`.
5. Write `tests/integration/VehiclePhysics.test.ts` (equilibrium height, acceleration to speed, high-speed CCD wall test, obstructed door exit fallback).
6. Extend `CameraController.ts` with vehicle chase/orbit/look-back modes and speed-based FOV.
7. Build `VehiclesView.tsx` with low-poly vehicle rigs (cars + motorcycle) synced via refs.
8. Wire enter/exit transitions and streaming focus switching inside `GameEngine.ts`.
9. Add Playwright `vehicle-drive.spec.ts` (walk to vehicle, press `E`, hold `W`, assert speed `> 20 km/h` in debug HUD and pixel delta, press `E` to exit).
10. Playtest all 3 vehicle types across Downtown corners, Harborfront straights, and Sunridge Hills switchbacks; tune grip/damping feel.

---

## 15. Third-Party Packages Required

No new runtime packages required beyond Phases 01–03 (`three`, `@react-three/fiber`, `@dimforge/rapier3d-compat`, `zustand`, `vitest`, `@playwright/test`).

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `VehicleDamage.test.ts`: Impulse threshold gating, clamping HP to `[0, 100]`, exact damage tier boundaries.
  - `VehicleDrivetrain.test.ts`: Speed-dependent steering attenuation, handbrake lateral grip reduction, gear/RPM ratio curve.
- **Vitest Headless Integration (`VehiclePhysics.test.ts`):**
  - Spawn `solara_sedan` `0.5 m` above flat plane; step 120 ticks; assert upright orientation and vertical bounce `< 0.02 m`.
  - Accelerate full throttle for 300 ticks; assert forward speed climbs smoothly and never exceeds `maxSpeedKmh`.
  - Launch chassis at `50 m/s` toward a `0.5 m` static wall; assert CCD stops it on the front face (no tunneling).
  - Block left door with static box; assert exit places player at right door clearance.
- **Playwright E2E (`vehicle-drive.spec.ts`):**
  - Enter starter sedan near spawn, accelerate for `2 s`, verify debug HUD speed `> 20 km/h`, exit cleanly, assert player returns to on-foot state.
- **Manual Feel Checks:** Drift around Downtown intersections; climb and descend Sunridge Hills roads in both car and motorcycle; crash into walls to verify damage progression to `wrecked`.

---

## 17. Performance Requirements

| Metric | Budget |
| :--- | :--- |
| Active vehicle raycast step (per driven vehicle) | `< 0.3 ms` |
| Combined Physics step (player + 3 spawned vehicles) | `< 2.0 ms` |
| `VehicleController` test coverage | `>= 85%` lines |
| Draw calls per vehicle (`VehiclesView`) | `<= 6` (chassis + 4 wheels + glass/lights) |
| Sustained Downtown driving FPS (**M1 Gate**) | `60 FPS` (`<= 16.67 ms`) |

---

## 18. Potential Problems

1. **Bouncy or Exploding Suspension:** High stiffness combined with hitting a sharp curb corner produces massive impulse spikes. *Mitigation:* Clamp per-wheel compression velocity and total vertical spring force (`<= 2.5 × weight`).
2. **High-Speed Tunneling Through Walls/Curbs:** Dynamic body skips thin geometry in 1 tick. *Mitigation:* Enable `setCcdEnabled(true)` on every drivable vehicle and keep wall colliders `>= 0.4 m` thick.
3. **Flipping / Spinning Out on Handbrake:** Center of mass too high makes sharp turns roll the sedan. *Mitigation:* Keep `comOffsetY` at `-0.35 m` and add subtle anti-roll bar torque between left/right wheel compression deltas.
4. **Spawning Player Inside a Wall on Exit:** Naive fixed left-side offset clips into buildings. *Mitigation:* Cast clearance rays in priority order (left → right → rear → roof) and disable player-vehicle collision briefly (`0.25 s`) during exit transition.

---

## 19. Error-Handling Strategy

- **Invalid/Missing Vehicle Spec in `vehicles.json`:** Validate specs on load; fall back to built-in safe `solara_sedan` defaults with a warning log rather than crashing.
- **Upside-Down Recovery:** Provide soft upright assist if vehicle stays tilted `> 75°` with near-zero speed for `> 1.5 s` while steering.
- **Vehicle Falls Below Kill Plane (`y < -20 m`):** Respawn at nearest safe road anchor with zero velocity; eject player safely if seated.

---

## 20. Acceptance Criteria

- [ ] At least 2 cars (`solara_sedan`, `bay_coupe`) and 1 motorcycle (`ridge_moto`) drive smoothly via Rapier raycast suspension.
- [ ] Enter/exit transitions work reliably on flat and sloped terrain without trapping the player inside walls.
- [ ] Headless CCD test proves `0` tunneling at `50 m/s` into a `0.5 m` wall.
- [ ] Suspension equilibrium test settles within `< 0.02 m` oscillation after `2 s`.
- [ ] Damage states (`pristine` → `wrecked`) transition accurately on collisions and immobilize wrecked vehicles.
- [ ] Chase, orbit, and look-back camera modes function cleanly.
- [ ] `VehicleController` coverage `>= 85%` lines; `tsc`, `eslint`, `vitest`, `next build`, and `vehicle-drive.spec.ts` pass.
- [ ] **M1 Gate Met:** Sustained `60 FPS` Downtown driving with zero console errors.

---

## 21. Completion Checklist

- [ ] `vehicles.json` created and validated.
- [ ] `VehicleController`, `VehiclePool`, and `VehicleDamage` implemented (zero React imports).
- [ ] `VehiclesView` renders cars and motorcycle cleanly with spinning/steering wheels and lights.
- [ ] Vehicle camera modes integrated into `CameraController`.
- [ ] M1 milestone gate reviewed and signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `PhysicsEngine`, `EventBus`, `InputManager`.
- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** Streamed *Solara Bay* roads, curbs, bridges, and perimeter barriers.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** `PlayerController` vehicle-mode hooks, `InteractionDetector`, and `CameraController`.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Completed **M1 Playable Vertical Slice** runnable from static export `out/` served on `127.0.0.1:3000`.
2. Stable `IVehicleState` snapshots exposed for Phase 05 HUD speedometer, Phase 07 missions, and Phase 10 saves.
3. Proven `VehiclePool` ready to support Phase 06 traffic/police vehicle spawning.
4. Verified CCD stability and smooth enter/exit transitions on sloped and obstructed terrain.

Unblocks live vehicle bindings in [PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md), [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md), [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md), and [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md).
