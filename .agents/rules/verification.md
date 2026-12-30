---
trigger: always_on
description: Required verification commands before claiming code changes are complete.
---

## Verification

- After code edits, run `npm run verify` (`typecheck && lint && test && build`).
- Zero ESLint warnings allowed (`eslint . --max-warnings=0`).
- Run `npm run test:e2e` for rendering, WebGL, HUD, or input changes.
- Use Chrome DevTools MCP to inspect console/shader errors, FPS, and heap/GPU leaks when profiling WebGL scenes.
