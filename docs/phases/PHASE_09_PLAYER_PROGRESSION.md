# Phase 09 — Player Progression & Inventory

**Document Type:** Implementation Blueprint  
**Phase:** 09 of 12  
**Primary Modules:** `ProgressionManager`, `InventoryManager`  
**Previous Phase:** [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)  
**Next Phase:** [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)  
**Parent Specifications:** [06_GAMEPLAY_SYSTEMS.md](../06_GAMEPLAY_SYSTEMS.md) · [12_UI_AND_HUD_DESIGN.md](../12_UI_AND_HUD_DESIGN.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Phase Overview

Phase 09 closes *Solara Bay*'s core economic and RPG progression loop by implementing `ProgressionManager` and `InventoryManager`. Players earn cash and XP from missions ([PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md)), lose modest fines when Busted ([PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)), level up through rank tiers to unlock districts/vehicles/gear, manage consumable and key items in a slot-based inventory, and claim/store owned vehicles inside Solara Bay garages.

All state is maintained locally in pure TypeScript managers with serializable `exportState()` / `importState()` contracts so [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md) can persist progression, inventory, and garage ownership straight into IndexedDB with zero cloud or database dependencies.

---

## 2. Objectives

1. Implement headless `ProgressionManager` tracking cash, XP, player level/rank, unlocked perks/vehicles, and economy transaction history (bounded ring buffer).
2. Implement headless `InventoryManager` supporting capped item slots, stackable consumables (e.g., Repair Kit, Armor Vest, Medkit), quest/mission key items, and item use effects.
3. Build a vehicle ownership & garage registry linking player-owned vehicles to Solara Bay safe-house garages.
4. Connect `mission:rewardGranted` (Phase 07) and `police:busted` (Phase 08) events directly to cash/XP/fine mutations.
5. Build clean React UI screens: Inventory Drawer/Modal, Garage Spawn Terminal, Level-Up Toast, and HUD cash/level indicators.
6. Guarantee 100% deterministic math and invariant enforcement (no negative cash, no duplicate unique unlocks, capped slot counts) in Vitest.

---

## 3. Scope

### 3.1 In-Scope
- Cash wallet (`>= 0`), XP accumulator, deterministic level curve (`Levels 1–20`), rank titles (e.g., *Drifter*, *Runner*, *Fixer*, *Legend*).
- Event-driven sources (mission payouts, pickup cash bundles) and sinks (police fines, vehicle purchases, consumable purchases, repair fees).
- `InventoryManager` with `16` general slots + `4` quick-use slots, stack limits, equip/use/drop actions.
- Static item catalog (`src/systems/inventory/itemCatalog.ts`) and vehicle catalog (`src/systems/progression/vehicleCatalog.ts`).
- Garage ownership & safe-house respawn terminal (retrieve owned vehicles, repair damaged owned vehicles for a small cash fee).
- HUD widgets: Cash readout, XP progress bar, Level-Up banner, Inventory screen (`[I]` / `[Tab]`), simple Garage terminal overlay (`[E]` at garage).
- Serializable `ProgressionSaveSlice` and `InventorySaveSlice` for Phase 10.

### 3.2 Out-of-Scope
- Disk persistence to IndexedDB / Cookies (completed in [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)).
- Real-money microtransactions, loot boxes, or online store APIs.
- Complex weapon wheel physics/ballistics trees beyond clean equipment item definitions.
- Cloud leaderboards or multiplayer economy trading.

---

## 4. Features

- **Level Curve & Unlocks:** XP follows a predictable quadratic formula `xpForLevel(n) = 250 * (n - 1)^2` (Level 2 at 250 XP, Level 3 at 1,000 XP, etc.), unlocking new garage vehicles and cosmetic trims.
- **Consumable Quick-Use:** Pressing `1–4` uses quick-slot items:
  - *Medkit:* Restores `+50` HP.
  - *Armor Vest:* Restores `+50` Armor.
  - *Repair Kit:* Repairs current/nearest vehicle health to `100%`.
  - *Energy Drink:* Restores stamina to `100%` + brief sprint boost.
- **Garage Ownership Terminal:** Approaching any district garage marker opens the Garage Overlay showing owned vehicles, locked vehicles with price/level requirement, **Buy**, **Spawn**, and **Repair** buttons.
- **Economy Ledger (Dev/Summary):** Tracks last `25` income/expense entries for mission summary clarity and debugging.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-PR01** | Cash balance shall never drop below `0`; police fines exceeding balance clamp balance to `0`. | Unit |
| **FR-PR02** | Adding XP from `mission:rewardGranted` must compute multi-level jumps correctly in a single call and emit `progression:levelUp` for each level gained. | Unit |
| **FR-PR03** | Duplicate unlock IDs (vehicles, perks) must be deduplicated idempotently. | Unit |
| **FR-PR04** | `InventoryManager` shall reject adding items when all `16` slots are occupied and existing stacks are at `maxStack`, returning `{ ok: false, reason: 'INVENTORY_FULL' }`. | Unit |
| **FR-PR05** | Using a consumable item must decrement stack count by `1`, remove the slot entry at `0`, and emit `inventory:itemUsed` with the effect payload. | Unit |
| **FR-PR06** | Quest/mission key items (`category === 'key'`) must not be droppable by the player. | Unit |
| **FR-PR07** | Buying a vehicle requires both `cash >= price` AND `level >= requiredLevel`; both checks execute atomically before deducting cash. | Unit + E2E |
| **FR-PR08** | Spawning an owned vehicle at a garage must place it at the garage driveway transform without overlapping existing vehicles. | E2E |
| **FR-PR09** | Opening Inventory or Garage overlay pauses player input capture safely and restores capture on close (`Esc` or toggle key). | E2E |
| **FR-PR10** | Both managers must expose versioned `exportState()` and `importState()` methods for Phase 10 IndexedDB persistence. | Unit |

---

## 6. Technical Requirements

- **Pure Headless Managers:** `ProgressionManager` and `InventoryManager` live under `src/systems/` with zero React or Three.js dependencies.
- **Static Catalogs:** Item and vehicle definitions are typed `readonly` records ensuring compile-time validation of IDs, prices, and effects.
- **Atomic Purchases:** Currency deduction and ownership grant execute synchronously inside one manager method to prevent double-spend bugs.
- **Zustand Snapshots:** `useProgressionStore` updates only on discrete wallet/XP/inventory/garage mutations (zero per-frame ticks).
- **UI Accessibility:** All Inventory and Garage buttons support keyboard navigation (`Tab`, `Enter`, `Escape`) with visible focus rings.

---

## 7. Architecture and Component Design

```mermaid
flowchart TD
    EB["Typed EventBus"] --> PM["ProgressionManager (Cash, XP, Level, Unlocks, Garage)"]
    EB --> IM["InventoryManager (16 Slots, 4 Quick Slots)"]
    M["MissionManager (Phase 07)"] -->|mission:rewardGranted| EB
    P["PoliceAiSystem (Phase 08)"] -->|police:busted fine| EB
    PM --> CatalogV["vehicleCatalog.ts"]
    IM --> CatalogI["itemCatalog.ts"]
    PM --> Store["useProgressionStore (Zustand)"]
    IM --> Store
    Store --> HUD["HudModule (Cash/XP Bar, Inventory, Garage UI)"]
    IM -->|inventory:itemUsed| PC["PlayerController / VehicleController"]
    PM -->|garage:spawnVehicle| VC["VehicleController"]
    PM --> SaveSlice["ProgressionSaveSlice (Phase 10)"]
    IM --> SaveSliceI["InventorySaveSlice (Phase 10)"]
```

---

## 8. Module Dependencies

| Module | Relationship | Usage |
|---|---|---|
| `EventBus` | Bidirectional | Consumes `mission:rewardGranted`, `police:busted`, `pickup:collected`; emits `progression:levelUp`, `progression:cashChanged`, `inventory:changed`, `inventory:itemUsed` |
| `MissionManager` | Upstream producer | Emits cash, XP, and item unlock rewards |
| `PoliceAiSystem` | Upstream producer | Emits fine amounts on arrest |
| `PlayerController` | Downstream consumer | Applies Medkit/Armor/Stamina consumable effects |
| `VehicleController` | Downstream consumer | Applies Repair Kit effect and spawns owned garage vehicles |
| `InputManager` | Coordination | Quick-slot keys `1–4`, Inventory toggle (`I`/`Tab`), modal input lock |
| `HudModule` | Downstream consumer | Displays wallet, level/XP, Inventory drawer, Garage terminal |
| `StorageService` | Downstream consumer (Phase 10) | Persists `ProgressionSaveSlice` and `InventorySaveSlice` |

---

## 9. Expected Folder Structure

```text
src/
├── systems/
│   ├── progression/
│   │   ├── ProgressionManager.ts
│   │   ├── levelCurve.ts
│   │   ├── vehicleCatalog.ts
│   │   └── index.ts
│   └── inventory/
│       ├── InventoryManager.ts
│       ├── itemCatalog.ts
│       └── index.ts
├── stores/
│   └── progressionStore.ts
├── components/
│   └── hud/
│       ├── CashAndLevelWidget.tsx
│       ├── QuickSlotsBar.tsx
│       ├── InventoryModal.tsx
│       ├── GarageModal.tsx
│       └── LevelUpToast.tsx
└── types/
    └── progression.ts
tests/
├── unit/
│   ├── progression/
│   │   ├── levelCurve.test.ts
│   │   └── ProgressionManager.test.ts
│   └── inventory/
│       └── InventoryManager.test.ts
└── e2e/
    └── progression.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/types/progression.ts` — Shared wallet, rank, item, slot, garage, and save slice contracts.
- `src/systems/progression/levelCurve.ts` — Pure XP/level/rank math helpers.
- `src/systems/progression/vehicleCatalog.ts` — Purchasable/unlockable Solara Bay vehicles with prices and required levels.
- `src/systems/progression/ProgressionManager.ts` — Wallet, XP, unlocks, garage ownership, ledger.
- `src/systems/inventory/itemCatalog.ts` — Consumables, key items, stack caps, and effect payloads.
- `src/systems/inventory/InventoryManager.ts` — Slot storage, quick slots, add/remove/use/drop operations.
- `src/stores/progressionStore.ts` — Zustand UI store updated on discrete state changes.
- `src/components/hud/CashAndLevelWidget.tsx`, `QuickSlotsBar.tsx`, `InventoryModal.tsx`, `GarageModal.tsx`, `LevelUpToast.tsx`.
- `tests/unit/progression/*.test.ts`, `tests/unit/inventory/*.test.ts`, `tests/e2e/progression.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Instantiate `ProgressionManager` and `InventoryManager` and bind event listeners.
- `src/types/events.ts` — Register progression, inventory, and garage event contracts.
- `src/engine/InputManager.ts` — Bind quick-slot keys (`1–4`) and Inventory toggle (`I`/`Tab`).
- `src/components/hud/HudRoot.tsx` — Mount `CashAndLevelWidget`, `QuickSlotsBar`, `InventoryModal`, `GarageModal`, `LevelUpToast`.
- `src/systems/player/PlayerController.ts` — Handle `inventory:itemUsed` for HP/armor/stamina restoration.
- `src/systems/vehicles/VehicleController.ts` — Handle `inventory:itemUsed` (repair kit) and `garage:spawnVehicle`.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type ItemCategory = 'consumable' | 'key' | 'upgrade' | 'cosmetic';

export interface ItemDefinition {
  id: string;
  name: string;
  description: string;
  category: ItemCategory;
  maxStack: number;
  price: number;
  effect?: {
    kind: 'heal' | 'armor' | 'stamina' | 'repairVehicle';
    amount: number;
  };
}

export interface InventorySlot {
  slotIndex: number;
  itemId: string;
  quantity: number;
}

export interface VehicleCatalogEntry {
  id: string;
  name: string;
  vehicleClass: 'compact' | 'sedan' | 'sport' | 'suv' | 'motorcycle';
  price: number;
  requiredLevel: number;
}

export interface ProgressionSaveSlice {
  version: number;
  cash: number;
  xp: number;
  level: number;
  ownedVehicleIds: string[];
  unlockedPerkIds: string[];
}

export interface InventorySaveSlice {
  version: number;
  slots: InventorySlot[];
  quickSlots: Array<string | null>;
}
```

Aligned with [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`ProgressionManager`:** Single source of truth for cash, XP, level, unlocks, owned vehicles, and transaction ledger.
- **`InventoryManager`:** Single source of truth for slot array, stack merges/splits, quick-slot assignments, and item usage guards.
- **`levelCurve`:** Pure math ensuring bidirectional consistency between `xp` and `level`.
- **`InventoryModal` / `GarageModal`:** Pure presentation layers dispatching actions to manager methods via store actions.
- **`QuickSlotsBar`:** Always-visible compact HUD strip showing keys `1–4` and remaining stack counts.

---

## 14. Implementation Sequence

1. Create `src/types/progression.ts` and add event definitions in `src/types/events.ts`.
2. Implement `levelCurve.ts`, `vehicleCatalog.ts`, and `itemCatalog.ts`.
3. Implement `ProgressionManager.ts` and `InventoryManager.ts` with pure Vitest unit tests.
4. Wire both managers into `GameEngine.ts`, connecting Phase 07 reward events and Phase 08 fine events.
5. Wire consumable effect handlers into `PlayerController.ts` and `VehicleController.ts`.
6. Create `src/stores/progressionStore.ts`.
7. Build `CashAndLevelWidget.tsx`, `QuickSlotsBar.tsx`, `InventoryModal.tsx`, `GarageModal.tsx`, and `LevelUpToast.tsx`.
8. Add input bindings (`1–4`, `I`/`Tab`, `Escape`) in `InputManager.ts`.
9. Run Vitest, `tsc --noEmit`, ESLint, and Playwright E2E tests.

---

## 15. Third-Party Packages Required

No new runtime dependencies beyond the baseline stack in [03_TECHNOLOGY_STACK.md](../03_TECHNOLOGY_STACK.md):
- `zustand` — `useProgressionStore`.
- `tailwindcss` — Inventory, Garage, and HUD widgets.
- `vitest` & `@playwright/test` (dev).

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `levelCurve.test.ts` — Boundary XP values across levels 1–20.
  - `ProgressionManager.test.ts` — Cash clamping on fines, multi-level jump events, atomic vehicle purchase (insufficient cash, insufficient level, duplicate ownership), `exportState()`/`importState()` round-trip.
  - `InventoryManager.test.ts` — Stack merging across slots, `INVENTORY_FULL` rejection, key item non-drop guard, quick-slot use consumption.
- **Playwright E2E (`tests/e2e/progression.spec.ts`):**
  - Open Inventory with `I`, verify keyboard `Escape` closes it and resumes gameplay focus; trigger mission payout and verify cash/XP HUD updates; open Garage overlay and purchase/spawn an affordable vehicle.
- **Type Check & Lint:** `npx tsc --noEmit` and `npm run lint`.

---

## 17. Performance Requirements

| Metric | Budget |
|---|---|
| `ProgressionManager` / `InventoryManager` per-frame tick cost | `0.0 ms` (event-driven only) |
| Store updates during idle driving | `0` updates/s |
| Inventory/Garage modal open latency | `< 16 ms` |
| Serialized JSON size of both save slices | `< 4 KB` |

---

## 18. Potential Problems

- **Double-Click Purchase Bug:** Rapidly clicking **Buy** could charge twice. *Mitigation:* Atomic check inside `ProgressionManager.purchaseVehicle()` rejects already-owned IDs immediately and UI disables the button while pending.
- **Soft-Lock After Fine:** Losing all money prevents repairing a car. *Mitigation:* Default starter sedan is always free to spawn/repair at the Harborfront safe house if balance is `0`.
- **Input Leak While Modal Open:** Pressing `W`/`Space` while browsing Inventory moves the player. *Mitigation:* `InputManager.setUiBlocked(true)` whenever Inventory or Garage modal is mounted.

---

## 19. Error-Handling Strategy

- **Unknown Item/Vehicle ID:** Return structured `{ ok: false, reason: 'UNKNOWN_ID' }` and log warning; never throw into React render tree.
- **Invalid `importState()` Payload:** Validate fields and clamp values (`cash >= 0`, `level >= 1`, valid catalog IDs); drop unrecognized IDs gracefully.
- **Blocked Garage Spawn:** If driveway is occupied, show warning toast (`"Garage exit blocked. Clear area first."`) without charging repair/spawn fees.

---

## 20. Acceptance Criteria

- [ ] Completing a Phase 07 mission adds exact cash/XP rewards to `ProgressionManager` and updates HUD.
- [ ] Being Busted in Phase 08 deducts fine without producing negative cash.
- [ ] Multi-level XP gains trigger `progression:levelUp` toast accurately.
- [ ] Inventory enforces `16` general slots, stack caps, and non-droppable key items.
- [ ] Quick-slot keys `1–4` consume items and apply HP/armor/stamina/repair effects.
- [ ] Garage terminal purchases and spawns owned vehicles only when cash and level requirements are met.
- [ ] `exportState()` and `importState()` round-trip identically in Vitest.
- [ ] `tsc --noEmit`, ESLint, Vitest tests, and Playwright E2E pass.

---

## 21. Completion Checklist

- [ ] All files in Sections 9–10 created.
- [ ] Integration hooks wired in `GameEngine`, `InputManager`, `PlayerController`, `VehicleController`, `HudRoot`.
- [ ] `ProgressionSaveSlice` and `InventorySaveSlice` locked for [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md).
- [ ] Full manual check of reward → buy vehicle → use repair kit → busted fine loop.

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `EventBus`, `InputManager`.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** Player HP/armor/stamina APIs.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** `VehicleController` repair & spawn APIs.
- **[PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md):** `HudModule`, modal styling, keyboard focus patterns.
- **[PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md):** `mission:rewardGranted` event.
- **[PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md):** `police:busted` fine event.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Before starting [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md), the following must be verified complete:
1. Working `ProgressionManager` and `InventoryManager` with passing Vitest suites.
2. Live mission reward, police fine, quick-slot consumable, and garage purchase/spawn flows working in-browser.
3. Frozen `ProgressionSaveSlice` and `InventorySaveSlice` schemas ready for IndexedDB storage.
