# 11 — Police AI System

> **Document Scope:** 5-star wanted level escalation and cooldown rules, offense triggers and heat accumulation, line-of-sight & last-known-position memory, pursuit states, roadblock/spawn scaling per star, arrest/busted & respawn flow, and TypeScript contracts.  
> **Related Docs:** [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) · [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) · [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Wanted Level & Heat Model

`PoliceAiSystem` manages a continuous **heat score (`0 – 1000`)** mapped discretely to **`0 – 5` Wanted Stars**. This prevents twitchy star flips when minor offenses happen close together while rewarding sustained evasion.

| Stars | Heat Threshold | Escalation Behavior | Cooldown Time (No LOS) | Evasion Bonus |
| --- | --- | --- | --- | --- |
| **0★** | `0 – 49` | No pursuit; ambient cruisers ignore player | — | — |
| **1★** | `50 – 149` | Nearby officer investigates & pursues on foot/cruiser | `20 s` | `$0` |
| **2★** | `150 – 349` | Active pursuit with 2 cruisers + coordinated flanking | `30 s` | `$0` |
| **3★** | `350 – 599` | Aggressive interceptors + static roadblocks | `40 s` | `$450` + `150 XP` |
| **4★** | `600 – 849` | High-speed interceptors + multi-lane roadblocks + heavy units | `55 s` | `$600` + `250 XP` |
| **5★** | `850 – 1000` | Maximum Solara Bay lockdown; persistent search radius | `75 s` | `$750` + `400 XP` |

---

## 2. Offense Triggers & Heat Accumulation

Offenses add heat immediately when committed **within witness range** (a Police unit within `65 m`, or a civilian pedestrian who remains un-evaded for `3 s` within `30 m`).

| Offense Event | Heat Added | Witness Required | Notes |
| --- | --- | --- | --- |
| Minor traffic collision | `+20` | Yes (Police only) | Repeated hits within `5 s` stack |
| Vehicle theft (street car) | `+55` | Yes | Instant `1★` if seen |
| Reckless speeding near cruiser | `+30` | Yes (`> 110 km/h`) | `10 s` per-check cooldown |
| Striking a pedestrian | `+110` | Yes (Police or civilian) | High priority trigger |
| Brandishing / firing weapon | `+85` | Yes | `5 s` cooldown |
| Attacking / ramming police unit | `+160` | Always | Instant escalation |
| Destroying a police cruiser | `+220` | Always | Instant jump up ~1 star |
| Mission script grant (`grantWantedStars`) | Sets minimum threshold | Bypassed | Used by `m_02`, `m_05`, `m_07` |

---

## 3. Line-of-Sight (LOS) & Last-Known-Position (LKP) Memory

Every active police unit runs a staggered perception query (`5 Hz`, offset per agent):
- **Vision Cone:** `distance <= 55 m` (`40 m` at night, `28 m` if player is crouched in alley/behind cover), horizontal FOV `110°`.
- **Raycast Occlusion:** Cast against `StaticWorld` and `Vehicle` colliders (`PhysicsEngine`). Buildings, walls, and parked shipping containers reliably break LOS.
- **LKP Sharing:** When *any* unit spots the player, it broadcasts `lastKnownPosition` and resets the global `timeSinceLastSeen = 0` for the entire squad.
- **Search Radius:** Once `timeSinceLastSeen > 2.5 s`, units switch to searching around `LKP`, expanding slowly (`20 m → 75 m`) to keep evasion dynamic and fair.

---

## 4. Pursuit State Machine

```mermaid
stateDiagram-v2
    [*] --> Patrol
    Patrol --> Alert: offenseWitnessed || heat >= 50
    Alert --> Investigate: heat < 150 && !los
    Alert --> ChaseFoot: los && playerOnFoot && dist < 35m
    Alert --> ChaseVehicle: los && (playerInVehicle || dist >= 35m)
    Investigate --> ChaseFoot: los && playerOnFoot
    Investigate --> ChaseVehicle: los && playerInVehicle
    Investigate --> Cooldown: arrivedLkp && !los
    ChaseFoot --> ChaseVehicle: playerEntersVehicle || dist > 45m
    ChaseVehicle --> ChaseFoot: playerExitsVehicle && dist < 20m
    ChaseFoot --> Search: !los for 2.5s
    ChaseVehicle --> Search: !los for 2.5s
    Search --> ChaseFoot: los && playerOnFoot
    Search --> ChaseVehicle: los && playerInVehicle
    Search --> Cooldown: searchTimerDone && !los
    Cooldown --> ChaseVehicle: los
    Cooldown --> Clear: cooldownTimerDone
    Clear --> Patrol: heat = 0
```

| State | Squad Behavior | HUD Indicator |
| --- | --- | --- |
| `Patrol` | Follows `TrafficAiSystem` lane graph calmly; sirens off | Stars empty |
| `Alert` | Brief `1.0 s` radio dispatch blip; sirens engage | Solid stars |
| `Investigate` | Drives to `LKP` at moderate speed (`55 km/h`) | Solid stars |
| `ChaseFoot` | Officer exits cruiser if close; sprints at `6.2 m/s` (slower than player sprint so escapes are skill-based) | Solid red/blue pulse |
| `ChaseVehicle` | Interceptor pursues player with speed rubber-banding (soft, capped at `1.08 × playerMax`) | Solid red/blue pulse |
| `Search` | Units sweep streets around `LKP` checking sightlines | Stars flashing slow |
| `Cooldown` | Global evasion timer counts down while no unit holds LOS | Stars flashing fast |
| `Clear` | Heat reset to `0`; bonus awarded if `>= 3★`; units return to patrol | Evasion toast |

---

## 5. Spawn Caps & Roadblock Scaling per Star

Police units spawn on road nodes **`95 m – 165 m`** away from the player (preferring off-screen behind intersections) and use object pooling just like `TrafficAiSystem`.

| Wanted Stars | Max Active Cruisers | Max On-Foot Officers | Roadblocks Active | Interceptor Speed Cap | Tactics |
| --- | --- | --- | --- | --- | --- |
| **1★** | `1` | `2` | `0` | `120 km/h` | Follow & arrest |
| **2★** | `2` | `3` | `0` | `145 km/h` | Flanking chase |
| **3★** | `3` | `4` | `1` (2-car barrier) | `165 km/h` | PIT nudge + roadblock |
| **4★** | `4` | `6` | `2` (crossbar + cones) | `180 km/h` | Aggressive box-in |
| **5★** | `5` | `8` | `3` (arterial lock) | `195 km/h` | Full city containment |

**Roadblock Rules:**
- Placed only on **Bayfront Arterial** or **District Collector** straightaways `> 120 m` ahead of the player's heading.
- Always leave at least one **narrow gap (`>= 3.4 m`)** or side-alley bypass so skilled drivers can smash or thread through instead of hitting unfair dead ends.
- Despawn cleanly once player passes `> 140 m` behind them.

---

## 6. Arrest (`Busted`) & Respawn Flow

A player is **Busted** only when immobilized and cornered — never unfairly mid-speed:

- **Arrest Meter (`0 – 100%`):**
  - Fills at **`+40% / s`** when a police unit is within **`4.5 m`** of the player on foot (and player speed `< 2.0 m/s`), OR within **`6.0 m`** of a stopped player vehicle (`speed < 6 km/h`).
  - Decays rapidly at **`-60% / s`** the moment the player breaks distance or accelerates away.
- **Trigger (`100%`):**
  1. Freeze player controls (`InputManager.setContext('disabled')`).
  2. Emit `police:busted` event to `GameEngine` and `MissionManager`.
  3. Apply penalty from [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md): fine `min(cash * 0.15, $750)`, fail active mission, clear non-starter ammo.
  4. Show `Busted` overlay (`HudModule`), then respawn at **Solara Police HQ** `(920, 5, 540)` with `0★`, `hp: 100`, and safe autosave.

---

## 7. TypeScript Contracts

Canonical copies also appear in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md).

```ts
export type WantedStars = 0 | 1 | 2 | 3 | 4 | 5;

export type PolicePursuitState =
  | 'Patrol'
  | 'Alert'
  | 'Investigate'
  | 'ChaseFoot'
  | 'ChaseVehicle'
  | 'Search'
  | 'Cooldown'
  | 'Clear';

export type OffenseType =
  | 'minor_collision'
  | 'vehicle_theft'
  | 'speeding'
  | 'hit_pedestrian'
  | 'weapon_fire'
  | 'ram_police'
  | 'destroy_police';

export interface PoliceUnitState {
  unitId: string;
  kind: 'foot' | 'cruiser';
  state: PolicePursuitState;
  position: { x: number; y: number; z: number };
  hasLos: boolean;
  lastKnownTarget: { x: number; y: number; z: number } | null;
  vehicleId: string | null;
}

export interface WantedStatusSnapshot {
  heat: number;
  stars: WantedStars;
  pursuitState: PolicePursuitState;
  hasAnyLos: boolean;
  cooldownRemainingSec: number;
  arrestProgress: number;
  lastKnownPosition: { x: number; y: number; z: number } | null;
}
```

---

## 8. Related Documents

- [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) — Busted penalties & respawn loop
- [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) — Police cruiser physics & siren visuals
- [09_NPC_AND_TRAFFIC_AI.md](./09_NPC_AND_TRAFFIC_AI.md) — Civilian siren-yield behavior
- [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) — `EvadePolice` objectives
- [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) — Full `PoliceAiSystem` contract
