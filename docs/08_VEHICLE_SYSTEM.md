# 08 — Vehicle System

> **Document Scope:** Raycast/wheel suspension model in Rapier 3D for cars and motorcycles, handling/drivetrain tuning tables, damage & destruction states, enter/exit seat alignment, camera modes, lighting & audio hooks, TypeScript contracts, and the required Vehicle Interaction Sequence diagram.  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) · [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Raycast Vehicle Physics Architecture

`VehicleController` implements an arcade-sim hybrid **raycast suspension vehicle** on top of a single dynamic Rapier rigid body per vehicle (convex box/compound hull collider). Raycast wheels avoid multi-joint solver instability in browser WASM while giving predictable grip, body roll, and drift control at **60 Hz fixed timestep**.

### 1.1 Per-Tick Force Pipeline (`60 Hz`)
For each wheel `i` (`4` for cars, `2` for motorcycles):
1. **Suspension Raycast:** Cast downward from wheel hardpoint in vehicle-local `-Y` over length `restLength + wheelRadius`.
2. **Spring-Damper Force:**
   $$F_s = k_s \cdot (\text{restLength} - d) - k_d \cdot v_{\text{compression}}$$
   Apply upward force `F_s` at the wheel contact point (creates natural pitch on braking/accel and roll in corners).
3. **Longitudinal Force (Engine / Brake):** Convert throttle/brake input and drivetrain split (`FWD` / `RWD` / `AWD`) into forward impulse at contact patch, clamped by tire friction budget.
4. **Lateral Tire Friction (Grip / Drift):** Compute lateral slip velocity `v_lat`. Apply counter-force scaled by `lateralGrip` (multiplied by `handbrakeGripFactor` during `Space` handbrake drifts).
5. **Anti-Roll & Stability Assist:** Apply subtle roll damping torque and keep center-of-mass lowered (`y = -0.35 m` relative to chassis center) so cars feel planted and resist flipping unnecessarily.
6. **Motorcycle Lean Assist:** Two-wheel motorcycles lock upright pitch/roll via a stabilizing PID torque and compute visual lean angle (`max ±32°`) proportional to speed × steer angle.

---

## 2. Vehicle Archetypes & Tuning Tables

Solara Bay ships with **5 core drivable vehicle classes** across cars and motorcycles.

| Class ID | Example Name | Drive | Wheels | Mass (kg) | Top Speed (km/h) | 0–100 km/h (s) | Max Steer (°) | Spring `k_s` | Damper `k_d` | Lateral Grip | Handbrake Drift Factor | Max HP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `sedan` | Solara Compact | FWD | 4 | `1,350` | `145` | `6.8` | `32°` | `28,000` | `4,200` | `7.5` | `0.42` | `100` |
| `coupe` | Sunrunner GT | RWD | 4 | `1,220` | `195` | `4.1` | `30°` | `34,000` | `4,800` | `8.8` | `0.34` | `95` |
| `suv` | Ridgecrest 4x4 | AWD | 4 | `2,100` | `135` | `7.4` | `30°` | `38,000` | `5,600` | `7.0` | `0.48` | `140` |
| `cruiser` | SBPD Interceptor | AWD | 4 | `1,650` | `175` | `4.9` | `32°` | `33,000` | `4,900` | `8.4` | `0.36` | `125` |
| `moto` | Coastline 650 | RWD | 2 | `240` | `180` | `3.6` | `36°` | `16,000` | `2,600` | `9.2` | `0.40` | `65` |

### 2.1 Speed-Sensitive Steering & Braking
- **Steering Attenuation:** Effective max steer angle scales down smoothly with speed (`steerScale = clamp(1 - speed / 65, 0.32, 1.0)`) so highway lane changes stay stable.
- **Braking vs Reverse:** Pressing `S` while moving forward (`vForward > 1.0 m/s`) applies braking torque. Holding `S` for `0.25 s` once stopped shifts cleanly into reverse (capped at `35%` top speed).
- **Air Control (Arcade Polish):** Minimal pitch/roll torque allowed while airborne so players can land cleanly off Sunridge/Industrial stunt ramps.

---

## 3. Damage, Smoke & Destruction Model

Vehicle integrity (`hp ∈ [0, maxHp]`) decreases from high-impulse collisions (`impulse > threshold`) and weapon hits.

| HP Band | Visual / Audio State | Handling Impact |
| --- | --- | --- |
| `70% – 100%` | Clean chassis | `100%` performance |
| `40% – 69%` | White hood steam particles + minor crunch | `95%` top speed |
| `15% – 39%` | Dark gray smoke + slight hood tilt + misfire audio | `75%` top speed, slight steering pull |
| `1% – 14%` | Engine fire particles + warning chime + `3 s` bail-out cue | `55%` top speed; HP drains `4 / s` until `0` |
| `0%` (Wrecked) | Low-poly explosion flash + blackened hull + tires detached | Undrivable; player takes `35` blast damage if still inside; owned vehicle flagged `impounded: true` |

**Non-destructive Reset:** A flipped car (`up.y < 0.25` and speed `< 1.0 m/s`) for `> 1.5 s` lets the player either press `F` to exit or `R` (flip assist impulse) to right the vehicle when stuck on geometry.

---

## 4. Enter / Exit Seat Alignment

- **Entry Seat Selection:** Check which door (`driver_left` default, or `passenger_right` if left blocked) is closest and clear via capsule overlap test.
- **Interpolation Phase (`0.45 s`):**
  1. Disable player capsule collider.
  2. Smoothly lerp player root transform to door anchor → driver seat bone.
  3. Switch `InputManager` context from `on_foot` → `in_vehicle`.
  4. Switch `CameraController` to `vehicle_chase`.
- **Exit Validation:**
  1. Cast capsule probe at `driver_left` (`1.6 m` lateral offset from vehicle).
  2. If blocked by a wall or traffic, test `driver_right`, then `rear_clear`, then `roof_top` fallback.
  3. Place player capsule at the first valid position, blend out over `0.35 s`, set vehicle handbrake if speed `< 2 m/s` (else player performs a controlled roll-out exit and receives mild `Stagger`).

---

## 5. Required Diagram (5): Vehicle Interaction Sequence

```mermaid
sequenceDiagram
    participant User as Player Input
    participant Input as InputManager
    participant Player as PlayerController
    participant Veh as VehicleController
    participant Physics as PhysicsEngine (Rapier)
    participant Cam as CameraController
    participant Audio as EventBus (Audio)
    participant Hud as HudModule (Zustand)

    User->>Input: Approach car & press [F]
    Input-->>Player: interactVehicle trigger
    Player->>Veh: requestEnter(playerId, vehicleId)
    Veh->>Physics: Overlap check door clearance (left -> right)
    Physics-->>Veh: Door anchor clear
    Veh-->>Player: Lock seat & return seatAnchor
    Player->>Physics: Disable player capsule collider
    Player->>Player: EnterVehicle tween (0.45 s)
    Player->>Input: setContext('in_vehicle')
    Player->>Cam: setMode('vehicle_chase', vehicleId)
    Veh->>Audio: emit('audio:vehicleEngine', idle)
    Veh->>Hud: setVehicleHud({ visible: true, name, speed, hp, gear })

    Note over User,Veh: Active Driving Loop (60 Hz)
    User->>Input: W/S/A/D + Space (handbrake)
    Input-->>Veh: VehicleInput snapshot
    Veh->>Physics: Apply raycast suspension + tire forces

    User->>Input: Press [F] to exit
    Veh->>Physics: Find clear exit anchor (left -> right -> rear -> roof)
    Physics-->>Veh: Valid exitPos
    Veh->>Player: beginExit(exitPos)
    Player->>Physics: Re-enable capsule at exitPos
    Player->>Input: setContext('on_foot')
    Player->>Cam: setMode('on_foot')
    Veh->>Hud: setVehicleHud({ visible: false })
```

---

## 6. Vehicle Camera Modes

Cycle modes with **`V`** while driving; hold **`C`** (or middle mouse) for look-back.

| Mode | Anchor & Offset | FOV Dynamics | Best For |
| --- | --- | --- | --- |
| `vehicle_chase` (default) | Behind & above vehicle (`dist: 6.5–8.5 m`, `height: 2.3 m`), velocity-aligned yaw lag | `62° → 78°` with speed | High-speed driving & drifting |
| `vehicle_chase_far` | Extended pullback (`dist: 9.8 m`, `height: 3.1 m`) | `64° → 80°` | Police pursuits & traffic weaving |
| `vehicle_hood` | Low forward hood mount (`y: +1.15 m`) | `68° → 82°` | Timed races & immersion |
| `look_back` | Instant `180°` flip behind front bumper while held | Same as active mode | Checking pursuing cops |

Mouse movement temporarily orbits the camera around the vehicle; after **`1.8 s`** of no mouse input while accelerating (`> 5 m/s`), the camera smoothly re-centers behind the velocity vector.

---

## 7. Lights & Audio Hooks

| System | Trigger | Behavior |
| --- | --- | --- |
| **Headlights** | Auto at `uNightFactor > 0.35` or toggle `L` | Player vehicle activates `SpotLight` + emissive lens; AI uses emissive cones only |
| **Brake Lights** | `brakeInput > 0.1` or `handbrake` | Bright red emissive tail-bar swap |
| **Reverse Lights** | `gear === 'R'` | White rear emissive swap |
| **Siren / Lightbar** | `cruiser` in active pursuit | Alternating `#2979FF` / `#FF3D57` emissive pulse + `audio:siren` |
| **Engine Audio** | Continuous `audio:vehicleEngine` | `rpmNorm ∈ [0, 1]` derived from simulated 5-speed gear ratios |
| **Tire Screech** | Lateral slip `> 3.5 m/s` or handbrake | Triggers skid particle ribbons + tire audio event |

---

## 8. TypeScript Contracts

Canonical copies also appear in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md).

```ts
export type VehicleClassId = 'sedan' | 'coupe' | 'suv' | 'cruiser' | 'moto';
export type DriveType = 'FWD' | 'RWD' | 'AWD';
export type VehicleCameraMode = 'vehicle_chase' | 'vehicle_chase_far' | 'vehicle_hood';

export interface VehicleHandlingSpec {
  id: VehicleClassId;
  displayName: string;
  driveType: DriveType;
  wheelCount: 2 | 4;
  massKg: number;
  maxSpeedKmh: number;
  maxEngineForce: number;
  maxBrakeForce: number;
  maxSteerRad: number;
  suspensionRestLength: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  lateralGrip: number;
  handbrakeGripFactor: number;
  maxHp: number;
}

export interface VehicleRuntimeState {
  vehicleId: string;
  classId: VehicleClassId;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
  speedKmh: number;
  gear: 'R' | 'N' | 1 | 2 | 3 | 4 | 5;
  rpmNorm: number;
  hp: number;
  maxHp: number;
  driverId: string | null;
  lightsOn: boolean;
  braking: boolean;
  sirenActive: boolean;
  colorHex: string;
  owned: boolean;
  impounded: boolean;
}
```

---

## 9. Related Documents

- [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) — On-foot handoff & camera controller
- [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) — AI lane-following drivers
- [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) — Police cruiser pursuit tuning
- [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) — Collision groups & sub-stepping
- [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) — Canonical `IVehicleState` contract
