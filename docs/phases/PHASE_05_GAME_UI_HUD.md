# Phase 05 — Game UI & HUD

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Phase:** 5 of 12 · **Priority:** High (P1) · **Complexity:** Medium · **Estimated Effort:** 4–6 dev days (mid: 5)  
**Milestone Gate:** M2 — Open-World Core  
**Status:** Implementation Blueprint (Documentation Only — No Source Code Created Yet)

---

## 1. Phase Overview

Phase 05 builds the complete player-facing UI layer and diegetic HUD (`HudModule`) for *Solara Bay* using React, Tailwind CSS, and carefully scoped Zustand subscriptions. It delivers all canonical screens (**Title**, **Loading**, **Active HUD**, **Pause**, **Settings**, **World Map**, **Inventory shell**, **Save/Load shell**, **Mission Summary**, **Busted/Wasted**) plus corner-anchored gameplay HUD widgets (**Minimap/Radar**, **Health/Armor/Stamina**, **Wanted Stars**, **Cash & XP**, **Active Objective**, **Speedometer**, **Interaction Prompt**, **Notification Toasts**).

Strict subscription boundaries guarantee **zero wasted React re-renders during idle 60 FPS ticks**, while clean Pointer Lock management ensures opening any modal screen immediately frees the mouse cursor and pauses simulation cleanly.

**Related Docs:** [12_UI_AND_HUD_DESIGN.md](../12_UI_AND_HUD_DESIGN.md) · [17_PERFORMANCE_OPTIMIZATION.md](../17_PERFORMANCE_OPTIMIZATION.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) · Previous: [PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md) · Next: [PHASE_06_NPC_TRAFFIC.md](./PHASE_06_NPC_TRAFFIC.md)

---

## 2. Objectives

1. Implement `HudModule` bridge syncing throttled snapshots (`<= 10–15 Hz`, or on discrete value change) from `GameEngine` into `useHudStore` and `useGameUiStore`.
2. Build all 11 canonical `GameScreen` views with clean transitions, keyboard navigation (`Escape`, `Tab`, `Enter`, arrow keys), and accessible focus trapping.
3. Build the corner-anchored active HUD keeping the central 70% of the viewport clear across `1280×720` through `2560×1440`.
4. Implement a crisp 2D `<canvas>` `MinimapRadar` showing *Solara Bay* district blocks, road grid, player directional arrow, and future blip hooks (vehicles, missions, police).
5. Enforce **zero 60 FPS React re-renders** in HUD components via granular Zustand selectors and shallow equality checks.
6. Ensure opening any overlay (`Pause`, `Settings`, `Map`, `Inventory`, `Save/Load`) reliably releases Pointer Lock and pauses simulation ticks when appropriate.

---

## 3. Scope

### In-Scope
- Zustand stores: `useGameUiStore` (screen state, toasts, modal stack), `useHudStore` (vitals, wanted, cash/XP, objective, speed, interaction prompt), `useSettingsStore` (graphics/audio/controls in-memory UI bindings), `usePrefsStore` (HUD scale, hints, FPS toggle).
- All screens: `TitleScreen`, `LoadingScreen`, `PauseMenu`, `SettingsScreen`, `SaveLoadScreen` (shell wired to Phase 10), `WorldMapScreen`, `InventoryScreen` (shell wired to Phase 09), `MissionSummaryScreen` (shell wired to Phase 07), `BustedWastedOverlay`.
- All active HUD widgets: `HudRoot`, `MinimapRadar`, `VitalsBar`, `WantedStars`, `CashAndXp`, `ObjectiveTracker`, `VehicleSpeedometer`, `InteractionPrompt`, `NotificationToasts`.
- Responsive desktop layout (`1280×720`, `1920×1080`, `2560×1440`) with `hudScale` preference (`0.8..1.25`).
- Keyboard accessibility (`Escape` pause/back, `M` map, `I`/`Tab` inventory, `aria-label`s, visible focus rings, `reducedMotion` setting hook).

### Out-of-Scope
- Persistent IndexedDB save slot reads/writes or Cookie serialization ([PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md) — UI shells invoke stub actions until Phase 10).
- Live mission logic ([PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md)).
- Live police heat/pursuit logic ([PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md)).
- Live inventory equip/economy transactions ([PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md)).
- Touch/mobile virtual joysticks (desktop browser target).

---

## 4. Features

- **Corner-Anchored Minimal HUD:**
  - *Bottom-Left:* Circular/rounded-square `MinimapRadar` + compact `VitalsBar` (Health green, Armor blue, Stamina amber).
  - *Top-Right:* `WantedStars` (hidden at 0 stars, pulses gently when active), `CashAndXp` readout.
  - *Top-Left:* `ObjectiveTracker` (only visible during active mission) & `NotificationToasts`.
  - *Bottom-Right:* `VehicleSpeedometer` (only visible inside vehicle, shows `km/h`, gear indicator, hull bar).
  - *Bottom-Center:* Context-sensitive `InteractionPrompt` (`[E] Enter Solara Sedan`).
- **2D Canvas Minimap:** Renders pre-baked lightweight road/district vectors on an HTML5 `<canvas>` rotated/translated smoothly via `requestAnimationFrame` without React re-renders.
- **Full Screen Flow:** Clean state machine transitions (`title -> loading -> hud`, `hud <-> pause <-> settings/save_load`, `hud <-> map/inventory`, `hud -> busted/wasted -> hud`).
- **Accessible Controls:** Every menu button supports Tab/Shift+Tab, Enter/Space activation, high-contrast labels (`>= 4.5:1`), and honors `reducedMotion`.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
| :--- | :--- | :--- |
| **P5-FR-01** | App boots onto `TitleScreen`; clicking **Play** transitions `title -> loading -> hud` and locks pointer on canvas interaction. | Playwright E2E |
| **P5-FR-02** | Pressing `Escape` during `hud` releases Pointer Lock, pauses `GameEngine`, and opens `PauseMenu`; pressing `Escape` again resumes `hud`. | Playwright E2E |
| **P5-FR-03** | Pressing `M` toggles `WorldMapScreen`; pressing `I` toggles `InventoryScreen`; closing returns to `hud`. | Playwright E2E |
| **P5-FR-04** | `VehicleSpeedometer` mounts/shows only when `inVehicle === true` and updates cleanly at `<= 15 Hz` with smoothed display. | Vitest + Playwright |
| **P5-FR-05** | `InteractionPrompt` displays exact target label from `InteractionDetector` and hides immediately when moving out of range. | Unit + manual check |
| **P5-FR-06** | `VitalsBar`, `WantedStars`, `CashAndXp`, and `ObjectiveTracker` do **not** re-render when player stands idle at `60 FPS`. | React render-counter test |
| **P5-FR-07** | All screens render without clipping or overlapping controls at `1280×720`, `1920×1080`, and `2560×1440`. | Playwright viewport matrix |
| **P5-FR-08** | `NotificationToasts` stack cleanly (max 3 visible) and auto-dismiss after `durationMs`. | Vitest unit test |

---

## 6. Technical Requirements

- **Zustand Subscription Discipline:** Components must select primitive slices (`useHudStore((s) => s.cash)`) rather than subscribing to the entire store object.
- **Snapshot Throttle:** `HudModule` pushes continuous values (speed, stamina, health) to `useHudStore` at **max `10 Hz` (every `100 ms`)** and only when delta exceeds epsilon (`speed >= 1 km/h`, `vitals >= 0.5`). Discrete events (`wanted`, `cash`, `objective`, `toast`, `screen`) push immediately.
- **Minimap Isolation:** `MinimapRadar` reads player `{ x, z, yaw }` from a non-React ref callback inside its own canvas draw loop, bypassing React reconciliation completely.
- **Tailwind Styling:** Crisp dark translucent glass panels (`bg-slate-950/75 backdrop-blur-sm border border-white/10`) with *Solara Bay* warm amber/cyan accent palette.
- **Zero Simulation Imports in HUD:** Components under `src/components/hud/` and `src/components/screens/` import only from `src/stores/`, `src/types/`, and `src/lib/` (enforced by ESLint).

---

## 7. Architecture and Component Design

```mermaid
flowchart LR
    Engine["GameEngine (60 Hz)"] --> HudMod["HudModule (Throttled <= 10 Hz)"]
    Bus["EventBus (Discrete Events)"] --> HudMod
    HudMod -->|Primitives / Diffs| HudStore["useHudStore (Zustand)"]
    HudMod -->|Screens / Toasts| UiStore["useGameUiStore (Zustand)"]
    SettingsStore["useSettingsStore"] --> Engine
    HudStore --> HudRoot["HudRoot (Corner Widgets)"]
    UiStore --> Screens["Overlay Screens (Pause / Map / Settings)"]
    Engine -.->|Non-React Ref| Minimap["MinimapRadar (2D Canvas)"]
    HudRoot --> Minimap
```

---

## 8. Module Dependencies

| Module | Role in Phase 05 | Dependencies |
| :--- | :--- | :--- |
| `HudModule` | **Full Snapshot Bridge** | `EventBus`, `useHudStore`, `useGameUiStore`, `useSettingsStore` |
| `useHudStore` | Throttled HUD state | `src/types/` |
| `useGameUiStore` | Screen FSM & toasts | `src/types/engine.ts` (`GameScreen`) |
| `useSettingsStore` | Graphics/audio/controls state | `src/types/storage.ts` (`CookieSettingsV1`) |
| `usePrefsStore` | UI prefs (`hudScale`, `showHints`) | `src/types/storage.ts` (`LocalUiPrefsV1`) |
| `GameEngine` | Calls `HudModule.update(dt, snapshot)` & listens to pause/resume | `HudModule` |

---

## 9. Expected Folder Structure

Additions over Phase 04:

```text
src/
├── engine/
│   └── HudModule.ts                # Throttled snapshot publisher + EventBus adapter
├── stores/
│   ├── useHudStore.ts
│   ├── useSettingsStore.ts
│   └── usePrefsStore.ts
└── components/
    ├── hud/
    │   ├── HudRoot.tsx
    │   ├── MinimapRadar.tsx
    │   ├── VitalsBar.tsx
    │   ├── WantedStars.tsx
    │   ├── CashAndXp.tsx
    │   ├── ObjectiveTracker.tsx
    │   ├── VehicleSpeedometer.tsx
    │   ├── InteractionPrompt.tsx
    │   └── NotificationToasts.tsx
    └── screens/
        ├── TitleScreen.tsx
        ├── LoadingScreen.tsx
        ├── PauseMenu.tsx
        ├── SettingsScreen.tsx
        ├── SaveLoadScreen.tsx      # Shell wired in Phase 10
        ├── WorldMapScreen.tsx
        ├── InventoryScreen.tsx     # Shell wired in Phase 09
        ├── MissionSummaryScreen.tsx # Shell wired in Phase 07
        └── BustedWastedOverlay.tsx
tests/
├── unit/
│   ├── HudModule.test.ts
│   └── HudStores.test.ts
└── e2e/
    └── ui-screens.spec.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/engine/HudModule.ts` — Throttling bridge (no React imports; invokes store `getState().set*()` actions).
- `src/stores/{useHudStore,useSettingsStore,usePrefsStore}.ts`.
- `src/components/hud/{HudRoot,MinimapRadar,VitalsBar,WantedStars,CashAndXp,ObjectiveTracker,VehicleSpeedometer,InteractionPrompt,NotificationToasts}.tsx`.
- `src/components/screens/{TitleScreen,LoadingScreen,PauseMenu,SettingsScreen,SaveLoadScreen,WorldMapScreen,InventoryScreen,MissionSummaryScreen,BustedWastedOverlay}.tsx`.
- `tests/unit/{HudModule,HudStores}.test.ts` and `tests/e2e/ui-screens.spec.ts`.

---

## 11. Files Expected to Be Modified

- `src/stores/useGameUiStore.ts` — Expand with full `GameScreen` union, modal back-stack, and toast queue (max 3 active).
- `src/engine/GameEngine.ts` — Instantiate `HudModule`, pause/resume cleanly on screen changes, apply `useSettingsStore` graphics/controls flags.
- `src/components/canvas/GameViewport.tsx` — Mount `HudRoot` and active screen overlay alongside `GameCanvas`.
- `src/engine/InputManager.ts` — Release Pointer Lock whenever `GameScreen !== 'hud'`; bind `Escape`, `M`, `I` shortcuts.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
// src/stores/useHudStore.ts
export interface HudSnapshotState {
  health: number;
  armor: number;
  stamina: number;
  wantedLevel: 0 | 1 | 2 | 3 | 4 | 5;
  cash: number;
  xp: number;
  level: number;
  inVehicle: boolean;
  speedKmh: number;
  vehicleHullHealth: number;
  vehicleDamageState: VehicleDamageState;
  interactionLabel: string | null;
  activeObjectiveLabel: string | null;
  activeObjectiveDistanceM: number | null;
  district: DistrictId;
  timeOfDayHours: number;
}
```

Uses canonical `GameScreen`, `CookieSettingsV1`, `LocalUiPrefsV1`, and `IGameEventMap` (`ui:toast`) from [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).

---

## 13. Component Responsibilities

- **`HudModule`:** Receives live engine state, filters noise via epsilon thresholds, rate-limits continuous updates to `<= 10 Hz`, and translates discrete `EventBus` events into immediate store updates.
- **`HudRoot`:** Conditionally renders active gameplay widgets only when `screen === 'hud'`.
- **`MinimapRadar`:** Standalone 2D `<canvas>` drawing district map tiles, player heading chevron, and optional blips via direct ref reads.
- **`SettingsScreen`:** Edits graphics (`low/medium/high/ultra`, shadows, draw distance), audio sliders, and controls (`mouseSensitivity`, `invertY`, `toggleSprint`, `reducedMotion`) in `useSettingsStore`.
- **`SaveLoadScreen`, `InventoryScreen`, `MissionSummaryScreen`:** Clean visual shells displaying empty/placeholder states until Phases 07, 09, and 10 connect live data.

---

## 14. Implementation Sequence

1. Expand `useGameUiStore.ts` and create `useHudStore.ts`, `useSettingsStore.ts`, `usePrefsStore.ts` + `HudStores.test.ts`.
2. Implement `HudModule.ts` with `10 Hz` throttle + epsilon diffing + `HudModule.test.ts`.
3. Build `TitleScreen`, `LoadingScreen`, `PauseMenu`, `SettingsScreen`, `BustedWastedOverlay`, and shells (`SaveLoadScreen`, `WorldMapScreen`, `InventoryScreen`, `MissionSummaryScreen`).
4. Build `HudRoot` and widgets (`VitalsBar`, `WantedStars`, `CashAndXp`, `ObjectiveTracker`, `VehicleSpeedometer`, `InteractionPrompt`, `NotificationToasts`).
5. Implement `MinimapRadar` 2D `<canvas>` powered by district layout data and direct ref reads.
6. Wire `HudModule`, screen transitions, and Pointer Lock release inside `GameEngine.ts`, `InputManager.ts`, and `GameViewport.tsx`.
7. Add Playwright `ui-screens.spec.ts` covering Title → Play → HUD → Pause → Settings → Map → Resume across `1280×720` and `1920×1080`.
8. Audit React DevTools / render counter to confirm `0` wasted HUD re-renders during idle `60 FPS` ticks.

---

## 15. Third-Party Packages Required

No new heavy dependencies required. Uses already-planned:
- `react`, `tailwindcss`, `zustand`
- *Optional lightweight icon set:* `lucide-react` (or inline crisp SVGs to keep bundle lean and zero-dependency).

---

## 16. Testing Strategy

- **Vitest Unit Tests:**
  - `HudModule.test.ts`: Verifies `10 Hz` throttle prevents flooding store at `60 Hz`, verifies epsilon suppression ignores jitter `< 0.5`, verifies discrete events (`ui:toast`, `wanted:changed`) bypass throttle.
  - `HudStores.test.ts`: Screen stack push/pop, toast cap (max 3), settings clamp bounds.
- **Playwright E2E (`ui-screens.spec.ts`):**
  - Full screen transition checks (`Title -> Loading -> HUD -> Pause -> Settings -> Map -> Resume`).
  - Verify Pointer Lock is inactive whenever a modal screen is open.
  - Viewport clipping check at `1280×720` and `1920×1080`.
- **Manual Checks:** Keyboard-only menu navigation (no mouse); verify `MinimapRadar` rotates smoothly with player heading; check `VehicleSpeedometer` appears smoothly upon entering a car and disappears on exit.

---

## 17. Performance Requirements

| Metric | Budget |
| :--- | :--- |
| React HUD re-renders during idle 60 FPS ticks | `0` |
| Continuous HUD snapshot rate | `<= 10 Hz` |
| Total HUD DOM paint overhead per frame | `< 1.0 ms` |
| `MinimapRadar` 2D canvas draw time | `< 0.4 ms` |
| Screen transition latency | `< 100 ms` |

---

## 18. Potential Problems

1. **60 FPS React Re-Render Storms:** Updating `useHudStore` every physics tick freezes React reconciliation. *Mitigation:* Enforce `HudModule` `10 Hz` throttle + primitive Zustand selectors.
2. **Stuck Pointer Lock on Modal Open:** Opening Pause/Settings via `M`/`I` traps user cursor. *Mitigation:* Call `document.exitPointerLock()` inside `GameEngine.setScreen()` whenever target screen is not `'hud'`.
3. **HUD Overlap on 720p Viewports:** Corner widgets collide at `1280×720`. *Mitigation:* Use responsive Tailwind sizing, clamp `hudScale`, and verify with Playwright viewport screenshots.

---

## 19. Error-Handling Strategy

- **Missing Optional Data (Missions/Saves):** Shells render informative empty states (`"No active mission"`, `"No saves yet"`) rather than throwing null-dereference errors.
- **Pointer Lock Rejection:** Wrap `requestPointerLock()` in safe `try/catch` / promise rejection handler.
- **Minimap Canvas Context Null:** Degrade gracefully to a static coordinate badge if `getContext('2d')` fails.

---

## 20. Acceptance Criteria

- [ ] All 11 canonical `GameScreen` views render and transition cleanly with keyboard navigation.
- [ ] All active HUD widgets (`MinimapRadar`, `VitalsBar`, `WantedStars`, `CashAndXp`, `ObjectiveTracker`, `VehicleSpeedometer`, `InteractionPrompt`, `NotificationToasts`) work cleanly.
- [ ] Opening any overlay releases Pointer Lock cleanly and pauses simulation.
- [ ] Idle 60 FPS profiling verifies `0` wasted React HUD re-renders.
- [ ] Layouts pass cleanly at `1280×720`, `1920×1080`, and `2560×1440` with zero overlapping controls.
- [ ] `tsc --noEmit`, `eslint`, `vitest`, `next build`, and `ui-screens.spec.ts` pass.

---

## 21. Completion Checklist

- [ ] `HudModule` and all 4 Zustand stores implemented cleanly.
- [ ] All HUD components and overlay screens created under `src/components/`.
- [ ] Zero direct `PhysicsEngine` / Rapier imports inside `src/components/hud/` or `src/components/screens/`.
- [ ] Keyboard accessibility and `hudScale` verified.
- [ ] Phase 05 acceptance criteria signed off in [22_PHASE_ACCEPTANCE_CRITERIA.md](../22_PHASE_ACCEPTANCE_CRITERIA.md).

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `EventBus`, `InputManager`, `useGameUiStore` foundation.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** Live vitals, stamina, position/yaw, and `InteractionDetector` prompt data.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** Live vehicle speed, hull health, damage state, and occupancy flag.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

1. Complete HUD and overlay suite ready to display live data from Phase 06–10 systems without layout rewrites.
2. Verified `0` wasted React re-renders during idle 60 FPS play.
3. Working `useSettingsStore` and `usePrefsStore` shapes matching `CookieSettingsV1` / `LocalUiPrefsV1` for Phase 10 persistence.

Unblocks UI integration in [PHASE_07_MISSION_SYSTEM.md](./PHASE_07_MISSION_SYSTEM.md), [PHASE_08_POLICE_SYSTEM.md](./PHASE_08_POLICE_SYSTEM.md), [PHASE_09_PLAYER_PROGRESSION.md](./PHASE_09_PLAYER_PROGRESSION.md), and [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md).
