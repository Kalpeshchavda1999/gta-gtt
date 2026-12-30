# 07 — Player Controller

> **Document Scope:** Kinematic character controller architecture (Rapier 3D capsule), desktop input mapping, movement & animation state machines, third-person spring-arm camera with collision avoidance, slope/step handling, TypeScript contracts, and the required Player Movement Sequence diagram.  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Kinematic Character Architecture

`PlayerController` uses Rapier 3D's **Kinematic Character Controller** (`KinematicCharacterController`) paired with a vertical **capsule collider** rather than a fully dynamic rigid body. This avoids accidental tipping, slope sliding, and bouncy wall collisions while delivering crisp arcade responsiveness.

| Parameter | Standing | Crouched | Notes |
| --- | --- | --- | --- |
| Capsule Radius (`r`) | `0.38 m` | `0.38 m` | Fits cleanly through `1.2 m` doorways |
| Cylinder Half-Height (`hh`) | `0.52 m` | `0.27 m` | Total height `= 2*hh + 2*r` (`1.80 m` / `1.30 m`) |
| Character Offset (`skinWidth`) | `0.04 m` | `0.04 m` | Prevents z-fighting and tunneling into thin walls |
| Max Slope Climb Angle | `42°` | `38°` | Steeper surfaces slide downhill cleanly |
| Min Slope Slide Angle | `45°` | `42°` | Applies tangential slide vector |
| Auto-Step Max Height | `0.45 m` | `0.25 m` | Clears curbs (`0.18 m`) and stairs smoothly |
| Auto-Step Min Width | `0.25 m` | `0.25 m` | Prevents stepping onto razor ledges |
| Snap-to-Ground Distance | `0.35 m` | `0.30 m` | Keeps player glued when running down ramps |
| Gravity | `-24.0 m/s²` | `-24.0 m/s²` | Snappier than real `-9.81` for arcade jump feel |
| Max Fall Speed | `-35.0 m/s` | `-35.0 m/s` | Terminal velocity cap |

### 1.1 Movement Tuning Constants

| Action | Target Speed | Acceleration | Deceleration | Stamina Cost |
| --- | --- | --- | --- | --- |
| `Walk` (default) | `4.8 m/s` | `28 m/s²` | `32 m/s²` | `0` |
| `Sprint` (`Shift`) | `8.4 m/s` | `22 m/s²` | `26 m/s²` | `22 / s` |
| `Crouch` (`C` / `Ctrl`) | `2.6 m/s` | `18 m/s²` | `24 m/s²` | `0` |
| `Air Control` | `0.45 × ground` | `10 m/s²` | `2 m/s²` | `0` |
| `Jump Impulse` | `vy = 8.4 m/s` (~`1.47 m` apex) | Instant | Gravity | `15` flat |

---

## 2. Desktop Input Mapping (`InputManager` → `on_foot` Context)

| Input | Action | Mode | Notes |
| --- | --- | --- | --- |
| `W / A / S / D` or Arrows | Move forward/back/left/right | Continuous | Normalized diagonal vector |
| `Mouse Move` | Orbit camera yaw/pitch | Pointer Lock | Sensitivity read from Cookie settings |
| `Shift` | Sprint | Hold | Requires `stamina > 10` to initiate |
| `Space` | Jump | Tap (buffered `0.12 s`) | Coyote time `0.10 s` after leaving ledge |
| `C` or `Left Ctrl` | Crouch | Toggle / Hold (setting) | Headroom raycast checked before standing |
| `F` | Enter / Exit Vehicle | Tap | Highest priority contextual vehicle action |
| `E` | Context Interact | Tap | Mission start, save, garage, shop |
| `Q` | Quick-use Medkit | Tap | Consumes 1 Medkit if `hp < 100` |
| `1–4` / Scroll | Switch Hotbar Slot | Tap | Weapons & utility tools |
| `Esc` / `P` | Pause Menu | Tap | Releases Pointer Lock automatically |
| `Tab` | Open Map Overlay | Toggle | Does not pause physics in future MP |

---

## 3. Player Movement State Machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Walk: moveInput > 0.1
    Walk --> Idle: moveInput <= 0.1
    Walk --> Sprint: holdShift && stamina > 10
    Sprint --> Walk: releaseShift || stamina <= 0
    Idle --> Crouch: toggleCrouch
    Walk --> Crouch: toggleCrouch
    Crouch --> Idle: standClear && !crouch
    Idle --> Jump: jumpPressed && grounded/coyote
    Walk --> Jump: jumpPressed && grounded/coyote
    Sprint --> Jump: jumpPressed && grounded/coyote
    Jump --> Fall: vy < 0
    Walk --> Fall: !grounded && !coyote
    Sprint --> Fall: !grounded && !coyote
    Fall --> Land: grounded
    Land --> Idle: landTimerDone && speed < 0.2
    Land --> Walk: landTimerDone && speed >= 0.2
    Idle --> EnterVehicle: interactVehicle
    Walk --> EnterVehicle: interactVehicle
    Sprint --> EnterVehicle: interactVehicle
    EnterVehicle --> ExitVehicle: exitRequested
    ExitVehicle --> Idle: exitAnimDone
    Walk --> Stagger: heavyImpact
    Idle --> Stagger: heavyImpact
    Stagger --> Idle: staggerTimerDone
    Idle --> Dead: hp <= 0
    Walk --> Dead: hp <= 0
    Sprint --> Dead: hp <= 0
    Fall --> Dead: hp <= 0
    Stagger --> Dead: hp <= 0
    Dead --> Idle: respawn
```

### 3.1 State Descriptions

| State | Physics Behavior | Allowed Transitions Out |
| --- | --- | --- |
| `Idle` | Velocity damped to `0`, grounded snap | `Walk`, `Crouch`, `Jump`, `EnterVehicle`, `Stagger`, `Dead` |
| `Walk` | Camera-relative planar velocity up to `4.8 m/s` | `Idle`, `Sprint`, `Crouch`, `Jump`, `Fall`, `EnterVehicle`, `Stagger`, `Dead` |
| `Sprint` | Up to `8.4 m/s`; drains stamina; FOV widens slightly (`+5°`) | `Walk`, `Jump`, `Fall`, `EnterVehicle`, `Stagger`, `Dead` |
| `Jump` | Vertical impulse applied once; air control active | `Fall`, `Dead` |
| `Fall` | Tracks `fallStartY`; applies fall damage if `drop > 8 m` | `Land`, `Dead` |
| `Land` | `0.15 s` light (`> 4 m` drop) or `0.35 s` heavy (`> 8 m` drop) recovery | `Idle`, `Walk`, `Dead` |
| `Crouch` | Reduced capsule height; slower speed; lower visibility radius to AI | `Idle` (only when overhead raycast is clear), `Dead` |
| `EnterVehicle` | Capsule disabled, player smoothly interpolates to seat bone (`0.45 s`) | `ExitVehicle` |
| `ExitVehicle` | Finds clear side raycast, enables capsule, blends back to `Idle` (`0.35 s`) | `Idle`, `Dead` |
| `Stagger` | Short knockback velocity decay (`0.45 s`), input locked | `Idle`, `Dead` |
| `Dead` | Input locked, ragdoll/slump animation, awaits Hospital respawn | `Idle` (via respawn reset) |

---

## 4. Required Diagram (4): Player Movement Sequence

```mermaid
sequenceDiagram
    participant User as Keyboard / Mouse
    participant Input as InputManager
    participant Engine as GameEngine (60 Hz)
    participant Player as PlayerController
    participant Physics as PhysicsEngine (Rapier)
    participant Cam as CameraController
    participant Render as RenderingEngine (Three/R3F)
    participant Hud as HudModule (Zustand)

    User->>Input: WASD / Shift / Space / MouseDelta
    Input-->>Engine: Snapshot IPlayerInput (buffered jump/interact)
    Engine->>Player: fixedUpdate(dt = 1/60, input, cameraYaw)
    Player->>Player: Update FSM, coyote timer, stamina & desired delta
    Player->>Physics: computeColliderMovement(capsule, desiredDelta)
    Physics-->>Player: Resolved movement vector + grounded/normal/slope
    Player->>Physics: setNextKinematicTranslation(newPos)
    Player->>Cam: updateTarget(newPos, playerState, dt)
    Cam->>Physics: sphereCast(pivot -> desiredCamPos, radius=0.25)
    Physics-->>Cam: Clamped distance (collision avoidance)
    Engine->>Hud: Throttled snapshot (<= 10 Hz: speed, stamina, state, prompt)
    Render->>Player: Read latest interpolated transform (ref, no React re-render)
    Render->>Cam: Read camera pose
    Render-->>User: Present 60 FPS frame
```

---

## 5. Animation State Machine

The player rig uses a low-poly humanoid glTF skeleton driven by `THREE.AnimationMixer` inside `RenderingEngine`. The headless `PlayerController` never touches Three.js directly; it only outputs `{ animState, locomotionSpeed, grounded, crouchWeight }`.

| `animState` | Clip Name | Blend Time | Loop | Trigger Condition |
| --- | --- | --- | --- | --- |
| `Idle` | `player_idle` | `0.20 s` | Yes | Speed `< 0.15 m/s` grounded |
| `Walk` | `player_walk` | `0.15 s` | Yes | Speed `0.15 – 5.2 m/s` (playback rate scaled by speed) |
| `Sprint` | `player_sprint` | `0.15 s` | Yes | Speed `> 5.2 m/s` |
| `CrouchIdle` / `CrouchWalk` | `player_crouch_*` | `0.18 s` | Yes | `state === 'Crouch'` |
| `Jump` | `player_jump_up` | `0.08 s` | No | `state === 'Jump'` |
| `Fall` | `player_fall_loop` | `0.15 s` | Yes | `state === 'Fall'` |
| `Land` | `player_land` | `0.10 s` | No | `state === 'Land'` |
| `EnterVehicle` / `ExitVehicle` | `player_door_open` | `0.12 s` | No | Vehicle seat transitions |
| `Stagger` | `player_stagger` | `0.08 s` | No | Heavy impact / melee hit |
| `Dead` | `player_down` | `0.20 s` | Clamp | `hp <= 0` |

**Footstep events:** When `player_walk` or `player_sprint` crosses normalized stride timestamps (`0.22`, `0.72`), emit `audio:footstep` with the surface material returned by the ground raycast.

---

## 6. Third-Person Spring-Arm Camera

Managed by `CameraController` in `on_foot` mode:

- **Pivot Anchor:** `(playerPos.x, playerPos.y + 1.55, playerPos.z)` (`1.10 m` when crouched), offset `+0.35 m` right for clear GTA-style over-the-shoulder framing.
- **Arm Length:** Default `5.2 m` (user configurable `3.5 m – 8.0 m`).
- **Pitch Limits:** `[-25°, +65°]` (`0°` is level horizon).
- **Collision Avoidance:** Casts a Rapier sphere (`radius = 0.25 m`) against `StaticWorld` only (ignoring `Npc`, `Player`, `Trigger`). Pulls camera immediately inward on hit (`lerp = 0.90`), and relaxes outward smoothly (`lerp = 0.12`) when clear.
- **Smoothing:** Exponential damping on pivot position (`1 - exp(-14 * dt)`) so micro-steps on curbs never jitter the viewport.
- **FOV:** Base `60°`, widening smoothly to `65°` while sprinting.

---

## 7. Slope, Step & Fall Damage Rules

- **Ground Probe:** Separate short downward cast (`0.45 m`) identifies surface material (`asphalt`, `grass`, `sand`, `wood`, `metal`) for footsteps and grip.
- **Overhead Clearance:** When leaving `Crouch`, cast upward capsule sweep (`+0.55 m`). If blocked, remain crouched until clear.
- **Fall Damage Formula:**
  - `drop <= 8.0 m`: `0` damage
  - `8.0 m < drop <= 20.0 m`: `damage = Math.round((drop - 8.0) * 6)` (`0 – 72 HP`)
  - `drop > 20.0 m`: `100 HP` (instant `Wasted`)
- **Water Handling:** Player entering deep ocean (`y < -1.1 m`) switches to automatic slow swim-buoyancy clamped at `y = -0.2 m` back toward shore (full diving is out of scope for v1).

---

## 8. TypeScript Contracts

Canonical copies also appear in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md).

```ts
export type PlayerMoveState =
  | 'Idle'
  | 'Walk'
  | 'Sprint'
  | 'Jump'
  | 'Fall'
  | 'Land'
  | 'Crouch'
  | 'EnterVehicle'
  | 'ExitVehicle'
  | 'Stagger'
  | 'Dead';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlayerControllerConfig {
  radius: number;
  standingHalfHeight: number;
  crouchingHalfHeight: number;
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  jumpSpeed: number;
  gravity: number;
  maxSlopeClimbRad: number;
  maxStepHeight: number;
  coyoteTimeSec: number;
  jumpBufferSec: number;
}

export interface PlayerRuntimeSnapshot {
  position: Vec3;
  yaw: number;
  velocity: Vec3;
  state: PlayerMoveState;
  grounded: boolean;
  crouching: boolean;
  hp: number;
  armor: number;
  stamina: number;
  currentVehicleId: string | null;
  surfaceMaterial: 'asphalt' | 'grass' | 'sand' | 'wood' | 'metal';
}
```

---

## 9. Related Documents

- [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) — Entering/exiting vehicle handoff
- [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) — Rapier collision masks & fixed timestep
- [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md) — Prompt & vitals HUD binding
- [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) — Full module interface definitions
