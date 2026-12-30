---
trigger: always_on
description: Memory, allocation, disposal, and asset conventions for Three.js, React Three Fiber, and Rapier 3D.
---

## Three.js & Rapier 3D Hygiene

- Avoid object, array, and vector allocations inside the 60 Hz physics tick or render loop; reuse scratch refs and object pools.
- Dispose Three.js geometries, materials, textures, and GPU resources on unmount and chunk unload.
- Unregister and remove Rapier bodies and colliders when chunks unload (`unregisterChunkColliders`, `removeBody`).
- Handle WebGL context loss and restoration (`notifyContextLost`, `notifyContextRestored`) without crashing the loop.
- Use shared palette atlas (`atlas_solara_palette_v1.png`) and `InstancedMesh` / static batching per `docs/16_ASSET_PIPELINE.md`.
- Consult Context7 MCP (`resolve-library-id`, `query-docs`) before writing non-trivial APIs for `three` 0.188, `@react-three/fiber` 9, `@react-three/drei` 10, or `@dimforge/rapier3d-compat` 0.21.
