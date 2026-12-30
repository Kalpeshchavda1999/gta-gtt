# 06 — Gameplay Systems

> **Document Scope:** Core gameplay loop, interaction system, player vital stats, inventory & slots, progression/unlocks, vehicle ownership & garage, economy sinks/sources, audio event hooks, and failure/respawn flows for *Solara Bay*.  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) · [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) · [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Core Gameplay Loop

*Solara Bay* uses a tight, browser-friendly sandbox loop built around **short 3–6 minute high-reward activities** interleaved with free-roam exploration:

1. **Explore & Spot Opportunity:** Traverse Solara Bay on foot or in a vehicle; discover missions, safe houses, garages, collectibles, and stunts.
2. **Interact & Commit:** Approach a world marker or vehicle, trigger the contextual interaction prompt (`E` / `F`), and enter a mission or acquire a ride.
3. **Execute Under Pressure:** Complete navigation, delivery, timed race, collection, or combat objectives while managing health, stamina, vehicle integrity, and Police AI wanted stars.
4. **Reward & Escalate:** Earn **Cash (`$`)**, **XP**, and **Unlock Flags**; bank upgrades, buy/repair vehicles, restore armor/consumables, and autosave locally to IndexedDB.
5. **Repeat / Free Roam:** Higher player rank unlocks faster vehicles, secondary safe houses, higher-paying missions, and tougher police escalation.

```mermaid
flowchart LR
    Explore["Free Roam Exploration"] --> Interact["Interact / Start Activity"]
    Interact --> Execute["Complete Objective (Drive / Chase / Evade)"]
    Execute --> Police["Wanted Heat / Risk"]
    Police --> Reward["Earn Cash, XP & Unlocks"]
    Reward --> Upgrade["Garage / Shop / Safe House"]
    Upgrade --> Save["Autosave (IndexedDB)"]
    Save --> Explore
```

---

## 2. World Interaction System

All interactive objects (vehicles, mission markers, garage terminals, safe house doors, collectible crates, med-kits) register as `Interactable` entities inside `SceneManager` and are evaluated by `PlayerController` every fixed tick (`60 Hz` query, throttled UI emit on target change).

### 2.1 Dual Detection Pipeline (Proximity + Camera Raycast)
1. **Proximity Filter:** Query active-chunk `Interactable` sensors within **`maxRadius`** (default `3.0 m` for props/doors, `3.5 m` for vehicles, `4.5 m` for garage terminals).
2. **Facing / Raycast Bias:** Cast a short ray from the camera center through the player's forward cone (`dot(playerForward, dirToTarget) >= 0.35`).
3. **Priority Scoring:** When multiple targets overlap, score each candidate:
   `score = (priority * 10) - (distance * 2) + (raycastHit ? 6 : 0)`
4. **Prompt Emission:** Emit `ui:interactionPrompt` only when the winning `targetId` changes (never every frame) so React/HUD avoids 60 FPS re-renders.

### 2.2 Interaction Categories

| Kind | Default Key | Hold/Tap | Distance | Example Prompt | Target Module |
| --- | --- | --- | --- | --- | --- |
| `vehicle_enter` | `F` | Tap | `3.5 m` | `Press [F] Enter Sunrunner GT` | `VehicleController` |
| `mission_start` | `E` | Tap | `3.0 m` | `Press [E] Start "Dockside Rush"` | `MissionManager` |
| `garage_open` | `E` | Tap | `4.5 m` | `Press [E] Open Garage` | `HudModule` + `VehicleController` |
| `safehouse_save` | `E` | Tap | `2.5 m` | `Press [E] Rest & Save Game` | `StorageService` |
| `pickup_collect` | Auto / `E` | Auto on touch | `1.5 m` | `Picked up Medkit (+40 HP)` | `InventoryManager` |
| `vendor_buy` | `E` | Tap | `3.0 m` | `Press [E] Supplies Shop` | `InventoryManager` |

---

## 3. Player Vital Stats & Attributes

Managed as part of player runtime state and mirrored to Zustand at throttled intervals (`<= 10 Hz` or on discrete delta).

| Stat | Range | Initial Value | Regeneration / Drain Rules | Persistence |
| --- | --- | --- | --- | --- |
| **Health (`hp`)** | `0 – 100` | `100` | No passive regen; restored via Medkit (`+40`), Safe House rest (full), or Hospital respawn | IndexedDB save |
| **Armor (`armor`)** | `0 – 100` | `0` | Absorbs `80%` of ballistic/impact damage before Health; bought or looted via Kevlar Vest | IndexedDB save |
| **Stamina (`stamina`)** | `0 – 100` | `100` | Drains `22 / s` while sprinting; jump costs `15`; regenerates `18 / s` after `1.2 s` delay | Runtime only (reset to 100 on load) |
| **Wanted Level (`stars`)** | `0 – 5` | `0` | Driven by `PoliceAiSystem` heat score; decays when out of police LOS | Reset to `0` on save load (prevents soft-locks) |
| **Cash (`cash`)** | `0 – 99,999,999` | `$500` | Earned via missions, pickups, stunts; spent on repairs, gear, properties, penalties | IndexedDB save |
| **XP (`xp`)** | `0 – ∞` | `0` | Awarded on mission completion, police evasion, collectibles, stunts | IndexedDB save |
| **Rank (`level`)** | `1 – 20` | `1` | Derived from cumulative XP curve (`ProgressionManager`) | Derived / IndexedDB save |

---

## 4. Inventory System (`InventoryManager`)

Inventory uses a lightweight, slot-based model tailored to quick keyboard access (`1–4` hotbar) and simple UI management.

### 4.1 Slot Allocation

| Category | Slot Count | Stack Rule | Usage |
| --- | --- | --- | --- |
| **Weapons / Tools** | `4` dedicated slots (`melee`, `sidearm`, `compact`, `utility`) | Unique item per slot (non-stacking) | Equip/switch with keys `1–4` or scroll wheel |
| **Consumables** | `4` slots | Stackable (max `5` per item type) | Medkit (`Q` quick-heal), Armor Plate, Repair Wrench, Energy Drink |
| **Key / Mission Items** | Unlimited (virtual bag) | Tagged with `missionId` | Auto-cleared when mission ends or fails |
| **Collectibles** | Tracked counter | Unique `collectibleId` flags | Hidden Solar Shards (`20` across Solara Bay) |

### 4.2 Starter & Unlockable Items

| Item ID | Name | Category | Price | Effect | Unlock Rank |
| --- | --- | --- | --- | --- | --- |
| `item_medkit` | Medkit | Consumable | `$120` | Restores `+40 HP` over `1.5 s` | 1 |
| `item_armor` | Kevlar Vest | Consumable | `$250` | Restores `+50 Armor` immediately | 1 |
| `item_energy` | Solar Fizz | Consumable | `$50` | Full stamina + `20 s` no-drain | 1 |
| `item_wrench` | Field Wrench | Consumable | `$180` | Restores `+35%` current vehicle HP | 2 |
| `wpn_baton` | Utility Baton | Melee | `$0` (starter) | Short-range stagger/knockback | 1 |
| `wpn_pistol` | Bay-9 Compact | Sidearm | `$450` | Low-poly non-gore stun/takedown rounds | 2 |
| `wpn_smg` | Drift-X Compact | Compact | `$1,200` | Rapid-fire mission tool | 5 |

> **Design Note:** All combat feedback uses stylized low-poly sparks, hitstop, and ragdoll/stagger knockouts without realistic gore to keep the presentation clean and broadly accessible.

---

## 5. Progression & Unlocks (`ProgressionManager`)

XP follows a gentle quadratic curve so early ranks arrive quickly during the first 15 minutes of play:

$$\text{XP}_{\text{total}}(L) = 250 \times (L - 1)^2$$

| Rank | Cumulative XP | Key Unlocks |
| --- | --- | --- |
| **1** | `0` | Starter safe house (Bayfront #1), Downtown Garage #1, Economy Sedan, Baton |
| **2** | `250` | `wpn_pistol`, `item_wrench`, Street Courier & Harbor missions |
| **3** | `1,000` | Sunset Ridge Villa (Safe House #2), Harbor Customs Garage #2, Sport Coupe purchase |
| **4** | `2,250` | `+15%` Mission Cash bonus passive, Motorcycle dealership unlock |
| **5** | `4,000` | `wpn_smg`, Downtown High-Stakes missions, Heavy SUV purchase |
| **7** | `9,000` | `+20%` Max Stamina passive, Hypercar showroom unlock |
| **10** | `20,250` | Free garage repairs, golden license plate cosmetic |

---

## 6. Vehicle Ownership & Garage System

Players can temporarily drive any street/traffic vehicle (`stolen` / `borrowed`), or **own** vehicles stored permanently in their garages (`IndexedDB`).

- **Garage Capacity:** `4` owned vehicle slots per garage (`8` total slots across Downtown #1 and Harbor Customs #2).
- **Ownership Actions:**
  - **Store:** Park a valid vehicle in the garage bay to claim or save it.
  - **Spawn / Retrieve:** Select an owned vehicle from the garage UI to materialize it outside the bay.
  - **Repair:** Restore vehicle chassis & engine HP to `100%` (`$150` flat fee, free at Rank 10).
  - **Respray:** Choose from 12 curated low-poly palette colors (`$100`); also clears minor police heat flags if player is currently out of sight (`1–2` stars only).
  - **Impound Recovery:** If an owned vehicle is destroyed (`hp === 0`), it is marked `impounded: true` and can be reclaimed at the **Industrial Impound Lot** for `$300` (never permanently lost).

---

## 7. Economy Sources & Sinks

| Flow | Source / Sink | Typical Amount | Balancing Purpose |
| --- | --- | --- | --- |
| **Source** | Story / Side Missions | `$400 – $2,500` | Primary income driver |
| **Source** | Timed Races & Stunts | `$250 – $800` | Repeatable skill income |
| **Source** | Solar Shard Collectibles | `$200` each (`$4,000` total) | Rewards world exploration |
| **Source** | Police Evasion Bonus (3★+) | `$150 × stars` | Risk-reward payoff |
| **Sink** | Vehicle Purchase | `$3,500 – $25,000` | Long-term progression goal |
| **Sink** | Garage Repair & Respray | `$100 – $150` | Encourages clean driving |
| **Sink** | Consumables & Gear | `$50 – $1,200` | Ongoing tactical prep |
| **Sink** | Hospital Bill (Wasted) | `10%` of cash (cap `$500`) | Meaningful fail penalty without bankruptcy |
| **Sink** | Bail Fine (Busted) | `15%` of cash (cap `$750`) + ammo confiscation | Discourages reckless high-star arrests |
| **Sink** | Impound Recovery | `$300` | Recovers destroyed owned vehicles |

---

## 8. Audio Event Hooks

Audio playback is decoupled from gameplay systems via the typed `EventBus` (see [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md)). Systems emit semantic events; the future Web Audio synthesizer/mixer consumes them.

| Event Name | Payload | Trigger |
| --- | --- | --- |
| `audio:footstep` | `{ surface: 'asphalt' \| 'sand' \| 'wood' \| 'grass'; speed: number }` | `PlayerController` stride phase |
| `audio:ui` | `{ kind: 'hover' \| 'confirm' \| 'cancel' \| 'cash' \| 'levelup' }` | `HudModule` / `ProgressionManager` |
| `audio:pickup` | `{ itemId: string; kind: 'health' \| 'armor' \| 'collectible' }` | `InventoryManager` |
| `audio:mission` | `{ kind: 'start' \| 'checkpoint' \| 'success' \| 'fail' }` | `MissionManager` |
| `audio:vehicleEngine` | `{ rpmNorm: number; throttle: number; vehicleClass: string }` | `VehicleController` (continuous) |
| `audio:vehicleImpact` | `{ impulse: number; material: 'metal' \| 'wall' \| 'prop' }` | `PhysicsEngine` collision callback |
| `audio:siren` | `{ intensity: number; distance: number }` | `PoliceAiSystem` |

---

## 9. Failure & Respawn Flow (`Wasted` / `Busted`)

| State | Trigger | Penalty | Respawn Location | Post-Respawn State |
| --- | --- | --- | --- | --- |
| **Wasted** | `player.hp <= 0` | `min(cash * 0.10, $500)`; fail active mission | **Solara General Hospital** `(1040, 5, 660)` | `hp: 100`, `armor: 0`, `stamina: 100`, `stars: 0` |
| **Busted** | Arrested by Police AI while cornered/immobilized | `min(cash * 0.15, $750)`; fail active mission; lose non-starter ammo | **Solara Police HQ** `(920, 5, 540)` | `hp: 100`, `stamina: 100`, `stars: 0` |

**Sequence:**
1. Freeze player input (`InputManager.setContext('disabled')`).
2. Trigger slow-motion camera pull-back (`timeScale = 0.25` for `2.0 s`).
3. Display `Wasted` or `Busted` overlay via `HudModule` (`Show Cause`, `Penalty`, `[R] Continue`).
4. On confirm (or auto-advance after `4.0 s`), reset physics velocity, teleport player to respawn anchor, clear `PoliceAiSystem` heat, restore stats, trigger safe autosave, and re-enable input.

---

## 10. Related Documents

- [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) — On-foot movement & input state machine
- [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) — Vehicle physics, seats, and damage
- [10_MISSION_SYSTEM.md](./10_MISSION_SYSTEM.md) — Mission definitions and rewards
- [11_POLICE_AI_SYSTEM.md](./11_POLICE_AI_SYSTEM.md) — Wanted escalation and Busted rules
- [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) — Save persistence schema
