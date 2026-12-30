# 13 — Local Storage Architecture

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) · [12_UI_AND_HUD_DESIGN.md](./12_UI_AND_HUD_DESIGN.md) · [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) · [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) · [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md)

---

## 1. Zero-Database, Zero-Cloud Persistence Principle

*Solara Bay* runs **100% locally in the browser** on `localhost`. There is **no SQL/NoSQL database, no cloud save backend, and no external API dependency**. All persistence is handled client-side behind a single `StorageService` abstraction routing each data category to the right browser storage primitive:

| Storage Mechanism | Purpose | Typical Size | Lifetime | Why Chosen |
| :--- | :--- | :--- | :--- | :--- |
| **Cookies** | Small user settings only: graphics preset, audio volumes, control sensitivity/invert flags | `< 1 KB` total | 1 year (`Max-Age=31536000`) | Readable cleanly on SSR/initial Next.js page request to prevent flash of wrong graphics/audio preferences |
| **localStorage** | Simple synchronous UI preferences: active HUD flags, minimap rotation, dismissed tutorials, last selected slot index | `< 10 KB` total | Persistent until cleared | Zero-latency synchronous reads during UI mount without bloating HTTP headers |
| **IndexedDB** | Full game saves: manual slots (1–3), autosave slot, player transform/vitals, stats, inventory, owned vehicles, mission progress, world state, backup snapshots | `50 KB – 2 MB` per save | Persistent until cleared | Async, structured, indexed, supports tens/hundreds of MB, non-blocking to the main thread |

### 1.1 Why Cookies Must NEVER Hold Large Game Saves

| Reason | Technical Impact |
| :--- | :--- |
| **~4 KB Hard Size Limit** | Browsers reject or silently truncate individual cookies beyond `4096` bytes (name + value + attributes). A single *Solara Bay* save with mission flags, inventory, owned vehicles, and world state easily exceeds `15–50 KB` JSON. |
| **Sent on Every HTTP Request** | Every request to `localhost` (pages, scripts, GLB assets, textures, favicons) attaches the `Cookie` header. Storing save payloads in cookies adds wasted bandwidth and header-parsing overhead on every asset fetch. |
| **Synchronous Main-Thread Blocking** | Reading/writing `document.cookie` is synchronous string parsing on the main thread, risking frame-time spikes during autosave. |
| **Poor Structured Data Support** | Cookies store flat escaped strings only; there are no indexes, transactions, or atomic multi-key updates, increasing partial-write corruption risk. |
| **Security & Privacy Surface** | Large serialized game states in headers may leak into local server logs or proxy buffers. |

---

## 2. `StorageService` Abstraction

No gameplay module (`GameEngine`, `MissionManager`, `PlayerController`, React components) may call `indexedDB`, `localStorage`, or `document.cookie` directly. Everything passes through `StorageService` (`src/storage/StorageService.ts`).

```ts
export type SaveSlotId = 'autosave' | 'slot_1' | 'slot_2' | 'slot_3';

export interface IStorageService {
  init(): Promise<void>;

  // Cookies (small settings only)
  readSettings(): GameSettingsCookie;
  writeSettings(settings: Partial<GameSettingsCookie>): GameSettingsCookie;

  // localStorage (simple UI prefs)
  readUiPrefs(): UiPreferences;
  writeUiPrefs(prefs: Partial<UiPreferences>): UiPreferences;

  // IndexedDB (save slots & backups)
  listSaveSlots(): Promise<SaveSlotSummary[]>;
  saveGame(slotId: SaveSlotId, payload: SaveGamePayload): Promise<SaveSlotSummary>;
  loadGame(slotId: SaveSlotId): Promise<SaveGameEnvelope>;
  deleteSave(slotId: SaveSlotId): Promise<void>;
  createBackup(slotId: SaveSlotId): Promise<string>;
  restoreLatestBackup(slotId: SaveSlotId): Promise<SaveGameEnvelope>;

  // Import / Export / Reset
  exportSaveToJson(slotId: SaveSlotId): Promise<string>;
  importSaveFromJson(rawJson: string, targetSlotId: SaveSlotId): Promise<SaveSlotSummary>;
  resetAllLocalData(options: { keepSettings?: boolean }): Promise<void>;
}
```

---

## 3. Exact Schemas & TypeScript Interfaces

### 3.1 Cookies Schema (Settings Only)

Cookie name: `sb_settings_v1`  
Attributes: `Path=/; Max-Age=31536000; SameSite=Lax` (see [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) for `Secure` handling on `localhost`).

```ts
export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface GameSettingsCookie {
  v: 1;
  g: GraphicsPreset;       // Graphics preset
  sh: 0 | 1;               // Shadows enabled
  fov: number;             // Camera FOV (55..90)
  dd: number;              // Draw distance multiplier (0.6..1.5)
  mv: number;              // Master volume (0..1)
  sv: number;              // SFX volume (0..1)
  av: number;              // Ambient/Music volume (0..1)
  ms: number;              // Mouse sensitivity (0.2..3.0)
  iy: 0 | 1;               // Invert Y axis
}
```

Example serialized cookie payload (well under 150 bytes):  
`sb_settings_v1={"v":1,"g":"high","sh":1,"fov":65,"dd":1,"mv":0.8,"sv":0.9,"av":0.5,"ms":1,"iy":0}`

### 3.2 `localStorage` Schema (Simple UI Preferences)

Key: `solara_bay_ui_prefs_v1`

```ts
export interface UiPreferences {
  schemaVersion: 1;
  units: 'kmh' | 'mph';
  minimapRotateWithCamera: boolean;
  showMinimap: boolean;
  showObjectiveHud: boolean;
  showDebugOverlay: boolean;
  lastSelectedSlotId: SaveSlotId;
  dismissedTips: string[];
}
```

### 3.3 IndexedDB Schema (Game Saves & Backups)

Database name: `solara_bay_db`  
Database version: `1` (incremented only when object stores or indexes change)

| Object Store | Key Path | Indexes | Purpose |
| :--- | :--- | :--- | :--- |
| `saves` | `slotId` | `byUpdatedAt` (`meta.updatedAt`) | Primary save slots (`autosave`, `slot_1`, `slot_2`, `slot_3`) |
| `backups` | `backupId` | `bySlotId` (`slotId`), `byCreatedAt` (`createdAt`) | Rolling ring buffer (max 3 backups per slot) taken before overwrites or migrations |
| `meta` | `key` | None | Internal DB metadata (`lastMigrationAt`, `installId`) |

```ts
export const CURRENT_SAVE_SCHEMA_VERSION = 2;

export interface SaveSlotMeta {
  slotId: SaveSlotId;
  label: string;
  district: 'harborfront' | 'downtown' | 'sunridge_hills' | 'industrial_flats';
  playtimeSeconds: number;
  cash: number;
  level: number;
  missionProgressPct: number;
  createdAt: string;        // ISO-8601
  updatedAt: string;        // ISO-8601
  isAutosave: boolean;
}

export interface SaveGamePayload {
  player: {
    position: [number, number, number];
    rotationY: number;
    health: number;
    armor: number;
    stamina: number;
    activeVehicleId: string | null;
    respawnPointId: string;
  };
  stats: {
    cash: number;
    xp: number;
    level: number;
    wantedHeat: number;
    wantedStars: 0 | 1 | 2 | 3 | 4 | 5;
    totalDistanceDrivenM: number;
    missionsCompletedCount: number;
  };
  inventory: {
    maxSlots: number;
    items: Array<{ itemId: string; quantity: number; equippedSlot?: string }>;
  };
  vehicles: {
    owned: Array<{
      instanceId: string;
      archetypeId: string;
      garageId: string;
      primaryColorHex: string;
      health: number;
      fuel: number;
      upgrades: string[];
    }>;
  };
  missions: {
    completedIds: string[];
    failedCounts: Record<string, number>;
    activeMissionId: string | null;
    activeObjectiveIndex: number;
    checkpointId: string | null;
  };
  world: {
    timeOfDayHours: number;   // 0..24
    weather: 'clear' | 'haze' | 'overcast' | 'sunset';
    discoveredLandmarks: string[];
    unlockedGarages: string[];
    activeWaypoint: [number, number] | null;
  };
}

export interface SaveGameEnvelope {
  schemaVersion: number;
  gameVersion: string;
  checksum: string;         // SHA-256 hex digest of canonical JSON of `data`
  meta: SaveSlotMeta;
  data: SaveGamePayload;
}
```

---

## 4. Schema Versioning & Migration Strategy (`v1 → v2` Pattern)

Every save envelope stores an integer `schemaVersion`. On load (or JSON import), `MigrationRunner` applies sequential pure functions until `envelope.schemaVersion === CURRENT_SAVE_SCHEMA_VERSION`.

```ts
type MigrationFn = (raw: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, MigrationFn> = {
  // v1 -> v2 example: add armor, fuel, and world.activeWaypoint
  1: (saveV1) => {
    const data = saveV1.data as Record<string, unknown>;
    const player = data.player as Record<string, unknown>;
    const vehicles = data.vehicles as { owned: Array<Record<string, unknown>> };
    const world = data.world as Record<string, unknown>;

    return {
      ...saveV1,
      schemaVersion: 2,
      data: {
        ...data,
        player: {
          ...player,
          armor: typeof player.armor === 'number' ? player.armor : 0,
        },
        vehicles: {
          owned: (vehicles?.owned ?? []).map((v) => ({
            ...v,
            fuel: typeof v.fuel === 'number' ? v.fuel : 100,
          })),
        },
        world: {
          ...world,
          activeWaypoint: world?.activeWaypoint ?? null,
        },
      },
    };
  },
};
```

### Migration Safety Rules

1. **Backup Before Mutating:** Always copy the pre-migration record into `backups` before writing the migrated version to `saves`.
2. **Idempotent & Pure:** Migration functions must never touch the DOM, network, or global stores.
3. **Reject Future Versions:** If `save.schemaVersion > CURRENT_SAVE_SCHEMA_VERSION`, refuse to overwrite and surface a clear `"Save created by a newer version"` error.
4. **Recompute Checksum:** After successful migration and validation, recompute the SHA-256 checksum and persist.

---

## 5. Autosave vs. Manual Save Slots

| Rule | Autosave (`autosave`) | Manual Slots (`slot_1` .. `slot_3`) |
| :--- | :--- | :--- |
| **Max Count** | 1 rotating slot (+ backup buffer) | 3 independent slots |
| **Triggers** | Mission completed, checkpoint reached, item/vehicle purchased, player respawn, safe house entry, `F5` quick save, and periodic timer | User click in Save/Load screen |
| **Throttling** | Minimum `30 s` cooldown between timer-based autosaves; periodic interval `120 s` | Immediate (debounced `500 ms` against double-click) |
| **Blocked States** | Suppressed during `loading`, `wasted`, `busted`, mid-air/falling, or active high-speed crash frames to avoid saving soft-locked positions | Allowed whenever simulation is paused via Pause menu |
| **Visual Feedback** | Subtle corner spinner icon (`"Saving..."` -> `"Saved"`) | Confirmation toast + updated slot card |

---

## 6. Local Save / Load Sequence Diagram

```mermaid
sequenceDiagram
    participant UI as "UI / Trigger (Pause or Autosave)"
    participant Engine as "GameEngine"
    participant Store as "StorageService"
    participant Validator as "Validator & Checksum"
    participant IDB as "IndexedDB (solara_bay_db)"
    participant Migrator as "MigrationRunner"

    Note over UI,IDB: Local Save Flow
    UI->>Engine: requestSave(slotId)
    Engine->>Engine: serializeSnapshot()
    Engine->>Store: saveGame(slotId, payload)
    Store->>Validator: validateSavePayload(payload)
    Validator-->>Store: Validated payload
    Store->>Validator: computeSha256(canonicalJson)
    Validator-->>Store: checksum hex
    Store->>IDB: transaction("backups", "rw") copy previous save
    Store->>IDB: transaction("saves", "rw") put(envelope)
    IDB-->>Store: commit OK
    Store-->>UI: SaveSlotSummary ("Saved")

    Note over UI,IDB: Local Load Flow
    UI->>Store: loadGame(slotId)
    Store->>IDB: get("saves", slotId)
    IDB-->>Store: raw envelope
    Store->>Validator: verifyChecksum(raw)
    alt Checksum or schema mismatch
        Store->>IDB: restoreLatestBackup(slotId)
        IDB-->>Store: backup envelope
    end
    Store->>Migrator: migrateToLatest(envelope)
    Migrator-->>Store: v2 envelope
    Store->>Validator: validateSaveEnvelope(v2)
    Validator-->>Store: Valid envelope
    Store-->>Engine: applySaveSnapshot(data)
    Engine-->>UI: Transition to Loading -> Active HUD
```

---

## 7. Backup, Export/Import JSON & Reset

- **Export JSON:** Serializes the selected `SaveGameEnvelope` (with `exportFormat: 'solara_bay_save'`, `exportedAt`, and `checksum`) and triggers a browser download (`solara-bay-slot_1-2026-12-29.json`).
- **Import JSON:**
  1. Accepts `.json` files via `<input type="file">` with a hard **2 MB** file size cap.
  2. Parses inside `try/catch` and runs prototype-pollution stripping (see [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md)).
  3. Runs `MigrationRunner` + strict runtime validator.
  4. Verifies checksum (if tampered, prompts user confirmation with a warning badge rather than crashing).
  5. Backs up target slot and writes atomically.
- **Reset Functionality:**
  - `resetSlot(slotId)`: Deletes one save slot and its backups.
  - `resetAllLocalData({ keepSettings })`: Clears `saves`, `backups`, `meta`, and `localStorage` UI prefs; optionally clears `sb_settings_v1` cookie. Requires a two-step UI confirmation.

---

## 8. Runtime Validation & Error Handling

Rather than trusting deserialized JSON shapes, `src/storage/validators.ts` validates every field before saving or applying state (implemented with strict type-guarded validators or Zod).

| Error Scenario | Detection | Recovery Strategy |
| :--- | :--- | :--- |
| **`QuotaExceededError`** | `DOMException` on IDB `put` or `localStorage.setItem` | Prune oldest entries in `backups`, retry once; if still full, display actionable toast advising user to export & delete an unused slot. |
| **Blocked / Private Storage** | `indexedDB.open()` throws `SecurityError` or times out | Fall back to in-memory `MemorySaveAdapter` for the current session; show persistent non-blocking warning banner ("Saves won't persist after closing tab"). |
| **Corrupt Save / Failed Validation** | Invalid JSON, missing required field, NaN/Infinity coordinate, checksum mismatch | Automatically offer/attempt restore from latest valid entry in `backups`; never boot into a NaN physics state. |
| **Cookies Disabled** | Readback mismatch on `document.cookie` | Mirror settings into `localStorage` (fallback) or in-memory defaults. |
| **Cross-Tab Concurrent Write** | `BroadcastChannel('solara_bay_storage')` notification | Notify other tab that a newer save was written before overwriting. |

---

## 9. Cross-References

- Security checksums, JSON sanitization & cookie flags: [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md)
- ADR for IndexedDB & Cookies-only settings: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
- Canonical interfaces: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
- Phase 10 implementation blueprint: [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md)
