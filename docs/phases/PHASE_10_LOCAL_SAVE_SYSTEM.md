# Phase 10 — Local Save System

**Document Type:** Implementation Blueprint  
**Phase:** 10 of 12  
**Primary Module:** `StorageService`  
**Previous Phase:** [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)  
**Next Phase:** [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md)  
**Parent Specifications:** [13_LOCAL_STORAGE_ARCHITECTURE.md](../13_LOCAL_STORAGE_ARCHITECTURE.md) · [18_SECURITY_AND_DATA_INTEGRITY.md](../18_SECURITY_AND_DATA_INTEGRITY.md) · [24_ARCHITECTURE_DECISIONS.md](../24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Phase Overview

Phase 10 implements *Solara Bay*'s 100% local, zero-database, zero-cloud persistence layer through `StorageService`. It strictly enforces the three-tier browser storage split:

- **Cookies (`document.cookie`):** Small settings only (`graphics`, `audio`, `controls` — strictly `< 2 KB` total). Large game saves are **never** stored in cookies due to the 4 KB limit and HTTP header overhead.
- **IndexedDB (`solara-bay-db`):** Structured game save slots (`1` autosave + `3` manual slots) containing player transform, stats, progression, inventory, owned vehicles, mission progress, and world state.
- **`localStorage`:** Simple UI preferences (HUD visibility toggles, minimap zoom, last active save slot ID, dismissible hint flags).

This phase also adds schema versioning with migration hooks (`v1 -> v2`), SHA-256 anti-corruption checksums, runtime payload validation, throttled autosaving on safe events, manual save/load UI, JSON export/import backup files, and safe reset/recovery paths for corrupt or quota-exceeded storage.

---

## 2. Objectives

1. Implement a unified `StorageService` under `src/storage/` encapsulating IndexedDB, Cookies, and `localStorage` adapters behind clean TypeScript interfaces.
2. Enforce strict runtime validation and SHA-256 integrity checks on every save load and JSON import.
3. Implement schema versioning and a forward migration runner (`migrateSave(data)`).
4. Wire all game state producers (`PlayerController`, `MissionManager`, `ProgressionManager`, `InventoryManager`, `SceneManager`) into deterministic `SaveGameSnapshot` serialization and hydration.
5. Build autosave (throttled + safe triggers only) and manual Save/Load modal UI with slot metadata, Export JSON, Import JSON, Delete Slot, and Reset All Data controls.
6. Test all persistence paths, corruption fallbacks, and migrations in Vitest using `fake-indexeddb`, plus reload persistence in Playwright.

---

## 3. Scope

### 3.1 In-Scope
- `StorageService` facade with `cookieAdapter`, `localPrefsAdapter`, and `indexedDbAdapter`.
- IndexedDB database `solara-bay-db` (object store `saves`, keyPath `slotId`).
- 4 save slots: `autosave` + `slot-1`, `slot-2`, `slot-3`.
- Settings cookies (`sb_settings_gfx`, `sb_settings_audio`, `sb_settings_controls`) with `SameSite=Lax; Path=/`.
- `localStorage` UI prefs (`sb_ui_prefs`).
- Schema versioning (`CURRENT_SAVE_VERSION = 1`) and migration registry (`v1 -> v2` pattern documented and tested).
- Anti-corruption checksum (`Web Crypto API` SHA-256 over canonical JSON payload).
- Autosave triggers (mission succeeded, vehicle purchased, player respawn, manual checkpoint) with `>= 30 s` cooldown throttle.
- JSON backup export (blob download) and import (file picker + strict schema validation).
- Save/Load & Settings persistence UI integration, including Reset Data confirmation dialog.

### 3.2 Out-of-Scope
- Any backend database (PostgreSQL, MongoDB, SQLite, Supabase, Firebase).
- Cloud sync, user accounts, authentication, or remote backup APIs.
- Storing binary screenshots/GLB assets inside IndexedDB or Cookies.
- Anti-cheat cryptographic secrecy (client-side checksums detect corruption/accidental edits only; multiplayer authority belongs to future server in [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](../14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)).

---

## 4. Features

- **Three-Tier Storage Split:** Clear separation guarantees settings stay tiny, UI prefs load synchronously on first paint, and full city save snapshots live safely in IndexedDB.
- **Slot Metadata Preview:** Save/Load menu displays slot label, timestamp, district name, cash, player level, and completed mission count without hydrating the full world.
- **Safe Autosave:** Never writes mid-air, mid-ragdoll, or during active Busted lockout; writes atomically via IndexedDB `readwrite` transaction.
- **Backup & Restore:** One-click JSON download (`solara-bay-save-slot-1.json`) and validated file import with clear rejection messages for malformed or tampered files.
- **Corrupt Save Recovery:** If a slot fails checksum or schema validation, the user is notified and offered **Delete Slot** or **Start Fresh** without crashing the app.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-S01** | Zero game save payloads (`player`, `inventory`, `missions`, `world`) may ever be written to cookies. | Unit + Audit |
| **FR-S02** | Each settings cookie must remain `< 512 bytes`, and combined cookie size must remain `< 2 KB`. | Unit |
| **FR-S03** | `StorageService.saveGame(slotId, snapshot)` shall serialize, compute SHA-256 checksum, validate schema, and commit atomically to IndexedDB. | Unit |
| **FR-S04** | `StorageService.loadGame(slotId)` shall verify schema version, run pending migrations, validate checksum, and return typed `{ ok: true, data } | { ok: false, error }`. | Unit |
| **FR-S05** | Autosave must enforce a minimum `30 s` cooldown between writes and skip writes while player is in `Dead` or `Busted` states. | Unit |
| **FR-S06** | Reloading `http://localhost:3000` and choosing **Continue** must restore exact player position/rotation, cash, XP/level, inventory, owned vehicles, and completed missions. | E2E |
| **FR-S07** | Exporting a slot produces valid UTF-8 JSON containing `schemaVersion`, `checksum`, `savedAt`, and `payload`. | Unit + E2E |
| **FR-S08** | Importing a corrupted, oversized (`> 2 MB`), or wrong-schema JSON file must be rejected cleanly with zero mutation of existing saves. | Unit |
| **FR-S09** | If IndexedDB is unavailable or blocked (e.g., private browsing restriction), the game must degrade gracefully to an in-memory fallback adapter and display a non-blocking warning banner. | Unit |
| **FR-S10** | Reset All Data must clear IndexedDB saves, `sb_ui_prefs`, and settings cookies only after explicit user confirmation. | E2E |

---

## 6. Technical Requirements

- **Zero External DB/Cloud:** All persistence uses standard browser APIs (`indexedDB`, `localStorage`, `document.cookie`, `crypto.subtle`).
- **Cookie Flags:** `SameSite=Lax; Path=/; Max-Age=31536000` (note: `Secure` flag is omitted only on `http://localhost` development if browser rejects it, documented in [18_SECURITY_AND_DATA_INTEGRITY.md](../18_SECURITY_AND_DATA_INTEGRITY.md)).
- **Runtime Validation:** Strict zero-dependency validator (`saveValidator.ts`) checks every field type, finite numeric ranges, array lengths, and city bounds (`x, z ∈ [0, 1600]`).
- **Deterministic Canonical Serialization:** Sort keys before SHA-256 hashing so checksums stay reproducible across exports/imports.
- **Testability:** Inject `IDBFactory` or use `fake-indexeddb` in Vitest so all IndexedDB logic runs deterministically in Node.

---

## 7. Architecture and Component Design

```mermaid
sequenceDiagram
    participant UI as "Save/Load UI or Autosave"
    participant GE as "GameEngine"
    participant SS as "StorageService"
    participant VAL as "Validator & Migrator"
    participant IDB as "IndexedDB (solara-bay-db)"
    participant CK as "Cookies / localStorage"

    UI->>GE: Request Save (slot-1)
    GE->>GE: Collect SaveGameSnapshot from all systems
    GE->>SS: saveGame("slot-1", snapshot)
    SS->>VAL: Validate snapshot + compute SHA-256
    VAL-->>SS: Validated SaveEnvelope
    SS->>IDB: Put envelope (readwrite tx)
    IDB-->>SS: Transaction complete
    SS-->>UI: Toast ("Game saved to Slot 1")

    UI->>SS: saveSettings(gfx/audio/controls)
    SS->>CK: Write compact cookies (< 512 B each)
```

---

## 8. Module Dependencies

| Module | Relationship | Usage |
|---|---|---|
| `GameEngine` | Orchestrator | Collects snapshots from all modules and hydrates state on Load |
| `PlayerController` | Export/Import slice | Position, yaw, health, armor, stamina |
| `MissionManager` | Export/Import slice | `MissionSaveSlice` (completed IDs, best times, active state) |
| `ProgressionManager` | Export/Import slice | `ProgressionSaveSlice` (cash, XP, level, owned vehicles, unlocks) |
| `InventoryManager` | Export/Import slice | `InventorySaveSlice` (slots, quick slots) |
| `SceneManager` | Export/Import slice | World time-of-day, weather seed |
| `PoliceAiSystem` | Reset/sync on load | Resets active pursuit to `Clear` on save load (or restores wanted safely) |
| `HudModule` | UI consumer | Save/Load modal, Settings persistence, warning toasts |

---

## 9. Expected Folder Structure

```text
src/
├── storage/
│   ├── StorageService.ts
│   ├── indexedDbAdapter.ts
│   ├── cookieAdapter.ts
│   ├── localPrefsAdapter.ts
│   ├── memoryFallbackAdapter.ts
│   ├── saveValidator.ts
│   ├── saveMigrator.ts
│   ├── checksum.ts
│   └── index.ts
├── stores/
│   └── saveStore.ts
├── components/
│   └── hud/
│       └── SaveLoadModal.tsx
└── types/
    └── storage.ts
tests/
├── unit/
│   └── storage/
│       ├── cookieAdapter.test.ts
│       ├── saveValidator.test.ts
│       ├── saveMigrator.test.ts
│       └── StorageService.test.ts
└── e2e/
    └── save-load.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/types/storage.ts` — `SaveEnvelope`, `SaveGameSnapshot`, `SaveSlotMeta`, `CookieSettings`, `LocalUiPrefs`, `StorageResult<T>`.
- `src/storage/checksum.ts` — Canonical JSON serializer and `crypto.subtle` SHA-256 helper.
- `src/storage/saveValidator.ts` — Strict runtime validators for save envelopes, settings cookies, and UI prefs.
- `src/storage/saveMigrator.ts` — Versioned migration pipeline (`migrateSave(raw)`).
- `src/storage/cookieAdapter.ts` — Read/write/clear compact cookies with size guard.
- `src/storage/localPrefsAdapter.ts` — Read/write/clear `localStorage` UI preferences.
- `src/storage/indexedDbAdapter.ts` — Typed IndexedDB wrapper for `solara-bay-db`.
- `src/storage/memoryFallbackAdapter.ts` — Safe in-memory fallback when browser storage is blocked.
- `src/storage/StorageService.ts` — Public facade integrating adapters, autosave throttle, export/import JSON, and reset.
- `src/stores/saveStore.ts` — Zustand store holding slot metadata list, busy/error flags, and autosave indicator.
- `src/components/hud/SaveLoadModal.tsx` — Save/Load/Export/Import/Delete UI panel.
- `tests/unit/storage/*.test.ts` and `tests/e2e/save-load.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Add `createSaveSnapshot()`, `hydrateFromSave(snapshot)`, and autosave event wiring.
- `src/components/hud/PauseMenu.tsx` — Add **Save / Load** button opening `SaveLoadModal`.
- `src/components/hud/TitleScreen.tsx` — Enable **Continue** button when `autosave` or a manual slot exists.
- `src/components/hud/SettingsModal.tsx` — Persist graphics, audio, and controls changes through `StorageService.saveSettings()`.
- `src/components/hud/HudRoot.tsx` — Mount subtle "Saving…" indicator toast.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type SaveSlotId = 'autosave' | 'slot-1' | 'slot-2' | 'slot-3';

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  label: string;
  savedAt: string; // ISO-8601
  district: 'Harborfront' | 'Downtown' | 'Sunridge Hills' | 'Industrial Flats';
  cash: number;
  level: number;
  missionsCompleted: number;
  schemaVersion: number;
}

export interface SaveGameSnapshot {
  player: {
    position: { x: number; y: number; z: number };
    yaw: number;
    health: number;
    armor: number;
    stamina: number;
  };
  world: {
    timeOfDayHours: number;
    weatherSeed: number;
  };
  missions: import('./mission').MissionSaveSlice;
  progression: import('./progression').ProgressionSaveSlice;
  inventory: import('./progression').InventorySaveSlice;
}

export interface SaveEnvelope {
  appId: 'solara-bay';
  schemaVersion: number;
  savedAt: string;
  checksum: string;
  meta: SaveSlotMeta;
  payload: SaveGameSnapshot;
}

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: 'NOT_FOUND' | 'CORRUPT' | 'QUOTA_EXCEEDED' | 'BLOCKED' | 'INVALID_SCHEMA'; message: string };
```

See [13_LOCAL_STORAGE_ARCHITECTURE.md](../13_LOCAL_STORAGE_ARCHITECTURE.md) and [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) for full cookie and `localStorage` schemas.

---

## 13. Component Responsibilities

- **`StorageService`:** Single entry point for all browser persistence; enforces autosave cooldown and adapter fallback.
- **`indexedDbAdapter`:** Manages database open/upgrade, atomic `put`/`get`/`getAll`/`delete`/`clear`, and error mapping.
- **`cookieAdapter`:** Enforces byte limits (`< 512 B` per cookie) and `SameSite=Lax`.
- **`saveValidator`:** Defends against malformed JSON imports, NaN coordinates, or corrupted objects.
- **`saveMigrator`:** Upgrades older save envelopes step-by-step to `CURRENT_SAVE_VERSION`.
- **`SaveLoadModal`:** Presents slot metadata, confirms overwrites/deletes/resets, and handles JSON file export/import.

---

## 14. Implementation Sequence

1. Define `src/types/storage.ts`.
2. Implement `checksum.ts`, `saveValidator.ts`, and `saveMigrator.ts` with Vitest tests.
3. Implement `cookieAdapter.ts`, `localPrefsAdapter.ts`, `memoryFallbackAdapter.ts`, and `indexedDbAdapter.ts`.
4. Implement `StorageService.ts` with autosave throttling and JSON export/import helpers.
5. Add `createSaveSnapshot()` and `hydrateFromSave()` to `GameEngine.ts`.
6. Wire `SettingsModal` → Cookies, UI prefs → `localStorage`, and Pause/Title → `SaveLoadModal`.
7. Run Vitest (with `fake-indexeddb`), `tsc --noEmit`, ESLint, and Playwright page-reload persistence test.

---

## 15. Third-Party Packages Required

- **Runtime:** None (uses native browser IndexedDB, Cookies, `localStorage`, and Web Crypto API).
- **Dev/Test:** `fake-indexeddb` (Vitest IndexedDB shim), `vitest`, `@playwright/test`.

---

## 16. Testing Strategy

- **Vitest Unit Tests (`tests/unit/storage/`):**
  - Cookie size guard rejects oversized payloads; round-trips valid graphics/audio/control cookies.
  - `saveValidator` rejects missing keys, wrong `appId`, `NaN`/`Infinity`, out-of-bounds coordinates.
  - `saveMigrator` upgrades synthetic `v0`/`v1` payload to current schema cleanly.
  - `StorageService` (with `fake-indexeddb`) verifies full save → reload → checksum mismatch detection → blocked-storage fallback → export/import round-trip.
  - Autosave throttle skips rapid consecutive triggers within `30 s`.
- **Playwright E2E (`tests/e2e/save-load.spec.ts`):**
  - Change settings in Settings modal, reload page, verify settings persist.
  - Save game to `slot-1`, reload page, click **Continue** / load `slot-1`, assert cash, position, and completed mission count match.
- **Type Check & Lint:** `npx tsc --noEmit` and `npm run lint`.

---

## 17. Performance Requirements

| Metric | Budget |
|---|---|
| `StorageService.saveGame()` serialization + SHA-256 + IDB commit | `< 25 ms` (async, non-blocking) |
| `StorageService.loadGame()` read + verify + validate | `< 40 ms` |
| Typical `SaveGameSnapshot` JSON size | `< 15 KB` (hard cap `2 MB` on import) |
| Combined cookies size | `< 2 KB` |
| Frame drops triggered by autosave | `0` dropped frames (`< 2 ms` main-thread sync slice) |

---

## 18. Potential Problems

- **QuotaExceededError:** Browser storage full or restricted. *Mitigation:* Catch error cleanly, keep game running in memory, notify user to export/delete unused slots.
- **Private Browsing / Disabled Cookies:** Some browsers throw `SecurityError` accessing `localStorage` or `indexedDB`. *Mitigation:* Wrap every access in `try/catch` and fall back to `memoryFallbackAdapter`.
- **Save Mid-Transition:** Saving while entering a vehicle or dying leaves inconsistent transforms. *Mitigation:* Autosave gate checks `player.isAlive && !player.isBusted && !player.isTransitioningVehicle`.
- **Checksum False Positive on Manual Key Reorder:** *Mitigation:* Canonical sorted-key JSON stringify before hashing.

---

## 19. Error-Handling Strategy

- All adapter methods return `StorageResult<T>` discriminated unions — no unhandled promise rejections escape into `GameEngine`.
- Corrupt slots never crash the Title Screen; they display a `"Corrupt Save"` badge with **Delete** action.
- Importing an invalid JSON file displays the exact validation failure reason in a toast and leaves existing slots untouched.

---

## 20. Acceptance Criteria

- [ ] No game saves are written to cookies; settings cookies stay `< 2 KB` total.
- [ ] All 4 save slots (`autosave`, `slot-1..3`) persist across full browser reloads in IndexedDB.
- [ ] UI preferences persist in `localStorage`.
- [ ] SHA-256 checksum detects tampered save data and refuses corrupted hydration.
- [ ] Schema migrator passes unit tests for forward migration.
- [ ] Export JSON download and Import JSON restore work end-to-end.
- [ ] Autosave obeys `30 s` cooldown and skips unsafe states.
- [ ] Blocked storage falls back cleanly to in-memory adapter with warning toast.
- [ ] Zero database or cloud dependencies exist anywhere in the codebase.
- [ ] `tsc --noEmit`, ESLint, Vitest (`fake-indexeddb`), and Playwright reload tests pass.

---

## 21. Completion Checklist

- [ ] All files in Sections 9–10 created.
- [ ] `GameEngine`, `PauseMenu`, `TitleScreen`, `SettingsModal`, `HudRoot` updated.
- [ ] Verified in DevTools Application tab: Cookies (small settings only), `localStorage` (UI prefs), IndexedDB (`solara-bay-db`).
- [ ] Zero network requests made during save/load operations.

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `EventBus`.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** Player transform & vitals snapshot.
- **[PHASE_05_GAME_UI_HUD.md](./PHASE_05_GAME_UI_HUD.md):** `TitleScreen`, `PauseMenu`, `SettingsModal`.
- **[PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md):** `MissionSaveSlice`.
- **[PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md):** Reset/clear pursuit hook on load.
- **[PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md):** `ProgressionSaveSlice` and `InventorySaveSlice`.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Before starting [PHASE_11_MULTIPLAYER_PREPARATION.md](./PHASE_11_MULTIPLAYER_PREPARATION.md), the following must be verified complete:
1. Passing `StorageService` unit tests (including `fake-indexeddb`, checksum corruption, migrations, cookie size guard).
2. Verified full-page reload persistence across all 4 save slots, settings cookies, and UI prefs.
3. Working JSON backup export/import and confirmed zero cloud/DB usage.
