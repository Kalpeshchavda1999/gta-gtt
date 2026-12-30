---
trigger: always_on
description: Keep simulation loop, React rendering, Zustand state, and future multiplayer boundaries clean.
---

## Architecture Boundaries

- Keep `GameEngine` fixed 60 Hz simulation outside React render cycles.
- Do not put gameplay logic in React components or `useFrame`.
- Do not write to Zustand every frame; bridge HUD/telemetry snapshots at 10-15 Hz.
- Keep modules decoupled via `EventBus` and interfaces in `src/types/modules.ts` (`IGameModule`, `IRenderingEngine`, `IPhysicsEngine`).
- Keep future multiplayer behind `IGameNetwork` / `LocalLoopbackNetwork` — do not couple gameplay systems to Colyseus or WebSockets.
- Respect `next.config.ts` static export (`output: "export"`): no server actions, no API routes, no backend DB dependencies.
