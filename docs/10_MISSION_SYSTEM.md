# 10 — Mission System

> **Document Scope:** Data-driven JSON mission schema, mission lifecycle FSM, objective types, checkpoint/fail/retry flow, rewards, 7 concrete Solara Bay missions, TypeScript contracts, and the required Mission Execution Sequence diagram.  
> **Related Docs:** [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) · [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) · [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) · [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Data-Driven Mission Architecture

`MissionManager` runs entirely from **validated JSON mission definitions** loaded from `public/assets/missions/*.json` (no mission logic hard-coded in React components). This allows adding new Solara Bay story jobs, side deliveries, or timed races with zero engine changes.

### 1.1 Supported Objective Types

| Type | Completion Condition | Optional Parameters | HUD Indicator |
| --- | --- | --- | --- |
| `ReachLocation` | Player enters sphere `(targetPos, radius)` | `requireVehicle?`, `radius` | Pulsing vertical beacon + minimap dot |
| `EnterVehicle` | Player enters matching `vehicleId` or `classId` | `spawnPos?`, `classId` | Vehicle highlight arrow |
| `CollectItem` | Player collects `count` spawned pickups | `itemIds[]`, `spawnPoints[]` | Glowing rotating crate + counter |
| `Deliver` | Player reaches drop-off holding `itemId` or inside target vehicle | `dropOffPos`, `minIntegrity?` | Green route marker + integrity bar |
| `EvadePolice` | Wanted level drops to `0` (`Clear`) | `minHeatStars?` | Flashing star countdown banner |
| `DefeatTarget` | Target NPC/vehicle neutralized or disabled | `targetIds[]`, `allowRam?` | Red target chevron |
| `TimedRace` | Cross ordered checkpoints before `timeLimitSec` | `checkpoints[]`, `timeLimitSec` | Countdown clock + split delta |

---

## 2. Mission Lifecycle FSM

```mermaid
stateDiagram-v2
    [*] --> Locked
    Locked --> Available: prereqMet && rank >= minRank
    Available --> Active: playerStartsMission
    Active --> ObjectiveComplete: objectiveConditionMet
    ObjectiveComplete --> Active: hasNextObjective
    ObjectiveComplete --> Succeeded: allObjectivesComplete
    Active --> Failed: timerExpired || wasted || busted || targetDestroyed
    Active --> Abandoned: playerAbandonsMenu
    Failed --> Active: retryFromCheckpoint
    Failed --> Available: cancelMission
    Abandoned --> Available: resetToMarker
    Succeeded --> [*]
```

| State | Behavior | Persistence |
| --- | --- | --- |
| `Locked` | Hidden or grayed map icon; prereqs not yet met | Computed from completed IDs + rank |
| `Available` | Start marker active in world & minimap | Saved flag |
| `Active` | Objectives ticking; HUD displays current task & timer | Not mid-mission resumed on full reload (restarts at marker to avoid corrupt world state) |
| `ObjectiveComplete` | `1.0 s` chime + banner; advances `objectiveIndex` and stores **in-memory checkpoint** | Transient |
| `Succeeded` | Awards Cash, XP, unlocks; triggers safe autosave (`IndexedDB`) | Recorded in `completedMissionIds[]` |
| `Failed` | Shows fail reason + `[R] Retry Checkpoint` / `[Esc] Exit` | Clears transient spawns |
| `Abandoned` | Cleans up mission vehicles/props; restores marker | Reverts to `Available` |

---

## 3. Required Diagram (6): Mission Execution Sequence

```mermaid
sequenceDiagram
    participant Player as Player / Input
    participant Scene as SceneManager
    participant Mission as MissionManager
    participant Veh as VehicleController
    participant Police as PoliceAiSystem
    participant Prog as ProgressionManager
    participant Store as StorageService (IndexedDB)
    participant Hud as HudModule (Zustand)

    Player->>Scene: Walk into mission marker & press [E]
    Scene-->>Mission: startMission(missionId)
    Mission->>Mission: Validate prereqs & transition Available -> Active
    Mission->>Scene: Spawn mission vehicles / pickups / markers
    Mission->>Hud: Show objective banner & minimap waypoint

    loop Active Objective Evaluation (10 Hz)
        Mission->>Player: Read position / currentVehicleId
        Mission->>Veh: Check integrity / enter status
        Mission->>Police: Check wanted stars (if EvadePolice)
        Mission-->>Mission: Condition satisfied?
    end

    Mission->>Mission: Save checkpoint & ObjectiveComplete -> next objective
    Mission->>Hud: Toast "Objective Complete" + audio:mission(checkpoint)

    Note over Mission,Police: Final Objective Cleared
    Mission->>Mission: Transition -> Succeeded
    Mission->>Prog: awardCash(rewardCash) + awardXp(rewardXp)
    Mission->>Scene: Cleanup mission-tagged entities
    Mission->>Store: requestAutosave('mission_complete')
    Mission->>Hud: Display Mission Summary overlay
```

---

## 4. Sample JSON Mission Definition

```json
{
  "id": "m_02_harbor_express",
  "title": "Harbor Express",
  "district": "Harborfront",
  "description": "Grab the Sunrunner GT at the Marina Pier and deliver the encrypted manifest to Solara Tower before the timer runs out.",
  "minRank": 1,
  "prereqs": ["m_01_welcome_bay"],
  "startPosition": { "x": 300, "y": 2, "z": 1300 },
  "startRadius": 3.5,
  "timeLimitSec": 120,
  "repeatable": false,
  "rewards": {
    "cash": 850,
    "xp": 300,
    "unlockFlags": ["garage_harbor_intro"]
  },
  "objectives": [
    {
      "id": "obj_1",
      "type": "EnterVehicle",
      "label": "Enter the Sunrunner GT at the pier",
      "vehicleClass": "coupe",
      "spawn": { "x": 312, "y": 2.2, "z": 1292, "yaw": 1.57 }
    },
    {
      "id": "obj_2",
      "type": "Deliver",
      "label": "Deliver the manifest to Solara Tower",
      "targetPos": { "x": 1100, "y": 6, "z": 480 },
      "radius": 6.0,
      "minVehicleIntegrity": 0.25,
      "checkpointOnComplete": true
    },
    {
      "id": "obj_3",
      "type": "EvadePolice",
      "label": "Lose the police tail",
      "grantWantedStars": 2
    }
  ]
}
```

---

## 5. Checkpoint, Fail & Retry Flow

- **Checkpoints:** Stored in-memory at the start of any objective marked `checkpointOnComplete: true` (records player spawn pos, vehicle state, elapsed timer bonus, and completed sub-items).
- **Failure Triggers:**
  - `Wasted` (`hp <= 0`) or `Busted` (police arrest).
  - Timer expired (`timeLimitSec <= 0`).
  - Required mission vehicle destroyed (`hp === 0`).
- **Retry Behavior:** Pressing `R` on the Mission Failed screen resets transient mission spawns, heals the player to `100 HP`, restores the checkpoint vehicle, clears unwanted stars (or resets to the objective's starting star level), and resumes immediately with zero loading screen.

---

## 6. Concrete Solara Bay Mission Slate (7 Missions)

| ID | Title | District | Min Rank | Objective Chain | Time Limit | Rewards (`$ / XP`) |
| --- | --- | --- | --- | --- | --- | --- |
| `m_01_welcome_bay` | Welcome to Solara Bay | Downtown | 1 | `ReachLocation` (Garage #1) → `EnterVehicle` (Sedan) → `ReachLocation` (Safe House #1) | None | `$400 / 150 XP` |
| `m_02_harbor_express` | Harbor Express | Harborfront | 1 | `EnterVehicle` (Coupe) → `Deliver` (Solara Tower) → `EvadePolice` (2★) | `120 s` | `$850 / 300 XP` |
| `m_03_ridge_runner` | Ridge Runner | Sunridge Hills | 2 | `TimedRace` (8 switchback checkpoints ending at Overlook Arch) | `95 s` | `$950 / 350 XP` |
| `m_04_dockside_cache` | Dockside Cache | Industrial Flats | 2 | `CollectItem` (4 manifests inside Container Yard) → `Deliver` (Marina Pier) | `180 s` | `$1,100 / 400 XP` |
| `m_05_impound_break` | Impound Break | Industrial Flats | 3 | `ReachLocation` (Impound Lot) → `EnterVehicle` (SUV) → `EvadePolice` (3★) → `Deliver` (Garage #2) | None | `$1,500 / 500 XP` |
| `m_06_sunset_sprint` | Sunset Sprint | Harborfront → Sunridge | 3 | `EnterVehicle` (Moto) → `TimedRace` (10 coastal checkpoints to Lighthouse) | `110 s` | `$1,400 / 450 XP` |
| `m_07_solara_vault` | Downtown Sweep | Downtown | 5 | `ReachLocation` (Central Bank) → `DefeatTarget` (2 decoy vans) → `CollectItem` (Keycard) → `EvadePolice` (4★) | `240 s` | `$2,500 / 900 XP` |

---

## 7. TypeScript Contracts

Canonical copies also appear in [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md).

```ts
export type MissionLifecycleState =
  | 'Locked'
  | 'Available'
  | 'Active'
  | 'ObjectiveComplete'
  | 'Succeeded'
  | 'Failed'
  | 'Abandoned';

export type ObjectiveType =
  | 'ReachLocation'
  | 'EnterVehicle'
  | 'CollectItem'
  | 'Deliver'
  | 'EvadePolice'
  | 'DefeatTarget'
  | 'TimedRace';

export interface MissionReward {
  cash: number;
  xp: number;
  unlockFlags?: string[];
}

export interface MissionObjectiveDef {
  id: string;
  type: ObjectiveType;
  label: string;
  targetPos?: { x: number; y: number; z: number };
  radius?: number;
  vehicleClass?: 'sedan' | 'coupe' | 'suv' | 'cruiser' | 'moto';
  count?: number;
  minVehicleIntegrity?: number;
  grantWantedStars?: number;
  checkpoints?: Array<{ x: number; y: number; z: number }>;
  checkpointOnComplete?: boolean;
}

export interface MissionDefinition {
  id: string;
  title: string;
  district: 'Harborfront' | 'Downtown' | 'Sunridge Hills' | 'Industrial Flats';
  description: string;
  minRank: number;
  prereqs: string[];
  startPosition: { x: number; y: number; z: number };
  startRadius: number;
  timeLimitSec?: number;
  repeatable: boolean;
  rewards: MissionReward;
  objectives: MissionObjectiveDef[];
}
```

---

## 8. Related Documents

- [05_GAME_WORLD_DESIGN.md](./05_GAME_WORLD_DESIGN.md) — Mission POI locations
- [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) — Economy, XP curve & unlocks
- [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) — `EvadePolice` heat integration
- [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) — Saving `completedMissionIds`
- [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) — Full `MissionManager` interface
