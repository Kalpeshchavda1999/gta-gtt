# 12 — UI and HUD Design

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) · [06_GAMEPLAY_SYSTEMS.md](./06_GAMEPLAY_SYSTEMS.md) · [07_PLAYER_CONTROLLER.md](./07_PLAYER_CONTROLLER.md) · [08_VEHICLE_SYSTEM.md](./08_VEHICLE_SYSTEM.md) · [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) · [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) · [PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md)

---

## 1. Design Philosophy & Visual Direction

*Solara Bay*'s user interface complements its crisp, sun-drenched low-poly aesthetic with a **minimal, translucent, diegetic-leaning glass HUD** built in React + Tailwind CSS layered strictly *outside* the WebGL `<canvas>`.

| Principle | Implementation Rule |
| :--- | :--- |
| **Low Clutter** | During normal traversal, only critical survival/navigation elements appear; contextual widgets (speedometer, interaction prompt, mission timer) fade in/out smoothly. |
| **Zero Simulation Coupling** | React renders state snapshots pushed from `HudModule` into Zustand; UI components never read Three.js objects, Rapier bodies, or `requestAnimationFrame` directly. |
| **Zero 60 FPS Re-Renders** | High-frequency values (speed, heading, radar player marker, stamina bar) either update on throttled UI ticks (10–20 Hz) or mutate DOM refs directly via transient Zustand subscriptions. |
| **Instant Keyboard & Pointer Ergonomics** | Every menu, modal, and slot manager is operable via keyboard (`Tab`, Arrow keys, `Enter`, `Esc`) with visible focus rings and pointer-events isolation from the game canvas. |
| **Desktop-First Clarity** | Designed for `1280×720` through `2560×1440` with safe-margin scaling and crisp SVG iconography. |

---

## 2. Screen Map & Navigation Flow

All screens are managed by a single `uiStore.activeScreen` state machine rendered in `src/components/ui/ScreenRouter.tsx`. Only one primary overlay screen can be active at a time; when `activeScreen === 'hud'`, pointer lock may be acquired by the canvas.

```mermaid
flowchart TD
    Title["Title Screen (Main Menu)"] -->|"New Game / Continue"| Loading["Loading Screen (Chunks & Assets)"]
    Title -->|"Load Game"| SaveLoad["Save / Load Screen"]
    Title -->|"Settings"| Settings["Settings Screen"]
    Loading -->|"Ready"| HUD["Active HUD (Gameplay)"]
    HUD -->|"Esc / P"| Pause["Pause Screen"]
    HUD -->|"M"| Map["Full-Screen Map"]
    HUD -->|"I / Tab"| Inventory["Inventory & Garage Screen"]
    HUD -->|"Mission End"| Summary["Mission Summary Overlay"]
    HUD -->|"Health = 0"| Wasted["Wasted Screen"]
    HUD -->|"Arrested"| Busted["Busted Screen"]
    Pause -->|"Resume"| HUD
    Pause -->|"Settings"| Settings
    Pause -->|"Save / Load"| SaveLoad
    Pause -->|"Map"| Map
    Pause -->|"Return to Title"| Title
    Settings -->|"Back"| Pause
    Settings -->|"Back (from Title)"| Title
    SaveLoad -->|"Load Slot"| Loading
    SaveLoad -->|"Back"| Pause
    Map -->|"Esc / M"| HUD
    Inventory -->|"Esc / I / Tab"| HUD
    Summary -->|"Continue"| HUD
    Summary -->|"Retry"| Loading
    Wasted -->|"Respawn"| HUD
    Busted -->|"Respawn"| HUD
```

### 2.1 Screen Specifications

| Screen ID | Trigger | Pauses Simulation | Pointer Lock | Key Elements |
| :--- | :--- | :---: | :---: | :--- |
| `title` | Initial boot / Exit to Title | Yes (live camera pan optional) | Released | Solara Bay logo, Continue (if save exists), New Game, Load Game, Settings, version badge |
| `loading` | New Game / Load Slot / Retry | Yes | Released | Progress bar (`0–100%`), current loading stage (WASM, City Chunks, Assets), tip text |
| `hud` | Active play | No | Optional / Locked on click | Minimap, vitals, wanted stars, cash, objective, speedometer, prompts, toasts |
| `pause` | `Esc` or `P` | Yes | Released | Resume, Map, Inventory, Save/Load, Settings, Restart Last Checkpoint, Return to Title |
| `settings` | Title or Pause | Yes | Released | Tabs: Graphics (preset, shadows, FOV, draw distance), Audio (master/SFX/music/ambient), Controls (sensitivity, invert Y, keybinds), UI (units km/h vs mph, minimap rotation). Persisted to **Cookies** (settings) and **localStorage** (UI prefs). |
| `save_load` | Title or Pause | Yes | Released | 3 manual slots + 1 autosave slot with timestamp, district, cash, playtime, thumbnail/icon; Save, Load, Export JSON, Import JSON, Delete, Reset All Data |
| `map` | `M` or Pause | Yes | Released | Interactive 8×8 chunk grid (`1.6 km × 1.6 km`) showing 4 districts (Harborfront, Downtown, Sunridge Hills, Industrial Flats), player arrow, safe houses, garages, active mission markers, waypoint placement |
| `inventory` | `I` or `Tab` | Yes | Released | Item grid with categories (Consumables, Tools, Collectibles, Keys), equipped slots, owned vehicles summary, player stats (cash, XP, level) |
| `mission_summary` | Mission Succeeded / Failed | Soft pause | Released | Outcome banner, mission title, elapsed time, cash & XP delta, checkpoints hit, Retry / Continue buttons |
| `busted` | Police arrest complete | Yes (slow-mo fade) | Released | "BUSTED" banner, confiscated cash fine, wanted clear notice, Respawn at Police Station button |
| `wasted` | Player health reaches `0` | Yes (slow-mo fade) | Released | "WASTED" banner, hospital bill, Respawn at Nearest Clinic button |

---

## 3. Active HUD Layout

The HUD uses a strict **corner-anchored safe zone** (24 px padding at 1080p, scaling down to 16 px at 720p) leaving the central 70% of the viewport completely unobstructed.

```
+----------------------------------------------------------------------+
| [Cash: $12,450]                                 [★ ★ ☆ ☆ ☆] (Wanted) |
| [Active Objective Card]                          [Notifications /    |
|  - Reach Harborfront Pier                         Toasts Stack]      |
|  - Distance: 340 m | 01:14                                           |
|                                                                      |
|                         (Unobstructed                                |
|                          3D Viewport)                                |
|                                                                      |
|                                                                      |
|                          [E] Enter Sedan                             |
|                                                                      |
| +-------------------+                               +--------------+ |
| |   Minimap Radar   |                               |  84  KM/H    | |
| |  (200m radius)    |                               |  [D]  [FUEL] | |
| | [HP] [ARM] [STM]  |                               |  Vehicle HP  | |
| +-------------------+                               +--------------+ |
+----------------------------------------------------------------------+
```

### 3.1 HUD Widget Details

| Widget | Screen Corner | Visibility Rule | Update Cadence | Data Source (`HudStore` slice) |
| :--- | :--- | :--- | :--- | :--- |
| **Minimap / Radar** | Bottom-Left | Always on `hud` (toggleable in settings) | Canvas/CSS transform via transient ref at 20–30 Hz | `player.x, player.z, player.yaw`, nearby blips (`mission`, `garage`, `police`, `vehicle`) |
| **Health / Armor / Stamina Bars** | Directly below Minimap | Always on `hud`; stamina dims after 3 s full | 10 Hz or on threshold delta (`>= 0.5`) | `vitals.health`, `vitals.armor`, `vitals.stamina` |
| **Wanted Stars (1–5)** | Top-Right | Visible when `wanted.stars > 0`; flashes during `Search` cooldown | On state change | `wanted.stars`, `wanted.state`, `wanted.cooldownRatio` |
| **Cash & Level Badge** | Top-Left | Always visible on change; auto-dims slightly after 6 s idle | On change | `economy.cash`, `progression.level` |
| **Active Objective Card** | Top-Left (below Cash) | Visible when a mission is `Active` or waypoint is set | 5 Hz for distance / 1 Hz for timer | `mission.title`, `mission.objectiveLabel`, `mission.distanceM`, `mission.timeRemainingSec` |
| **Speedometer / Vehicle Cluster** | Bottom-Right | Visible only when `player.inVehicle === true` | Transient ref @ 20 Hz | `vehicle.speedKmh`, `vehicle.gear`, `vehicle.health`, `vehicle.headlightsOn` |
| **Interaction Prompt** | Bottom-Center | Visible only when `interaction.target !== null` | On target change | `interaction.keyLabel`, `interaction.actionLabel`, `interaction.holdProgress` |
| **Notifications / Toasts** | Top-Right (below Wanted) | Stack of max 3 transient toasts (auto-dismiss 3.5–5 s) | Event-driven | `toasts[]` (info, reward, warning, wanted, save) |
| **FPS / Debug Overlay** | Top-Center (hidden by default) | Toggle via `F3` or Settings | 2 Hz | `debug.fps`, `debug.frameMs`, `debug.physicsMs`, `debug.activeChunks`, `debug.drawCalls` |

### 3.2 Visual Encoding & Color Tokens (Tailwind)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| Surface Glass | `rgba(15, 23, 42, 0.72)` (`backdrop-blur-md`) | HUD cards, menus, modal backdrops |
| Border Subtle | `rgba(148, 163, 184, 0.24)` | Card outlines, dividers |
| Health Fill | `#22c55e` (Critical `<25%`: `#ef4444`) | Health bar |
| Armor Fill | `#38bdf8` | Armor bar |
| Stamina Fill | `#facc15` | Stamina bar |
| Wanted Active | `#f59e0b` (Chase pulse: `#ef4444` / `#3b82f6`) | Wanted stars |
| Cash / Reward | `#4ade80` | Currency, mission payouts |
| Primary Accent | `#f97316` (Solara sunset orange) | Focus rings, CTA buttons, active tabs |

---

## 4. Zustand Subscription Boundaries (Zero 60 FPS Re-Renders)

To preserve a locked 60 FPS budget (see [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)), UI state is partitioned across focused Zustand stores with **strict selector boundaries** and **transient subscriptions**.

### 4.1 Store Partitioning

| Store | Update Frequency | Consumed By | Persistence |
| :--- | :--- | :--- | :--- |
| `useGameUiStore` | Rare (screen changes, modals, toasts) | `ScreenRouter`, Pause, Map, Modals | None |
| `useHudStore` | Throttled (5–15 Hz discrete values) | Objective card, wanted stars, cash, prompts | None |
| `useSettingsStore` | Rare (user edit) | Settings screen, `RenderingEngine`, audio | **Cookies** (graphics/audio/controls) + **localStorage** (UI prefs) |
| `useSaveStore` | Rare (save/load/delete/export) | Save/Load screen, autosave indicator | **IndexedDB** via `StorageService` |
| `useTelemetryTransient` | High (20–60 Hz) | Direct DOM/Canvas ref listeners only (never React `setState`) | None |

### 4.2 Allowed vs. Forbidden React Patterns

| Allowed (Performant) | Forbidden (Causes Jank / GC Spikes) |
| :--- | :--- |
| Atomic primitive selectors: `useHudStore((s) => s.cash)` | Subscribing to whole store: `const hud = useHudStore()` |
| `useHudStore.subscribe(selector, callback)` inside `useEffect` mutating a `div.style.transform` or `canvas` 2D context | Putting `player.position` or `camera.rotation` into React `useState` |
| Throttling `HudModule.flush()` to `100 ms` (10 Hz) for text labels and bars | Calling Zustand `set()` every `requestAnimationFrame` / `useFrame` tick |
| Shallow equality (`useShallow`) for small button/menu configs | Creating new arrays/objects inside selectors |
| `React.memo` on static HUD shells (minimap frame, keycap badges) | Mounting/unmounting complex SVG trees every frame |

Example transient subscription pattern (speedometer needle & numeric readout):

```ts
// Conceptual blueprint — implemented in Phase 5
useEffect(() => {
  return telemetryStore.subscribe(
    (state) => state.vehicleSpeedKmh,
    (speed) => {
      if (speedTextRef.current) {
        speedTextRef.current.textContent = String(Math.round(speed));
      }
      if (barFillRef.current) {
        barFillRef.current.style.transform = `scaleX(${Math.min(speed / 180, 1)})`;
      }
    }
  );
}, []);
```

---

## 5. Responsive Desktop Viewports

*Solara Bay* targets desktop browsers from `1280×720` (720p laptop) up to `2560×1440` (1440p monitor). Mobile/touch layouts are out of scope for v1.

| Viewport Tier | Resolution Range | HUD Scale Strategy | Minimap Size | Safe Margin | Font Base |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Compact Desktop** | `1280×720` – `1439×899` | Compact Tailwind density, tight card padding | `144 × 144 px` | `16 px` | `13 px` |
| **Standard Desktop** | `1440×900` – `1919×1079` | Default layout | `176 × 176 px` | `20 px` | `14 px` |
| **Full HD (Target)** | `1920×1080` – `2559×1439` | Reference layout | `200 × 200 px` | `24 px` | `15 px` |
| **QHD / Ultrawide** | `≥ 2560×1440` | Max-width cap on modal dialogs (`max-w-4xl`), corner HUD anchored with safe padding | `228 × 228 px` | `32 px` | `16 px` |

CSS layout rule: the root HUD wrapper is `fixed inset-0 pointer-events-none select-none overflow-hidden`, while interactive buttons/modals explicitly opt in with `pointer-events-auto`.

---

## 6. Keyboard Accessibility & Input Isolation

| Requirement | Implementation |
| :--- | :--- |
| **Full Keyboard Navigation** | All menus (`title`, `pause`, `settings`, `save_load`, `inventory`) support `Tab`, `Shift+Tab`, `ArrowUp/Down`, `Enter`/`Space`, and `Esc` to close/back. |
| **Visible Focus Rings** | Tailwind `focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950`. |
| **Focus Trapping** | Modals trap focus inside the active dialog until dismissed, restoring focus to the triggering button or returning control to the canvas. |
| **Input Manager Gating** | Whenever `uiStore.activeScreen !== 'hud'`, `InputManager` disables gameplay movement/vehicle actions so typing or pressing `W/A/S/D/Space` in menus never moves the character. |
| **ARIA Semantics** | Modals use `role="dialog" aria-modal="true" aria-labelledby`; HUD notifications use `aria-live="polite"`; critical alerts (Wasted/Busted) use `aria-live="assertive"`. |
| **Reduced Motion** | Respect `prefers-reduced-motion: reduce` by disabling pulsing star animations and sliding toast transitions. |
| **Colorblind-Safe Indicators** | Wanted stars, health criticality, and objective markers combine **color + shape/iconography + text label**, never color alone. |

### 6.1 Global UI Keybindings

| Key | Context | Action |
| :--- | :--- | :--- |
| `Esc` / `P` | HUD | Open Pause menu (or close active overlay) |
| `M` | HUD | Toggle Full-Screen Map |
| `I` / `Tab` | HUD | Toggle Inventory & Garage screen |
| `F3` | HUD | Toggle Debug / Telemetry overlay |
| `F5` | HUD | Quick Save to autosave slot (when not in combat/cutscene) |
| `Enter` / `Space` | Menus | Activate focused control |

---

## 7. Cross-References

- Module contract for `HudModule` and `HudState`: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
- Cookie/localStorage/IndexedDB persistence for settings and save UI: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
- Frame-time budgets and React/R3F re-render avoidance: [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md)
- Phase 5 implementation steps and acceptance criteria: [PHASE_05_GAME_UI_HUD.md](./phases/PHASE_05_GAME_UI_HUD.md)
