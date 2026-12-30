# Phase 03 — Player Controller

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 3 of 12 · **Priority:** Critical (P0) · **Complexity:** Medium-High · **Estimated Effort:** 5–8 dev days (mid: 6)  
**Milestone Gate:** M1 — Playable Vertical Slice  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 03 brings the player into *Solara Bay* as a responsive third-person character powered by a Rapier `KinematicCharacterController` capsule. It delivers full on-foot traversal across sidewalks, curbs, ramps, and sloped Sunridge Hills roads (`WASD`, mouse look via Pointer Lock, Sprint, Jump, Crouch, Interact), the canonical 11-state movement FSM, a collision-avoiding spring-arm third-person camera (`CameraController`), proximity/raycast interaction hooks (ready for vehicles in Phase 04 and missions in Phase 07), and a low-poly articulated placeholder avatar synced to animation states.

**Related Docs:** [07_PLAYER_CONTROLLER.md](../07_PLAYER_CONTROLLER.md) · [15_PHYSICS_ARCHITECTURE.md](../15_PHYSICS_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) · Previous: [PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md) · Next: [PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md)

---

## 2. Objectives

1. Implement `PlayerController` using Rapier's `KinematicPositionBased` rigid body + `KinematicCharacterController` capsule (`radius = 0.35 m`, `halfHeight = 0.55 m`, total height `1.80 m`).
2. Implement `PlayerStateMachine` covering all 11 canonical states: `idle`, `walk`, `sprint`, `jump`, `fall`, `land`, `crouch`, `enter_vehicle`, `exit_vehicle`, `stagger`, `dead`.
3. Implement `CameraController` with smooth third-person spring-arm orbit, pitch clamping, and Rapier raycast/shape pullback so the camera never clips inside buildings or ground.
4. Connect `SceneManager` chunk streaming directly to the live player position so walking across *Solara Bay* streams chunks seamlessly.
5. Expose a proximity + forward raycast interaction detector emitting `player:interacted` events with target metadata (`vehicle`, `mission`, `pickup`, `garage`, `safehouse`).
6. Sync a low-poly articulated placeholder character (`PlayerView`) with procedural/clip animation driven purely by `PlayerMovementState` and velocity (zero game logic in React).

---

## 3. Scope

### In-Scope
- Full keyboard + Pointer Lock mouse look input mapping (`WASD`, `Shift` sprint, `Space` jump, `C`/`Ctrl` crouch, `E`/`F` interact).
- Camera-relative movement direction with smooth avatar yaw facing toward movement vector.
- Slope climbing (`maxSlopeClimb = 45°`), slope slide (`minSlopeSlide = 50°`), automatic curb/stair autostep (`0.35 m` max height), and coyote time (`0.12 s`) + jump buffer (`0.10 s`).
- Stamina drain on sprint / regen when idle or walking; basic fall damage above safe drop threshold (`> 6 m`).
- `CameraController` third-person follow + wall collision pullback + mouse sensitivity & invert-Y config hook.
- Spawn point selector (Downtown Plaza default, plus debug teleport keys/commands to Harborfront, Sunridge Hills, Industrial Flats).
- Testable headless physics suite validating ground contact, curbs, slopes, walls, and jump arc.

### Out-of-Scope
- Entering or driving vehicles ([PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md)) — states `enter_vehicle` / `exit_vehicle` exist in the FSM and emit hooks, ready for Phase 04.
- Final HUD bars (health/stamina) or interaction prompt UI ([PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md)).
- Combat weapons or shooting (out of initial v1 scope).
- Persistent save/restore of player position ([PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)).

---

## 4. Features

- **Arcade-Crisp Movement:** Tuned speeds: `walk = 4.5 m/s`, `sprint = 8.2 m/s`, `crouch = 2.4 m/s`, jump apex `~1.35 m`, gravity `-22.0 m/s²` (snappier than raw `-9.81` for arcade feel).
- **Robust Step & Slope Handling:** Automatically climbs `0.18 m` *Solara Bay* curbs smoothly without jumping; slides gently down cliffs steeper than `50°`.
- **Spring-Arm Collision Avoidance:** Sweeps a `0.25 m` sphere (or raycast) from shoulder pivot `(0, 1.55, 0)` to desired camera position (`distance = 4.5 m`, right shoulder offset `0.45 m`), snapping forward immediately on wall hit and smoothing outward recovery.
- **11-State Movement FSM:** Explicit allowed-transition table prevents impossible states (e.g., jumping while `dead` or `enter_vehicle`).
- **Stamina & Fall Damage:** Sprint drains `18/s` stamina and regenerates `22/s` after a `0.8 s` pause; falling from `> 6 m` triggers `stagger` and applies scaled health damage.
- **Interaction Hook:** Queries nearby sensors/entities within `3.0 m` (or forward ray) and exposes `activeInteractionTarget` for Phase 04 vehicles and Phase 05 HUD prompts.
- **Low-Poly Avatar View:** Articulated capsule-limb rig (head, torso, arms, legs) with distinct procedural walk/sprint/crouch/jump/fall/dead poses ready to swap with Blender GLB.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P3-FR-01** | Pressing `W/A/S/D` moves the player relative to camera yaw at `4.5 m/s` (walk), `8.2 m/s` (sprint with stamina `> 0`), or `2.4 m/s` (crouch). | Vitest + Headless Rapier |
| **P3-FR-02** | Capsule automatically climbs `0.18 m` curbs and `<= 40°` ramps without snagging or vertical launch. | Headless Rapier test |
| **P3-FR-03** | Capsule stops cleanly against `StaticWorld` vertical walls with zero jitter or wall tunneling even while sprinting diagonally. | Headless Rapier test |
| **P3-FR-04** | Jump works when grounded or within `0.12 s` coyote window; jump press up to `0.10 s` before landing triggers immediately on touchdown. | Vitest unit test |
| **P3-FR-05** | `PlayerStateMachine` enforces valid transitions across all 11 canonical `PlayerMovementState` values. | Vitest unit test |
| **P3-FR-06** | `CameraController` clamps pitch to `[-60°, +70°]` and pulls camera distance inside wall hits to maintain unobstructed line of sight (`minDistance = 0.8 m`). | Vitest + Playwright visual check |
| **P3-FR-07** | Moving the player across chunk boundaries triggers `SceneManager.updateStreaming(playerPos)` seamlessly without dropping through the ground. | Playwright traversal smoke |
| **P3-FR-08** | Pressing `E`/`F` when `activeInteractionTarget` is present emits `player:interacted` on `EventBus`. | Vitest unit test |

---

## 6. Technical Requirements

- **Rapier Setup:**
  - Rigid body: `RAPIER.RigidBodyDesc.kinematicPositionBased()`.
  - Collider: `RAPIER.ColliderDesc.capsule(0.55, 0.35)` (total height `1.80 m`, bottom offset at feet `y = 0`).
  - Collision group: `packCollisionGroups(COLLISION_LAYER.PLAYER, STATIC_WORLD | VEHICLE | NPC | POLICE | TRIGGER)`.
  - Character controller flags: `setOffset(0.02)`, `enableAutostep(0.35, 0.25, true)`, `enableSnapToGround(0.3)`, `setMaxSlopeClimbAngle(45°)`, `setMinSlopeSlideAngle(50°)`.
- **Pointer Lock:** Acquired on canvas click when active gameplay is running; released cleanly on `Escape` without crashing.
- **State Output:** `PlayerController.getState()` returns canonical `IPlayerState` snapshot compatible with Phase 10 saves and Phase 11 `LocalLoopbackNetwork`.
- **Zero React in Simulation:** `PlayerController`, `PlayerStateMachine`, and `CameraController` contain zero React/R3F imports.

---

## 7. Architecture and Component Design

```mermaid
sequenceDiagram
    participant Input as InputManager
    participant Engine as GameEngine (60 Hz)
    participant Player as PlayerController
    participant FSM as PlayerStateMachine
    participant Physics as PhysicsEngine (Rapier)
    participant Cam as CameraController
    participant View as PlayerView (R3F)

    Engine->>Input: consumeInput()
    Input-->>Engine: IPlayerInput (seq, moveX, moveZ, look, flags)
    Engine->>Player: fixedUpdate(dt, input, camYaw)
    Player->>FSM: evaluate(grounded, speed, flags, health)
    FSM-->>Player: PlayerMovementState
    Player->>Physics: computeColliderMovement(desiredDelta)
    Physics-->>Player: correctedMovement, isGrounded
    Player->>Physics: setNextKinematicTranslation(pos)
    Engine->>Cam: fixedUpdate(dt, playerPos, lookDeltas)
    Cam->>Physics: castCameraPullbackRay(pivot, targetPos)
    Physics-->>Cam: safeDistance
    View->>Player: read interpolated transform & state (useFrame)
```

---

## 8. Module Dependencies

| Module | Role in Phase 03 | Dependencies |
| :--- | :--- | :--- |
| `PlayerController` | **Full On-Foot Controller** | `PhysicsEngine`, `PlayerStateMachine`, `EventBus`, `src/lib/math.ts` |
| `PlayerStateMachine` | **Full 11-State FSM** | `src/types/network.ts` (`PlayerMovementState`) |
| `CameraController` | **Full Spring-Arm Orbit Cam** | `PhysicsEngine` (raycast against `STATIC_WORLD`), `src/lib/math.ts` |
| `SceneManager` | Follows player `Vec3` instead of debug cam by default | `PlayerController.getPosition()` |
| `GameEngine` | Ticks `PlayerController` before `PhysicsEngine.step()`, then `CameraController` | All above |

---

## 9. Expected Folder Structure

Additions over Phase 02:

```text
src/
├── systems/player/
│   ├── PlayerController.ts
│   ├── PlayerStateMachine.ts
│   └── InteractionDetector.ts      # Proximity + forward raycast queries
├── engine/
│   └── CameraController.ts         # Third-person spring-arm + collision pullback
└── components/canvas/
    └── PlayerView.tsx              # Articulated low-poly avatar synced via refs
tests/
├── unit/
│   ├── PlayerStateMachine.test.ts
│   └── CameraController.test.ts
├── integration/
│   └── PlayerPhysics.test.ts       # Headless Rapier slope/curb/wall/fall checks
└── e2e/
    └── player-movement.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/systems/player/PlayerStateMachine.ts` — Pure TypeScript 11-state FSM with transition table and timers (land, stagger, coyote, jump buffer).
- `src/systems/player/InteractionDetector.ts` — Checks nearest interactable within `3.0 m` cone.
- `src/systems/player/PlayerController.ts` — Kinematic capsule, velocity integration, stamina, fall damage, `IPlayerState` snapshot getter, teleport helper.
- `src/engine/CameraController.ts` — Spring-arm math, shoulder offset, pitch clamp, Rapier wall pullback smoothing.
- `src/components/canvas/PlayerView.tsx` — Procedural low-poly character mesh driven by `useFrame` (zero `setState`).
- `tests/unit/PlayerStateMachine.test.ts`, `tests/unit/CameraController.test.ts`, `tests/integration/PlayerPhysics.test.ts`, `tests/e2e/player-movement.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Register `PlayerController` and `CameraController`; wire streaming focus to `PlayerController.getPosition()`; support `F4` toggle back to free-fly debug camera.
- `src/engine/RenderingEngine.ts` — Expose interpolated player & camera transforms for `PlayerView` and R3F active camera.
- `src/components/canvas/GameCanvas.tsx` — Mount `PlayerView` and sync R3F camera from `CameraController`.
- `src/components/hud/DebugOverlay.tsx` — Add player position, velocity, grounded flag, stamina, and `PlayerMovementState` readout.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
// Player tuning constants (src/systems/player/PlayerController.ts)
export interface PlayerMovementConfig {
  walkSpeedMs: number;        // 4.5
  sprintSpeedMs: number;      // 8.2
  crouchSpeedMs: number;      // 2.4
  accelGround: number;        // 28.0 m/s^2
  accelAir: number;           // 8.0 m/s^2
  jumpVelocityMs: number;     // 7.7 m/s
  gravityMs2: number;         // -22.0 m/s^2
  coyoteTimeSec: number;      // 0.12
  jumpBufferSec: number;      // 0.10
  maxSlopeClimbDeg: number;   // 45
  minSlopeSlideDeg: number;   // 50
  autoStepHeightM: number;    // 0.35
  staminaDrainPerSec: number; // 18
  staminaRegenPerSec: number; // 22
  fallDamageStartM: number;   // 6.0
}

export interface InteractionTarget {
  targetId: string;
  kind: 'vehicle' | 'mission' | 'pickup' | 'garage' | 'safehouse';
  label: string;
  position: Vec3;
  distanceM: number;
}
```

Uses canonical `IPlayerState` and `PlayerMovementState` from [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`PlayerStateMachine`:** Pure deterministic state transitions; owns zero Rapier or DOM references.
- **`PlayerController`:** Integrates horizontal/vertical velocity, invokes Rapier `KinematicCharacterController`, updates stamina/health/fall-height, exposes `getState(): IPlayerState`, and handles `setVehicleMode()` hooks for Phase 04.
- **`InteractionDetector`:** Scans registered interactable volumes within `3.0 m` and front-facing cone, returning highest-priority target.
- **`CameraController`:** Tracks pivot behind player shoulder, rotates from mouse delta, raycasts against `STATIC_WORLD` to prevent clipping, interpolates outward recovery smoothly.
- **`PlayerView`:** Renders articulated low-poly character mesh and drives procedural limb swing/lean from live velocity and `movementState`.

---

## 14. Implementation Sequence

1. Implement `PlayerStateMachine.ts` with all 11 states + unit tests (`PlayerStateMachine.test.ts`).
2. Implement `CameraController.ts` with spring-arm orbit, clamping, and pullback smoothing + unit tests (`CameraController.test.ts`).
3. Implement `InteractionDetector.ts`.
4. Implement `PlayerController.ts` using Rapier `KinematicCharacterController`, collision group `PLAYER`, coyote time, jump buffer, stamina, and fall damage.
5. Write `tests/integration/PlayerPhysics.test.ts` validating ground contact, `0.18 m` curb autostep, `30°` ramp climb, `60°` wall block, jump arc height, and fall damage.
6. Build `PlayerView.tsx` with clean procedural animation states and mount in `GameCanvas.tsx`.
7. Wire `PlayerController` and `CameraController` into `GameEngine.ts`, connecting chunk streaming focus to player position.
8. Add Playwright `player-movement.spec.ts` checking sustained `W` press moves player and produces unmistakable WebGL pixel delta.
9. Run full verification (`tsc`, `eslint`, `vitest`, `next build`, Playwright) and manual feel-test across all 4 districts.

---

## 15. Third-Party Packages Required

No new packages beyond Phase 01–02 (`three`, `@react-three/fiber`, `@dimforge/rapier3d-compat`, `zustand`, `vitest`, `@playwright/test`).

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `PlayerStateMachine.test.ts`: Exhaustive transition matrix across all 11 states, coyote window, jump buffer expiry, stagger recovery, death lock.
  - `CameraController.test.ts`: Pitch clamp `[-60°, +70°]`, yaw wrap-around, pullback snaps inward fast and recovers smoothly.
- **Vitest Headless Integration (`PlayerPhysics.test.ts`):**
  - Player drops to `y = 0` and stays grounded.
  - Walks smoothly over `0.18 m` curb without jumping.
  - Climbs `30°` ramp continuously; blocked by `90°` vertical wall with zero penetration.
  - Jump reaches `~1.2–1.5 m` apex and lands cleanly.
  - Falling `10 m` deals health damage and enters `stagger`.
- **Playwright E2E (`player-movement.spec.ts`):**
  - Click canvas, hold `W` for `1.5 s`, verify player position delta in `F3` debug overlay and non-zero canvas pixel diff.
- **Manual Checks:** Sprint across Downtown sidewalks, Harborfront piers, and Sunridge Hills switchbacks; push camera flush against skyscrapers to confirm zero interior clipping.

---

## 17. Performance Requirements

| Metric | Budget |
| :--- | :--- |
| `PlayerController` + `KinematicCharacterController` step | `< 0.5 ms` |
| `CameraController` pullback raycast | `< 0.1 ms` |
| `PlayerController` test coverage | `>= 85%` lines |
| Draw calls added by `PlayerView` | `<= 8` (1 merged/grouped rig + shadow) |
| Sustained FPS while sprinting through Downtown | `60 FPS` (`<= 16.67 ms`) |

---

## 18. Potential Problems

1. **Slope/Curb Jitter:** Aggressive `snapToGround` fights upward jump velocity, causing a stuttered launch. *Mitigation:* Disable ground snap during upward jump ticks (`velocity.y > 0`).
2. **Camera Flicker Near Corners:** Single raycast pops violently between wall edge and sky. *Mitigation:* Smooth outward recovery (`lerpRate = 8.0/s`) while keeping inward snap immediate; add minor `0.25 m` buffer offset from hit normal.
3. **Walking Off Unstreamed Chunk Edge:** If player teleports or sprints fast into a pending chunk, collider may lag by 1–2 frames. *Mitigation:* Freeze vertical drop onto safety plane if current chunk ring isn't ready yet (`SceneManager.isChunkPhysicsReady(key)`).
4. **Pointer Lock Exit Glitch:** Pressing `Escape` leaves a stale `mouseDown` or huge single-frame `lookYawDelta`. *Mitigation:* Clamp `lookYawDelta` / `lookPitchDelta` per tick and reset deltas on `pointerlockchange`.

---

## 19. Error-Handling Strategy

- **Uninitialized Rapier Handle:** Guard `fixedUpdate()` if `characterController` or `body` is disposed; log once and no-op safely.
- **Player Falls Below Kill Plane (`y < -20 m`):** Safety catch resets player to nearest valid road/spawn coordinate, clears vertical velocity, and logs a warning telemetry event.
- **NaN Position Guard:** Validate computed translation with `Number.isFinite()` before calling `setNextKinematicTranslation()`.

---

## 20. Acceptance Criteria

- [ ] Player spawns on Downtown Plaza grounded cleanly (`y ≈ 0`) and moves smoothly in all directions relative to camera yaw.
- [ ] All 11 `PlayerMovementState` transitions pass `PlayerStateMachine.test.ts`.
- [ ] Headless Rapier tests confirm curb autostep (`0.18 m`), slope climb (`30°`), vertical wall block, jump apex, and fall damage.
- [ ] `CameraController` prevents interior wall clipping across Downtown buildings.
- [ ] Chunk streaming follows player continuously across all 4 districts with zero void drops.
- [ ] `PlayerController` coverage `>= 85%` lines; `tsc`, `eslint`, `vitest`, `next build`, and `player-movement.spec.ts` pass.

---

## 21. Completion Checklist

- [ ] `PlayerController`, `PlayerStateMachine`, `InteractionDetector`, `CameraController` implemented cleanly (no React imports).
- [ ] `PlayerView` animated placeholder rig synced purely via refs in `useFrame`.
- [ ] Pointer Lock acquisition/release tested manually in Chromium.
- [ ] Kill-plane / NaN safety guards tested.
- [ ] Phase 03 acceptance criteria signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `EventBus`, `InputManager`, `PhysicsEngine`, `RenderingEngine`.
- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** *Solara Bay* 8×8 chunk grid with aligned `StaticWorld` colliders, `0.18 m` curbs, and Sunridge Hills ramps.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Fully playable third-person on-foot traversal across all 4 *Solara Bay* districts at `60 FPS`.
2. Stable `IPlayerState` output and `setVehicleMode(vehicleId, seatIndex)` / `exitVehicleAt(pos)` hooks ready for Phase 04.
3. Working `InteractionDetector` emitting `player:interacted` events for proximity targets.
4. Green unit, headless Rapier physics, and Playwright movement smoke tests.

Unblocks [PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md) and live HUD bindings in [PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md).
