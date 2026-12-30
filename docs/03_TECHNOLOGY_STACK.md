# 03 — Technology Stack

**Status:** Approved Stack Blueprint (No packages installed yet)  
**Guiding Criteria:** Strong TypeScript support, browser-native performance, zero backend/cloud requirement, clean separation of simulation and rendering, and clear future multiplayer compatibility.

---

## 1. Stack Summary Matrix

| Layer | Selected Technology | Role in *Solara Bay* | Primary Alternative(s) Rejected |
| :--- | :--- | :--- | :--- |
| **App Framework** | **Next.js (App Router)** | Localhost web shell, routing, metadata, build pipeline, headers. | Vite SPA, Remix |
| **UI Library** | **React 19** | Declarative menus, HUD overlays, modal screens. | Svelte, SolidJS, Vanilla DOM |
| **Language** | **TypeScript (strict)** | End-to-end type safety across 17 modules, EventBus, and schemas. | JavaScript |
| **Styling** | **Tailwind CSS** | Rapid utility styling for crisp HUD plates, menus, and responsive viewports. | CSS Modules, Styled Components |
| **3D Engine** | **Three.js** | Low-level WebGL2 rendering, geometry, materials, `InstancedMesh`, GLTF loading. | Babylon.js, PlayCanvas |
| **React 3D Renderer** | **React Three Fiber (R3F)** | Declarative `<Canvas>` lifecycle, hook-driven `useFrame`, clean React integration. | Imperative raw Three.js shell |
| **3D Helpers** | **Drei (`@react-three/drei`)** | Battle-tested utilities (`useGLTF`, `Environment`, `PerspectiveCamera`, `Stats`). | Hand-rolled wrappers |
| **Physics Engine** | **Rapier 3D (`@dimforge/rapier3d-compat`)** | WASM deterministic rigid bodies, kinematic character controller, raycast vehicles. | Cannon-es, Ammo.js, Jolt |
| **State Management** | **Zustand** | Lightweight store for UI snapshots & settings with transient reads outside React. | Redux Toolkit, React Context |
| **Small Settings Storage** | **Browser Cookies** | Graphics, audio, and control settings only (`< 4 KB`). | `localStorage` for SSR-readable prefs |
| **UI Prefs Storage** | **`localStorage`** | Simple non-sensitive UI preferences (HUD scale, last save slot, hints). | Cookies |
| **Game Save Storage** | **IndexedDB** | Structured, versioned save slots, stats, inventory, vehicles, world state. | Cookies (too small), SQLite WASM |
| **Future Multiplayer** | **Colyseus + WebSockets** | *Post-Phase 12 only*: room-based authoritative server & delta schema sync. | Socket.IO, raw WebRTC, Photon |
| **3D Asset Tooling** | **Blender → GLB / GLTF** | Low-poly modeling, UV palette atlasing, rigging, animation export. | FBX, OBJ |
| **Unit / Integration Tests** | **Vitest** (+ `fake-indexeddb`) | Fast TypeScript tests for engine, AI, missions, physics math, storage. | Jest |
| **E2E Browser Tests** | **Playwright** | Automated localhost browser flows, WebGL smoke checks, screenshots. | Cypress |
| **Linting / Formatting** | **ESLint** (+ TypeScript ESLint) | Enforce architecture boundaries, strict rules, unused vars, hooks hygiene. | Biome (deferred) |

---

## 2. Detailed Rationale & Alternatives

### 2.1 Application Shell: Next.js (App Router) + React + TypeScript + Tailwind CSS
* **Why Next.js:** Familiar App Router structure, built-in TypeScript/ESLint support, reliable dev server and production build (`next build`), and clean HTTP header configuration (`COOP`/`COEP` or `CSP` if needed).
* **Why React:** Ideal for complex overlay UI (Pause, Settings, Inventory, Map, Save/Load, Mission Summary) while remaining completely decoupled from the 60 Hz simulation.
* **Why TypeScript (strict):** With 17 modules, strict interfaces prevent contract drift between engine, HUD, storage, and future networking layers.
* **Why Tailwind CSS:** Minimal runtime overhead, consistent design tokens, and fast iteration for desktop HUD scaling (`1280×720` to `2560×1440`).
* **Alternatives Rejected:**
  * *Vite SPA:* Slightly lighter initial config, but lacks built-in header/routing conventions and SSR-safe boundary tooling if the project ever expands to self-hosted multiplayer portals.
  * *Redux Toolkit:* Excessive boilerplate compared to Zustand for high-frequency game state snapshots.

### 2.2 3D Rendering: Three.js + React Three Fiber (R3F) + Drei
* **Why Three.js:** Largest WebGL2 ecosystem, mature GLTF/GLB loaders, `InstancedMesh`, frustum culling, and extensive profiling tooling (Spector.js).
* **Why R3F:** Declarative lifecycle management for the `<Canvas>`, scene groups, lights, and disposal; integrates seamlessly with `useFrame` for zero-re-render imperative mesh updates.
* **Why Drei:** Saves time on common primitives (GLTF caching, camera helpers, sky/environment presets, debug `Stats`).
* **Alternatives Rejected:**
  * *Babylon.js:* Great built-in game features, but heavier bundle and weaker alignment with React/Next.js ecosystem preferences.
  * *PlayCanvas:* Editor-centric workflow conflicts with code-first TypeScript modular monolith and Git-tracked blueprint docs.

### 2.3 Physics: Rapier 3D (`@dimforge/rapier3d-compat`)
* **Why Rapier 3D:** Written in Rust and compiled to WebAssembly; orders of magnitude faster and more stable than JS physics engines, includes a first-class kinematic character controller, raycast queries for wheel suspension, collision group bitmasks, and CCD support.
* **Compatibility Note:** Use `@dimforge/rapier3d-compat` (base64/inlined WASM init option) or explicit client-only dynamic import (`ssr: false`) to prevent Next.js SSR bundler errors. See [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md).
* **Alternatives Rejected:**
  * *Cannon-es:* Pure JS, slower with many chunk colliders, weaker kinematic character controller.
  * *Ammo.js (Bullet):* Larger WASM footprint, clunky C++-style API, manual memory management pitfalls.

### 2.4 State Management: Zustand
* **Why Zustand:** Tiny footprint (~1 KB gzipped), zero Provider nesting, granular selector subscriptions (prevents broad HUD re-renders), and `useStore.getState()` allows transient reads inside `useFrame` and headless modules without subscribing React.
* **Alternatives Rejected:**
  * *React Context:* Triggers cascading re-renders across subtrees when any field updates.
  * *Redux Toolkit:* Overkill for local-only single-player game state.

### 2.5 Local Persistence: Cookies + `localStorage` + `IndexedDB`
* **Three-Tier Split (Zero DB, Zero Cloud):**
  1. **Cookies:** Strictly small settings (`graphics`, `audio`, `controls`) — under `4 KB` total.
  2. **`localStorage`:** Simple synchronous UI preferences (HUD scale, tutorial dismissed, last active slot ID).
  3. **`IndexedDB`:** Asynchronous, high-capacity structured storage for complete game save slots, position/rotation, inventory, vehicle ownership, mission state, and world flags.
* **Optional Helper:** `idb` (thin ~1.2 KB typed promise wrapper around raw IndexedDB) is recommended during Phase 10 to reduce boilerplate without hiding transaction semantics.
* **Alternatives Rejected:**
  * *SQLite WASM / OPFS:* Unnecessary complexity for document-style save slots; increases WASM bundle.
  * *Cookies for saves:* Hard 4 KB limit, sent on every HTTP request, synchronous blocking — unsuitable.

### 2.6 Asset Pipeline: Blender → GLB / GLTF
* **Why GLB/GLTF:** Web-native binary format supported directly by Three.js `GLTFLoader`, compact, supports embedded materials/atlases and animations, and integrates cleanly with future `Meshopt` or `Draco` compression.
* **Low-Poly Shading:** Flat-shaded or color-atlas textured meshes minimize texture RAM and draw calls. See [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md).

### 2.7 Future Multiplayer: Colyseus + WebSockets (Post-Phase 12 Only)
* **Why Colyseus:** TypeScript-first authoritative game server framework with built-in room lifecycle, binary Schema delta synchronization, matchmaking hooks, and reconnection support.
* **Current Scope:** **Not installed or implemented in Phases 1–12.** Only the abstract `IGameNetwork` boundary and `LocalLoopbackNetwork` adapter exist during single-player development.
* **Alternatives Rejected:**
  * *Socket.IO:* General-purpose event transport; lacks built-in state-delta compression and structured room/game-loop primitives.
  * *Raw WebRTC:* NAT traversal/STUN/TURN infrastructure violates simplicity for localhost-first open-world design.

### 2.8 Testing & Quality: Vitest, Playwright, ESLint
* **Vitest:** Native ESM/TypeScript speed, zero-config watch mode, compatible with `fake-indexeddb` for headless storage testing.
* **Playwright:** Real Chromium/Firefox headless & headed browser execution against `localhost`, essential for WebGL2 smoke tests, Pointer Lock checks, and UI E2E flows.
* **ESLint:** Enforces import boundaries (e.g., forbidding `react` imports inside `src/engine/` and `src/systems/`).

---

## 3. Open Stack Decisions

* **Audio Library (Phase 4–5):** Start with native Web Audio API wrapped in a thin `AudioManager` helper, or adopt `howler` if spatial 3D panning + sprite ergonomics prove faster to maintain.
* **Runtime Schema Validator (Phase 7 / 10):** Zero-dependency manual TypeScript type guards vs `zod` (~13 KB gzipped) for validating imported JSON saves and mission definitions.
* **Compression Decoder (Phase 2 / 12):** Uncompressed low-poly GLBs initially vs `meshoptimizer` (`MeshoptDecoder`) once asset count scales.

---

## 4. Cross-References

* Architecture Decision Records: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
* Physics Architecture: [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md)
* Asset Pipeline: [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md)
* Testing Strategy: [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md)
* Local Storage Architecture: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
