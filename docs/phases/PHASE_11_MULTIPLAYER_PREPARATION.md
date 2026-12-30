# Phase 11 — Multiplayer Preparation (Abstraction Only)

**Document Type:** Implementation Blueprint  
**Phase:** 11 of 12  
**Primary Module:** `IGameNetwork` (`LocalLoopbackNetwork`)  
**Previous Phase:** [PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md)  
**Next Phase:** [PHASE_12_OPTIMIZATION.md](./PHASE_12_OPTIMIZATION.md)  
**Parent Specifications:** [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](../14_MULTIPLAYER_FUTURE_ARCHITECTURE.md) · [24_ARCHITECTURE_DECISIONS.md](../24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md)

---

## 1. Phase Overview

Phase 11 prepares *Solara Bay*'s architecture for **future** Colyseus-based multiplayer **without implementing any live server, WebSockets, or network connections**. It introduces strict networking contracts (`IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`), a deterministic `LocalLoopbackNetwork` adapter that runs entirely in-memory at 0 ms latency, entity ownership tags (`local` vs `remote`), and a snapshot/interpolation buffer scaffold.

Single-player *Solara Bay* remains 100% offline and localhost-only. By decoupling simulation state production from `IGameNetwork`, a future Colyseus adapter (`ColyseusNetworkAdapter`) can be plugged in later without rewriting `GameEngine`, `PlayerController`, or `VehicleController`.

---

## 2. Objectives

1. Finalize and implement canonical TypeScript networking contracts under `src/network/contracts/`.
2. Build `LocalLoopbackNetwork` implementing `IGameNetwork` purely in-memory with zero WebSockets or external sockets.
3. Refactor `GameEngine` input/state boundaries to route local player snapshots and discrete events through `IGameNetwork` cleanly with zero observable behavior change in single-player.
4. Implement deterministic entity serialization/deserialization helpers (`stateSerializers.ts`) and an `InterpolationBuffer` utility ready for future remote entities.
5. Tag simulated entities with `ownerId` and `authority: 'local' | 'remote'` metadata.
6. Verify zero runtime overhead, zero external network calls, and 100% compatibility with Phase 10 offline saves.

---

## 3. Scope

### 3.1 In-Scope
- Canonical contracts: `IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`.
- `LocalLoopbackNetwork` in-memory adapter (connect, disconnect, sendInput, sendEvent, subscribeState, getStats).
- `InterpolationBuffer<T>` generic ring buffer with unit tests for future remote player/vehicle smoothing.
- Deterministic binary/JSON-safe state snapshot serializers (`serializePlayerState`, `serializeVehicleState`, `serializeWorldState`).
- Entity ownership metadata (`localPlayerId = 'local-0'`, `authority: 'local'`).
- Feature flag `MULTIPLAYER_ENABLED = false` documented and enforced.
- Documentation stub `src/network/colyseus/README.md` (notes only — **no** live Colyseus package installation or server code).

### 3.2 Out-of-Scope (STRICT)
- **NO** Colyseus server setup or installation of `colyseus` / `colyseus.js`.
- **NO** WebSocket connections, HTTP API routes, matchmaking, or room creation.
- **NO** user accounts, login screens, auth tokens, or cloud hosting.
- **NO** live multi-tab or cross-machine sync in Phases 1–12.
- **NO** server-authoritative physics deployment.

---

## 4. Features

- **Drop-In Adapter Boundary:** `GameEngine` depends only on `IGameNetwork`, defaulting to `LocalLoopbackNetwork`.
- **Loopback Validation Mode (Dev):** Optional debug assertion verifies outgoing `IPlayerInput` and `IGameEvent` payloads are strictly serializable (no circular refs, functions, or class instances) so future network adoption hits zero surprises.
- **Input Sequence Stamping:** Every `IPlayerInput` carries a monotonic `seq` number and `clientTick` to prepare for future client-side prediction/reconciliation.
- **Chunk AOI Helper:** Pure function `getInterestedChunks(chunkX, chunkZ, radius)` ready for future Area-of-Interest (AOI) state filtering on the 8×8 Solara Bay grid.

---

## 5. Detailed Functional Requirements

| ID | Requirement | Verification |
|---|---|---|
| **FR-N01** | `LocalLoopbackNetwork` shall implement every method of `IGameNetwork` entirely in-memory with zero network calls. | Unit + Audit |
| **FR-N02** | `LocalLoopbackNetwork.connect()` resolves immediately with `{ ok: true, sessionId: 'local-0' }` and sets status `'connected-local'`. | Unit |
| **FR-N03** | Outgoing `IPlayerInput` frames must include monotonic `seq`, `clientTick`, movement axes, action bitmask, and camera yaw. | Unit |
| **FR-N04** | Serializers must produce plain JSON-safe objects (`JSON.parse(JSON.stringify(x))` equals `x`) with zero `NaN` or `Infinity` values. | Unit |
| **FR-N05** | `InterpolationBuffer` must linearly interpolate positions and shortest-arc yaw between buffered timestamped snapshots. | Unit |
| **FR-N06** | `getInterestedChunks()` must return valid clamped chunk coordinates within `0..7` for the 8×8 Solara Bay grid. | Unit |
| **FR-N07** | Single-player gameplay (missions, police, progression, saves) must behave identically with `LocalLoopbackNetwork` enabled. | E2E |
| **FR-N08** | No `ws://`, `wss://`, `fetch` to external hosts, or `colyseus` imports may exist anywhere in `src/`. | Audit / grep |

---

## 6. Technical Requirements

- **Strict Offline Guarantee:** `LocalLoopbackNetwork` executes synchronously or via microtasks with zero timers or sockets.
- **No New Runtime Dependencies:** Zero network SDKs added to `package.json`.
- **Canonical Alignment:** Every field name in `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, and `IPlayerInput` must match [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) byte-for-byte.
- **Zero Per-Frame GC:** Reuse scratch objects when sampling `IPlayerState` inside the 60 Hz loop.

---

## 7. Architecture and Component Design

```mermaid
flowchart LR
    GE["GameEngine (60 Hz Tick)"] --> IN["IPlayerInput (seq, tick, axes)"]
    IN --> NET["IGameNetwork Interface"]
    NET --> LOOP["LocalLoopbackNetwork (Active: Phases 1-12)"]
    NET -.-> COL["Future ColyseusAdapter (NOT IMPLEMENTED)"]
    LOOP --> BUF["State Serializers & InterpolationBuffer"]
    BUF --> SYNC["Local Entity State Sync"]
    SYNC --> GE
```

### Design Principle
All multiplayer plumbing stays **compile-time present and runtime inert** (local loopback only). This enforces clean boundaries without paying multiplayer complexity costs before single-player is polished.

---

## 8. Module Dependencies

| Module | Relationship | Usage |
|---|---|---|
| `GameEngine` | Calls `IGameNetwork` | Sends stamped `IPlayerInput`, receives loopback `IWorldState` hook |
| `InputManager` | Producer | Supplies raw frame input converted to `IPlayerInput` |
| `PlayerController` | Serializer source | Exposes `IPlayerState` snapshot with `ownerId` |
| `VehicleController` | Serializer source | Exposes `IVehicleState` snapshot with `ownerId` |
| `EventBus` | Optional bridge | Maps whitelisted `IGameEvent` types through loopback assertion |
| `SceneManager` | Read-only grid info | Supplies 8×8 chunk dimensions for AOI helper |

---

## 9. Expected Folder Structure

```text
src/
└── network/
    ├── contracts/
    │   ├── IGameNetwork.ts
    │   ├── networkStates.ts
    │   └── index.ts
    ├── adapters/
    │   └── LocalLoopbackNetwork.ts
    ├── serialization/
    │   └── stateSerializers.ts
    ├── interpolation/
    │   └── InterpolationBuffer.ts
    ├── aoi/
    │   └── chunkInterest.ts
    └── index.ts
tests/
└── unit/
    └── network/
        ├── LocalLoopbackNetwork.test.ts
        ├── stateSerializers.test.ts
        ├── InterpolationBuffer.test.ts
        └── chunkInterest.test.ts
```

---

## 10. Files Expected to Be Created During Implementation

- `src/network/contracts/IGameNetwork.ts` — `IGameNetwork` interface and connection status types.
- `src/network/contracts/networkStates.ts` — `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`.
- `src/network/adapters/LocalLoopbackNetwork.ts` — In-memory offline loopback adapter.
- `src/network/serialization/stateSerializers.ts` — Deterministic snapshot serializers & dev JSON-safety checker.
- `src/network/interpolation/InterpolationBuffer.ts` — Generic snapshot ring buffer with lerp + angle wrap.
- `src/network/aoi/chunkInterest.ts` — Chunk interest helper for 8×8 Solara Bay grid.
- `src/network/index.ts` — Barrel exports and `createDefaultNetworkAdapter()` factory.
- `tests/unit/network/*.test.ts`.

---

## 11. Files Expected to Be Modified

- `src/engine/GameEngine.ts` — Accept optional `IGameNetwork` dependency (default `new LocalLoopbackNetwork()`), emit stamped `IPlayerInput` hook.
- `src/systems/player/PlayerController.ts` — Add `ownerId: string` and `toNetworkState(): IPlayerState`.
- `src/systems/vehicles/VehicleController.ts` — Add `ownerId: string | null` and `toNetworkState(): IVehicleState`.
- `src/types/events.ts` — Verify shared `IGameEvent` compatibility.

---

## 12. TypeScript Interfaces and Data Contracts

```ts
export type NetworkStatus = 'disconnected' | 'connected-local' | 'connecting' | 'connected-remote';

export interface IPlayerInput {
  seq: number;
  clientTick: number;
  moveX: number;
  moveZ: number;
  cameraYaw: number;
  actions: number; // bitmask: Jump | Sprint | Crouch | Interact | Brake | Handbrake
}

export interface IPlayerState {
  id: string;
  ownerId: string;
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  yaw: number;
  animState: string;
  vehicleId: string | null;
  health: number;
  armor: number;
}

export interface IVehicleState {
  id: string;
  ownerId: string | null;
  catalogId: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
  linearVelocity: { x: number; y: number; z: number };
  steerAngle: number;
  engineHealth: number;
}

export interface IWorldState {
  serverTick: number;
  timeOfDayHours: number;
  wantedLevel: number;
  players: IPlayerState[];
  vehicles: IVehicleState[];
}

export interface IGameEvent {
  type: string;
  seq: number;
  timestampMs: number;
  payload: Record<string, unknown>;
}

export interface IGameNetwork {
  readonly status: NetworkStatus;
  readonly localPlayerId: string;
  connect(): Promise<{ ok: boolean; sessionId: string }>;
  disconnect(): Promise<void>;
  sendInput(input: IPlayerInput): void;
  sendEvent(event: IGameEvent): void;
  onWorldState(handler: (state: IWorldState) => void): () => void;
  onEvent(handler: (event: IGameEvent) => void): () => void;
}
```

These match [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md) and [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](../14_MULTIPLAYER_FUTURE_ARCHITECTURE.md).

---

## 13. Component Responsibilities

- **`IGameNetwork`:** Abstract transport contract decoupling simulation from future networking.
- **`LocalLoopbackNetwork`:** Zero-latency offline implementation keeping single-player self-contained.
- **`stateSerializers`:** Ensures simulation snapshots stay flat, finite, and wire-safe.
- **`InterpolationBuffer`:** Ready-to-use smoothing helper for future remote entity interpolation.
- **`chunkInterest`:** Computes chunk IDs surrounding a player for future AOI subscription filtering.

---

## 14. Implementation Sequence

1. Create `src/network/contracts/networkStates.ts` and `IGameNetwork.ts`.
2. Implement `LocalLoopbackNetwork.ts` and `src/network/index.ts`.
3. Implement `stateSerializers.ts`, `InterpolationBuffer.ts`, and `chunkInterest.ts`.
4. Add `ownerId` and `toNetworkState()` helpers to `PlayerController.ts` and `VehicleController.ts`.
5. Inject `IGameNetwork` into `GameEngine.ts` (defaulting to `LocalLoopbackNetwork`).
6. Run Vitest unit tests, verify zero `colyseus`/WebSocket imports, and run Playwright regression check confirming single-player works identically offline.

---

## 15. Third-Party Packages Required

- **Runtime:** **NONE** (strictly prohibited to install `colyseus` or WebSocket SDKs in Phase 11).
- **Dev/Test:** `vitest`, `@playwright/test`.

---

## 16. Testing Strategy

- **Vitest Unit Tests (`tests/unit/network/`):**
  - `LocalLoopbackNetwork.test.ts` — connect/disconnect lifecycle, input/event dispatch, unsubscribe cleanup.
  - `stateSerializers.test.ts` — JSON round-trip, rejection of `NaN`/`Infinity`, dev circular-ref detection.
  - `InterpolationBuffer.test.ts` — Linear position interpolation, angle wrap-around (`350° -> 10°` interpolates across `0°`).
  - `chunkInterest.test.ts` — Corner/edge clamping on the 8×8 Solara Bay grid.
- **Playwright Offline Regression:** Run core gameplay smoke test verifying zero outbound network requests to external origins.
- **Static Audit:** Confirm zero matches for `colyseus`, `new WebSocket`, or `ws://` inside `src/`.

---

## 17. Performance Requirements

| Metric | Budget |
|---|---|
| `LocalLoopbackNetwork.sendInput()` overhead per tick | `< 0.05 ms` |
| Additional runtime allocations per frame | `0` objects in steady state |
| Bundle size increase from Phase 11 | `< 3 KB` gzipped |
| External network connections opened | `0` |

---

## 18. Potential Problems

- **Over-Engineering Prematurely:** Building prediction/rollback engines before a server exists wastes effort. *Mitigation:* Keep Phase 11 strictly limited to interfaces, loopback adapter, serializers, and tested utilities.
- **Contract Drift from `25_API_AND_INTERFACE_CONTRACTS.md`:** *Mitigation:* Single source of truth under `src/network/contracts/` imported everywhere.
- **Performance Overhead in Hot Loop:** Calling deep `JSON.stringify` every frame would stutter. *Mitigation:* Run strict serialization assertions only in tests or explicit dev debug mode.

---

## 19. Error-Handling Strategy

- Disconnected `sendInput()` / `sendEvent()` calls on `LocalLoopbackNetwork` are safe no-ops in production and emit a dev warning.
- Invalid non-finite numbers caught by `stateSerializers` return structured validation errors in unit tests and clamp cleanly in dev debug logging.

---

## 20. Acceptance Criteria

- [ ] All 6 contracts (`IGameNetwork`, `IPlayerState`, `IVehicleState`, `IWorldState`, `IGameEvent`, `IPlayerInput`) exist and match [25_API_AND_INTERFACE_CONTRACTS.md](../25_API_AND_INTERFACE_CONTRACTS.md).
- [ ] `LocalLoopbackNetwork` passes all unit tests with zero external I/O.
- [ ] `GameEngine` uses `IGameNetwork` cleanly with single-player behavior unchanged.
- [ ] `InterpolationBuffer`, `stateSerializers`, and `chunkInterest` have passing Vitest suites.
- [ ] Zero `colyseus`, WebSocket, or cloud dependencies exist in `package.json` or `src/`.
- [ ] Bundle size increase `< 3 KB` gzipped and tick overhead `< 0.05 ms`.
- [ ] `tsc --noEmit`, ESLint, Vitest, and Playwright smoke test pass.

---

## 21. Completion Checklist

- [ ] All files in Sections 9–10 created.
- [ ] `GameEngine`, `PlayerController`, and `VehicleController` updated.
- [ ] Static grep audit confirms zero live networking code.
- [ ] Confirmed Phase 10 offline save/load still passes without modification.

---

## 22. Dependencies on Previous Phases

- **[PHASE_01_FOUNDATION.md](./PHASE_01_FOUNDATION.md):** `GameEngine`, `InputManager`, `EventBus`.
- **[PHASE_02_CITY_ENVIRONMENT.md](./PHASE_02_CITY_ENVIRONMENT.md):** 8×8 chunk grid coordinates.
- **[PHASE_03_PLAYER_CONTROLLER.md](./PHASE_03_PLAYER_CONTROLLER.md):** `PlayerController` state shape.
- **[PHASE_04_VEHICLE_SYSTEM.md](./PHASE_04_VEHICLE_SYSTEM.md):** `VehicleController` state shape.
- **[PHASE_10_LOCAL_SAVE_SYSTEM.md](./PHASE_10_LOCAL_SAVE_SYSTEM.md):** Offline-first guarantee verified before adding network abstractions.

---

## 23. What Must Be Delivered Before Moving to the Next Phase

Before starting [PHASE_12_OPTIMIZATION.md](./PHASE_12_OPTIMIZATION.md), the following must be verified complete:
1. Frozen, tested `IGameNetwork` contracts and `LocalLoopbackNetwork` wired into `GameEngine`.
2. Verified zero live WebSockets/Colyseus/cloud code.
3. Passing unit tests for serializers, interpolation buffer, and chunk AOI helper.
