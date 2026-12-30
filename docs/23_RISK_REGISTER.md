# 23 — Risk Register

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Scope:** Technical, performance, gameplay, data, asset, schedule, and future-multiplayer risks  
**Status:** Blueprint (Living Document — Review at Every Milestone Gate M1–M4)

---

## 1. Severity Scoring Matrix

Severity is calculated from **Likelihood** (1–3) × **Impact** (1–3):

| Likelihood \ Impact | Low (1) | Medium (2) | High (3) |
| --- | --- | --- | --- |
| **High (3)** | Medium (3) | High (6) | **Critical (9)** |
| **Medium (2)** | Low (2) | Medium (4) | High (6) |
| **Low (1)** | Low (1) | Low (2) | Medium (3) |

- **Critical (9):** Must have an active mitigation validated before advancing past the owner phase.
- **High (6):** Requires dedicated test coverage and early prototyping.
- **Medium (3–4):** Monitor at phase gates; apply standard engineering controls.
- **Low (1–2):** Accept with documented contingency.

```mermaid
flowchart LR
    subgraph Risks["Solara Bay Risk Distribution (14 Tracked Risks)"]
        C["Critical (1): RSK-003 Frame Drops"]
        H["High (7): RSK-001, 002, 004, 005, 006, 008, 009"]
        M["Medium (5): RSK-007, 010, 011, 012, 013"]
        L["Low (1): RSK-014 Audio Autoplay"]
    end
    C --> M4["Mitigated Continuously / Gate P12"]
    H --> MG["Gate Checks M1-M3"]
    M --> MON["Monitored Per Phase"]
    L --> UX["Handled in UI/Polish"]
```

### Related Documents
- [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) — Timestep, CCD, and Rapier WASM lifecycle.
- [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) — Low-poly budgets and placeholder strategy.
- [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) — Budgets, pooling, and graphics presets.
- [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md) — Automated fault-injection and regression checks.
- [21_DEVELOPMENT_ROADMAP.md](./21_DEVELOPMENT_ROADMAP.md) — Phase sequence and uncertainty factors.

---

## 2. Comprehensive Risk Register

| ID | Category | Risk Description | Likelihood | Impact | Severity | Early Trigger / Signal | Mitigation Strategy | Contingency Plan | Owner Phase |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **RSK-001** | Runtime / Build | **Rapier WASM & Next.js SSR failures:** Next.js attempts to evaluate WASM or WebGL modules during server-side rendering, or emits wrong `.wasm` MIME/bundling paths. | Medium (2) | High (3) | **High (6)** | `window is not defined`, `WebAssembly.instantiate` error, or 404 on `.wasm` during `next build` (`output: "export"`). | Isolate R3F & Rapier behind `'use client'` and `next/dynamic(..., { ssr: false })`; use `@dimforge/rapier3d-compat` or explicit async WASM init in `PhysicsEngine`; verify with Playwright against static `out/` in Phase 1. | Serve pinned `.wasm` binary directly from `public/wasm/` with explicit `application/wasm` header and fallback loader. | P1 |
| **RSK-002** | Physics | **Physics instability & tunneling:** High-speed vehicles pass through thin walls/curbs, player capsules snag on stair seams, or variable frame rates destabilize suspension. | Medium (2) | High (3) | **High (6)** | Objects flying off-map, car clipping buildings at top speed, or visible bounce/jitter on flat roads. | Fixed 60 Hz timestep (`dt = 1/60 s`) with `0.05 s` frame-clamp accumulator; enable CCD on fast rigid bodies; enforce minimum collider thickness (`>= 0.25 m`); use bevel/ramp proxies for stairs; validate in headless Vitest Rapier tests. | Clamp maximum vehicle speed per class, increase solver sub-steps for high-speed vehicles, or replace thin mesh walls with simplified thick box colliders. | P3, P4 |
| **RSK-003** | Performance | **React / R3F frame drops (< 60 FPS):** Frequent Zustand state updates trigger 60 FPS React re-renders of HUD or scene tree; excessive draw calls or uninstanced props saturate GPU/CPU. | High (3) | High (3) | **Critical (9)** | Average frame time `> 16.67 ms` @ 1080p, React DevTools flamegraph flashing every frame, or draw calls `> 250`. | Keep simulation ticks inside `useFrame`/headless `GameEngine` using refs and transient Zustand `getState()`; throttle HUD snapshots (e.g., 10–15 Hz or on meaningful delta); aggressively use `InstancedMesh`, static batching, and distance LOD. | Default mid-tier hardware to `Medium` preset (reduced shadow map resolution, tighter draw distance, lower NPC/traffic caps); move heavy AI/physics to a Web Worker post-M2. | P5, P12 |
| **RSK-004** | World / Streaming | **Chunk streaming hitches:** Loading a 200 m x 200 m GLB chunk or creating Rapier colliders synchronously causes noticeable frame spikes when crossing chunk borders. | Medium (2) | High (3) | **High (6)** | Single-frame stalls (`> 30 ms`) when driving fast between districts. | Time-slice chunk activation (max 1 chunk mesh/collider batch per frame); preload visual shell before active physics radius; pre-warm shader materials; keep textures atlased and GLBs compressed. | Shrink active radius slightly, keep lightweight static road colliders always loaded, and stagger prop instantiation across multiple ticks. | P2, P12 |
| **RSK-005** | Gameplay | **Unfun or awkward vehicle tuning feel:** Cars feel overly floaty, flip too easily, spin out unpredictably, or lack responsive arcade drift feedback. | High (3) | Medium (2) | **High (6)** | Playtesters struggle to stay on roads or turn corners at normal cruising speed. | Centralize vehicle tuning constants in data-driven profiles; expose live debug sliders during Phase 4; tune lowered center-of-mass, anti-roll bars, speed-sensitive steering, and predictable handbrake slip curves. | Fall back to simplified arcade lateral-grip clamping over pure Rapier friction curves so driving stays crisp and fun. | P4 |
| **RSK-006** | AI | **NPC & traffic deadlocks:** Vehicles lock up permanently at intersections, pile up behind stalled cars, or pedestrians get trapped on curbs. | High (3) | Medium (2) | **High (6)** | Traffic density collapses in Downtown or a line of cars freezes indefinitely during 5-minute soak tests. | Explicit signal phases + right-of-way reservation tokens; stuck-timer detector that forces gentle lane reroute or off-camera despawn; hard entity caps and player-radius pooling. | Automatically despawn/recycle any AI vehicle stationary without valid red-light cause for `> 12 s` outside player immediate FOV. | P6, P8 |
| **RSK-007** | Storage / Data | **IndexedDB quota, corruption, or blocked storage:** Browser clears/blocks storage in private mode, user hits quota, or a half-written/edited JSON import breaks save loading. | Medium (2) | Medium (2) | **Medium (4)** | `QuotaExceededError`, `SecurityError`, or schema validation failures on load/import. | Store only compact serializable deltas (never raw geometries); write atomically in IDB transactions; compute SHA-256 anti-corruption checksum; validate with strict runtime schema validator; test all faults with `fake-indexeddb`. | Keep last-known-good backup slot before overwriting; gracefully degrade to in-memory play with clear warning toast and JSON export button. | P10 |
| **RSK-008** | Assets / Schedule | **Low-poly asset creation bottlenecks:** Hand-modeling 4 distinct districts, vehicles, and props in Blender slows core gameplay implementation. | High (3) | Medium (2) | **High (6)** | Phase 2 or Phase 4 stalls waiting on finalized `.glb` meshes. | Decouple code from final art using strictly sized placeholder primitives + manifest JSON (`16_ASSET_PIPELINE.md`); use modular kitbashing and shared color-palette atlases. | Ship M1–M3 with stylized flat-shaded modular primitives and upgrade hero landmarks/vehicles iteratively in Phase 12. | P2, P12 |
| **RSK-009** | Project / Scope | **Scope creep ("GTA 5 feature bloat"):** Adding weapons systems, interiors, ragdolls, full voice acting, dynamic weather, or live multiplayer mid-project balloons effort beyond solo capacity. | High (3) | Medium (2) | **High (6)** | Unplanned features enter Phases 2–9 before M2 gates pass. | Strictly enforce `Out-of-Scope` sections in `01_REQUIREMENTS.md` and every `PHASE_XX_*.md` doc; gate any new idea into a post-M4 backlog; ship 5 tight missions before adding more. | Cut optional polish/extra vehicles/secondary missions first to protect M1–M4 core completion dates. | All (esp. P7, P9) |
| **RSK-010** | Architecture / Future | **Future multiplayer desync & leaky abstractions:** Single-player code mutates world state directly without going through input/event contracts, making future Colyseus sync painful. | Medium (2) | Medium (2) | **Medium (4)** | Systems bypass `EventBus` / `IPlayerInput` / `IGameNetwork` or depend on local wall-clock state. | Define canonical contracts (`25_API_AND_INTERFACE_CONTRACTS.md`) early; enforce `LocalLoopbackNetwork` in Phase 11 with round-trip serialization tests; keep simulation deterministic at 60 Hz. | Document exact adapter boundaries and refactor only mutating command edges when post-v1 Colyseus begins. | P11 |
| **RSK-011** | Browser / Graphics | **WebGL context loss:** OS GPU driver resets, background tab throttling, or too many concurrent contexts destroy the WebGL2 context mid-game. | Low (1) | High (3) | **Medium (3)** | `webglcontextlost` event fires; canvas turns solid black/blank. | Listen to `webglcontextlost` (call `event.preventDefault()`) and `webglcontextrestored`; pause `GameEngine` loop on loss; show non-destructive recovery overlay; enforce clean GPU disposal on unmount. | Trigger an automatic save checkpoint (if available) and offer a one-click reload that resumes from the latest autosave slot. | P1, P12 |
| **RSK-012** | DevEx / Memory | **Memory & GPU leaks on HMR or chunk cycling:** Geometries, textures, materials, or Rapier rigid bodies are not disposed when unmounting R3F components or unloading chunks. | Medium (2) | Medium (2) | **Medium (4)** | JS heap or GPU memory climbs steadily after chunk swaps or Next.js Fast Refresh reloads. | Centralized `dispose()` helpers in `RenderingEngine`/`SceneManager`; automated 20-cycle chunk load/unload memory check in Phase 2 & 12; `world.free()` on teardown. | Require hard reload recovery only in dev HMR; block release builds if production chunk cycling leaks `>= 5 MB` net heap. | P1, P2, P12 |
| **RSK-013** | Browser / UX | **Pointer Lock & keyboard focus traps:** Escaping Pointer Lock desyncs camera/pause UI, or opening modals leaves movement keys (`W`/`Space`) stuck down. | Medium (2) | Low (1) | **Low (2)** | Player continues running or turning after opening Pause/Settings or switching browser tabs. | Clear all active key states in `InputManager` on `blur`, `visibilitychange`, and `pointerlockchange` (unlocked); provide click-and-drag fallback if Pointer Lock is unavailable. | Dedicated Escape-key priority handler always opens/closes Pause cleanly and resets input snapshot. | P3, P5 |
| **RSK-014** | Browser / Audio | **Web Audio autoplay restrictions:** Browsers block engine/ambience audio until the first user gesture, causing console warnings or silent playback. | Medium (2) | Low (1) | **Low (2)** | `AudioContext was not allowed to start` warnings on initial load. | Lazily initialize/resume `AudioContext` strictly inside the first Start button click or keydown gesture; allow clean mute toggle stored in cookies. | Fail silently with zero errors when audio is unavailable or blocked. | P5, P12 |

---

## 3. Escalation & Review Cadence

1. **Before Starting a Phase:** Review all risks where `Owner Phase` matches the upcoming phase.
2. **At Every Milestone Gate (M1–M4):** Update likelihood/impact scores based on real profiling and test data from [19_TESTING_STRATEGY.md](./19_TESTING_STRATEGY.md).
3. **Critical Risk Rule:** Any risk remaining at **Critical (9)** blocks progression past Phase 12 until either mitigated down to `<= High (6)` or formally accepted with a documented user-visible fallback (e.g., default graphics preset adjustment).
