# Solara Bay

Localhost-first, single-player, low-poly open-world browser game built with Next.js (static export), React Three Fiber, Three.js, and Rapier 3D WASM.

## Prerequisites

- Node.js `>= 20.x` (tested on Node 24)
- npm `>= 10.x`

## Local Setup & Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000` in a modern desktop browser with WebGL2 and WebAssembly enabled.

## Static Production Build (Localhost)

```bash
npm run build
npm run start
```

Serves the static `out/` export strictly on `http://127.0.0.1:3000`.

## Quality Gates & Tests

```bash
npm run typecheck      # Strict TypeScript check (tsc --noEmit)
npm run lint           # ESLint + architectural import boundaries
npm run test           # Vitest unit + headless integration tests
npm run test:coverage  # Vitest V8 coverage report
npm run test:e2e       # Playwright Chromium WebGL smoke test (against out/)
npm run verify         # typecheck + lint + test + build
```
