import type { DistrictId, Quat, Vec3 } from './engine';
import type { InventoryItemSlot, PlayerProgressionState } from './entities';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface CookieSettingsV1 {
  version: 1;
  graphics: {
    preset: GraphicsPreset;
    shadowQuality: 'off' | 'low' | 'medium' | 'high';
    drawDistanceScale: number; // 0.6 .. 1.5
    antialiasing: boolean;
  };
  audio: {
    master: number; // 0 .. 1
    sfx: number;
    engine: number;
    ambience: number;
    ui: number;
    muted: boolean;
  };
  controls: {
    mouseSensitivity: number; // 0.1 .. 3.0
    invertY: boolean;
    toggleSprint: boolean;
    toggleCrouch: boolean;
    reducedMotion: boolean;
  };
}

export interface LocalUiPrefsV1 {
  version: 1;
  hudScale: number; // 0.8 .. 1.25
  showHints: boolean;
  showFpsCounter: boolean;
  lastSaveSlotId: string | null;
  dismissedTutorialIds: string[];
}

export interface SaveSlotMetadata {
  slotId: string; // "autosave", "slot_1", "slot_2", "slot_3"
  label: string;
  isAutosave: boolean;
  schemaVersion: number;
  savedAtIso: string;
  playtimeSeconds: number;
  district: DistrictId;
  cash: number;
  level: number;
  activeMissionId: string | null;
}

export interface SaveGameDataV1 {
  schemaVersion: 1;
  checksumSha256: string; // Integrity check for corruption/bad imports
  metadata: SaveSlotMetadata;
  player: {
    position: Vec3;
    rotation: Quat;
    health: number;
    armor: number;
    stamina: number;
    currentVehicleId: string | null;
  };
  progression: PlayerProgressionState;
  inventory: {
    maxSlots: number;
    slots: InventoryItemSlot[];
    ownedVehicles: Array<{
      vehicleId: string;
      modelId: string;
      garageId: string;
      colorHex: string;
    }>;
  };
  missions: {
    activeMissionId: string | null;
    activeObjectiveIndex: number;
    completedIds: string[];
    failedCounts: Record<string, number>;
  };
  world: {
    timeOfDayHours: number;
    flags: Record<string, boolean | number | string>;
    discoveredLandmarks: string[];
  };
}

export type StorageErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'STORAGE_UNAVAILABLE'
  | 'CORRUPT_DATA'
  | 'CHECKSUM_MISMATCH'
  | 'INVALID_SCHEMA'
  | 'MIGRATION_FAILED'
  | 'NOT_FOUND';

export interface IStorageService {
  // Cookies (small settings only)
  loadSettings(): CookieSettingsV1;
  saveSettings(settings: CookieSettingsV1): void;

  // localStorage (simple UI prefs)
  loadUiPrefs(): LocalUiPrefsV1;
  saveUiPrefs(prefs: LocalUiPrefsV1): void;

  // IndexedDB (full versioned game saves)
  listSaveSlots(): Promise<SaveSlotMetadata[]>;
  saveSlot(slotId: string, data: SaveGameDataV1): Promise<void>;
  loadSlot(slotId: string): Promise<SaveGameDataV1 | null>;
  deleteSlot(slotId: string): Promise<void>;
  exportSlotAsJson(slotId: string): Promise<string>;
  importSlotFromJson(slotId: string, rawJson: string): Promise<SaveGameDataV1>;
  resetAllLocalData(): Promise<void>;
}
