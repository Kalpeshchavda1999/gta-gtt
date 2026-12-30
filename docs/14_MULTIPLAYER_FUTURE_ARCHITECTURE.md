# 14 — Future Multiplayer Architecture (Colyseus + WebSockets)

> **Document Status:** Future-Only Design Specification (**NOT implemented in Phases 1–12**)  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [02_SYSTEM_ARCHITECTURE.md](./02_SYSTEM_ARCHITECTURE.md) · [15_PHYSICS_ARCHITECTURE.md](./15_PHYSICS_ARCHITECTURE.md) · [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) · [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md) · [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) · [PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md)

---

## 1. Strict Future-Only Boundary

> **Important:** *Solara Bay* v1 is strictly a **single-player, offline-capable localhost game**. No Colyseus server, no WebSocket connection, no authentication service, and no cloud backend exist in Phases 1–12.

Phase 11 only introduces the **abstraction boundary** (`IGameNetwork`) and a deterministic `LocalLoopbackNetwork` adapter so that single-player gameplay routes cleanly through network-neutral contracts. When multiplayer is eventually built (post-v1), a `ColyseusNetworkAdapter` can be swapped in without rewriting `PlayerController`, `VehicleController`, or `HudModule`.

---

## 2. Target Architecture Overview

The future multiplayer design uses **Colyseus** over **WebSockets** with a **server-authoritative simulation** running headless Rapier 3D on Node.js.

```mermaid
flowchart LR
    subgraph ClientA["Browser Client A"]
        InputA["InputManager"] --> PredA["Client Prediction & Reconciliation"]
        PredA --> NetA["ColyseusNetworkAdapter (IGameNetwork)"]
        NetA --> InterpA["Entity Interpolation Buffer"]
        InterpA --> RenderA["R3F / Three.js Renderer"]
    end

    subgraph ClientB["Browser Client B"]
        NetB["ColyseusNetworkAdapter"] --> RenderB["R3F / Three.js Renderer"]
    end

    subgraph Server["Future Colyseus Game Server (Node.js)"]
        WS["WebSocket Transport"]
        Room["CityRoom (Colyseus Room)"]
        Auth["Server-Authoritative Tick (30-60 Hz)"]
        RapierS["Headless Rapier 3D World"]
        AOI["AOI Filter (8x8 Chunk Grid)"]
        Schema["Colyseus Schema Delta State"]
    end

    NetA <-->|"WSS / Binary Delta"| WS
    NetB <-->|"WSS / Binary Delta"| WS
    WS --> Room
    Room --> Auth
    Auth --> RapierS
    Auth --> AOI
    AOI --> Schema
    Schema --> WS
```

---

## 3. Room Design & Area of Interest (AOI)

| Concept | Specification |
| :--- | :--- |
| **Room Class** | `SolaraBayCityRoom extends Room<WorldRoomState>` |
| **Target Player Cap** | `16–32` concurrent players per room instance (scalable by sharding rooms) |
| **World Grid Alignment** | Reuses the exact `8 × 8` chunk grid (`200 m × 200 m` per chunk, `1.6 km × 1.6 km` total) |
| **AOI Radius** | Each client subscribes to updates only for entities inside its current chunk + adjacent 8 neighbors (`3 × 3` chunks = `600 m × 600 m`) |
| **Tick Rates** | Server physics tick: `60 Hz` (or `30 Hz` fixed for cost optimization); state patch broadcast: `20 Hz` (`50 ms`) |
| **Persistence Boundary** | Room state is ephemeral in-memory in future v1; optional self-hosted snapshot store is a separate later decision |

### 3.1 Room Lifecycle

1. `onCreate(options)`: Loads collision chunk metadata, initializes headless Rapier world, spawns ambient traffic/police director, registers input & event handlers, starts fixed-timestep simulation loop.
2. `onAuth(client, options)`: Validates room version, session token (if self-hosted auth added), and max player cap.
3. `onJoin(client)`: Assigns unique `playerId`, spawns player at safe district point, sends initial `IWorldState` snapshot for player's `3×3` AOI chunks.
4. `onMessage('input', payload)`: Validates rate limit and input ranges, queues `IPlayerInput` with sequence number for next authoritative tick.
5. `onLeave(client, consented)`:
   - If `consented === true`: despawn player entity immediately and release owned vehicle seat.
   - If unexpected disconnect: enter `allowReconnection(client, 30)` window (30 s grace period) while marking player `disconnected` and decelerating vehicle safely.
6. `onDispose()`: Stops fixed loop, frees Rapier WASM world memory.

---

## 4. Networking Model: Prediction, Reconciliation & Interpolation

| Technique | Applied To | Mechanism |
| :--- | :--- | :--- |
| **Server Authority** | All positions, collisions, vehicle ownership, cash, wanted stars, damage | Server validates and computes truth; clients never directly dictate authoritative state |
| **Client-Side Prediction** | Local player & locally driven vehicle | Client applies `IPlayerInput` immediately to local simulation and pushes `{ seq, input, predictedState }` into a ring buffer |
| **Server Reconciliation** | Local player & locally driven vehicle | On receiving authoritative state with `lastProcessedSeq`, client discards acknowledged inputs, snaps if error `> 0.15 m` (or smoothly blends `< 0.15 m`), and replays remaining unacknowledged inputs |
| **Entity Interpolation** | Remote players, remote vehicles, NPCs | Client renders remote entities `~100 ms` in the past (`2 × patchInterval`), smoothly lerping/slerping between buffered authoritative snapshots |
| **Extrapolation (Dead Reckoning)** | Remote entities during brief packet loss (`< 250 ms`) | Projects velocity forward clamped to `250 ms`; fades/freezes if packet loss continues |

---

## 5. State Synchronization & Delta Strategy

- **Colyseus Schema Delta Sync:** Only mutated fields transmit over the wire as compact binary diffs.
- **Quantization:** Positions quantized to centimeters (`int32` or `float32`), yaw/pitch quantized to `0.01 rad` (`int16`) to minimize bandwidth.
- **Estimated Bandwidth Target:** `~10–25 KB/s` downstream per player at `20 Hz` patch rate with `3×3` AOI filtering; `~2–4 KB/s` upstream for `IPlayerInput`.
- **Event Channel:** Discrete reliable events (`IGameEvent`: vehicle enter/exit, mission update, damage hit, wanted star change, chat/system toast) use explicit event messages rather than state polling.

---

## 6. Reconnection & Failure Handling

- Client buffers last `roomId`, `reconnectionToken`, and `lastReceivedTick` in memory.
- On unexpected WebSocket close, adapter retries with exponential backoff (`500 ms`, `1 s`, `2 s`, `4 s`) up to the 30-second server grace window.
- If reconnection fails or user selects Offline, the client cleanly switches back to `LocalLoopbackNetwork` with zero crash.

---

## 7. Anti-Cheat Considerations (Future Server)

| Threat | Mitigation |
| :--- | :--- |
| Speed/teleport hacks | Server runs Rapier physics; client sends only `IPlayerInput` (axes & buttons), never position coordinates |
| Input spam / packet flooding | Rate limit to `≤ 65` input packets/sec per client with token-bucket drop & kick threshold |
| Invalid numeric values | Strict validation: reject `NaN`, `Infinity`, `|axis| > 1.0`, out-of-range pitch/yaw |
| Economy / mission spoofing | Cash, XP, inventory, and mission transitions execute exclusively on the server |
| Wallhack / sightline abuse | AOI chunk filtering limits what entity positions a client receives |

See [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) for full threat modeling.

---

## 8. Canonical Multiplayer & Network Contracts

These interfaces match [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md) and are defined in Phase 11 (`src/network/contracts.ts`).

```ts
export type NetworkMode = 'local' | 'colyseus';

export type Vec3Tuple = [number, number, number];
export type QuatTuple = [number, number, number, number];

export interface IPlayerInput {
  seq: number;
  clientTimeMs: number;
  moveForward: number;     // -1..1
  moveRight: number;       // -1..1
  lookYaw: number;         // radians
  lookPitch: number;       // radians
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
  interact: boolean;
  throttle: number;        // 0..1 (in vehicle)
  brake: number;           // 0..1 (in vehicle)
  steer: number;           // -1..1 (in vehicle)
  handbrake: boolean;
}

export interface IPlayerState {
  playerId: string;
  position: Vec3Tuple;
  rotation: QuatTuple;
  velocity: Vec3Tuple;
  health: number;
  armor: number;
  stamina: number;
  wantedStars: 0 | 1 | 2 | 3 | 4 | 5;
  locomotionState: string;
  vehicleId: string | null;
  lastProcessedSeq: number;
  chunkKey: string;
}

export interface IVehicleState {
  vehicleId: string;
  archetypeId: string;
  position: Vec3Tuple;
  rotation: QuatTuple;
  linearVelocity: Vec3Tuple;
  angularVelocity: Vec3Tuple;
  driverId: string | null;
  steerAngle: number;
  rpmRatio: number;
  health: number;
  headlightsOn: boolean;
  braking: boolean;
  chunkKey: string;
}

export interface IWorldState {
  tick: number;
  serverTimeMs: number;
  timeOfDayHours: number;
  weather: 'clear' | 'haze' | 'overcast' | 'sunset';
  players: Record<string, IPlayerState>;
  vehicles: Record<string, IVehicleState>;
}

export interface IGameEvent<TPayload = unknown> {
  eventId: string;
  type:
    | 'player_joined'
    | 'player_left'
    | 'vehicle_entered'
    | 'vehicle_exited'
    | 'damage_dealt'
    | 'wanted_changed'
    | 'mission_updated'
    | 'system_notice';
  timestampMs: number;
  sourceId?: string;
  payload: TPayload;
}

export interface IGameNetwork {
  readonly mode: NetworkMode;
  readonly isConnected: boolean;
  readonly localPlayerId: string;

  connect(options?: { endpoint?: string; roomId?: string }): Promise<void>;
  disconnect(): Promise<void>;
  sendInput(input: IPlayerInput): void;
  sendEvent<TPayload>(event: IGameEvent<TPayload>): void;

  onStateUpdate(listener: (state: IWorldState) => void): () => void;
  onGameEvent(listener: (event: IGameEvent) => void): () => void;
  onConnectionChange(listener: (connected: boolean) => void): () => void;
}
```

In single-player mode (Phases 1–12), `LocalLoopbackNetwork` implements `IGameNetwork` synchronously in-process with zero WebSocket dependency and zero network overhead.

---

## 9. Cross-References

- ADR on choosing Colyseus for future multiplayer: [24_ARCHITECTURE_DECISIONS.md](./24_ARCHITECTURE_DECISIONS.md)
- Canonical interfaces: [25_API_AND_INTERFACE_CONTRACTS.md](./25_API_AND_INTERFACE_CONTRACTS.md)
- Phase 11 preparation blueprint: [PHASE_11_MULTIPLAYER_PREPARATION.md](./phases/PHASE_11_MULTIPLAYER_PREPARATION.md)
- Security & anti-cheat boundaries: [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md)
