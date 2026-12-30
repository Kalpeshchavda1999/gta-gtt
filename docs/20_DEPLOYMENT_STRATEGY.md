# 20 — Deployment Strategy

**Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
**Scope:** Static export deployment (`output: "export"`), localhost & free static hosting compatibility, browser requirements, headers, asset serving, and zero-cloud rules  
**Status:** Blueprint (Documentation Only — Static Client-Side Build, NO Database, Future-Only Multiplayer)

---

## 1. Static Deployment Philosophy

*Solara Bay* is designed as a **100% client-side, zero-database, static-export** Next.js application (`output: "export"`). All gameplay, physics, AI, asset loading, and save persistence execute in the user's browser. There is no backend API server, no SSR runtime, and no database.

The static `out/` bundle runs identically:
1. Locally on `127.0.0.1:3000` (offline / airplane mode).
2. On free static hosts (**Cloudflare Pages**, **Vercel**, **GitHub Pages**, **Netlify**).

```mermaid
flowchart LR
    BUILD["next build (output: export)"] --> OUT["Static Bundle (out/)"]
    OUT --> LOCAL["Local Static Server (127.0.0.1:3000)"]
    OUT --> STATIC["Static Host (Cloudflare Pages / Vercel / GitHub Pages / Netlify)"]
    LOCAL -->|"HTML / JS / CSS / WASM / GLB"| BROWSER["Desktop Browser (WebGL2 + WASM)"]
    STATIC -->|"HTML / JS / CSS / WASM / GLB"| BROWSER
    BROWSER -->|"Settings (< 4 KB)"| COOKIES["Cookies"]
    BROWSER -->|"Simple UI Prefs"| LS["localStorage"]
    BROWSER -->|"Save Slots & World State"| IDB["IndexedDB"]
```

### Related Documents
- [01_REQUIREMENTS.md](./01_REQUIREMENTS.md) — Target desktop browser matrix and offline/local constraints.
- [03_TECHNOLOGY_STACK.md](./03_TECHNOLOGY_STACK.md) — Next.js App Router and static/WASM asset stack.
- [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) — Local-only persistence layers.
- [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md) — Future-only Colyseus design (out of scope for Phases 1–12).
- [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md) — GLB/GLTF, textures, and compression options.
- [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md) — Localhost CSP, cookie flags, and import sanitization.

---

## 2. Development vs. Static Production Build Modes

| Mode | Command Intent | Binding / Target | When to Use | Characteristics |
| --- | --- | --- | --- | --- |
| **Development** | `next dev -H 127.0.0.1 -p 3000` | `127.0.0.1:3000` | Active coding, asset iteration | Fast Refresh/HMR, source maps, React Strict Mode checks, debug wireframes enabled. Lower FPS due to dev overhead. |
| **Static Production (Canonical)** | `next build` (`output: "export"`) -> serve `out/` (`npx serve out -l 127.0.0.1:3000`) | `127.0.0.1:3000` or static host | Gameplay testing, Playwright E2E, FPS profiling, phase sign-off, free static deploy | Pure static HTML/JS/CSS/WASM/GLB in `out/`. Zero Node runtime required at play time. Minified, tree-shaken, production React mode. |
| **Subpath Static Export (GitHub Pages)** | `NEXT_PUBLIC_BASE_PATH=/<repo> next build` | `https://<user>.github.io/<repo>/` | GitHub Pages without custom domain | Sets `basePath` / `assetPrefix` and prefixes every `.glb`, texture, manifest, and `.wasm` fetch. No custom HTTP headers supported. |

> **Canonical Decision (`OQ-01` Resolved):** Target **Next.js static export (`output: "export"`, `images: { unoptimized: true }`)** from Phase 1. Avoid Server Actions, API routes, dynamic SSR, and Node-only runtime APIs. Local verification serves `out/` over `127.0.0.1:3000`.

### Static Host Compatibility Matrix

| Host | Free Tier Fit | Custom Headers (`CSP`, `COOP`/`COEP`) | `basePath` Needed? | Notes |
| --- | --- | --- | --- | --- |
| **Local (`npx serve out`)** | Unlimited | Optional (via server config) | No | Primary offline/dev verification target |
| **Cloudflare Pages** | High bandwidth, fast CDN | Yes (`public/_headers`) | No | Best free static fit for GLB + WASM assets |
| **Vercel (Hobby)** | Easy Next.js deploy | Yes (`vercel.json` or config) | No | Personal/non-commercial free tier; no long-lived WebSockets |
| **GitHub Pages** | Simple for public repos | No | Yes (unless custom domain) | Single-threaded Rapier WASM only (no `SharedArrayBuffer`); 100 MB per-file cap |
| **Netlify (Free)** | Good | Yes (`public/_headers`) | No | Watch monthly bandwidth cap with heavy assets |

---

## 3. Prerequisites & Local Environment

| Requirement | Target Baseline | Notes |
| --- | --- | --- |
| Operating System | Windows 10/11, macOS 13+, or modern Linux (Ubuntu 22.04+) | Must have hardware-accelerated GPU drivers for 60 FPS desktop gameplay |
| Node.js | Current LTS (`>= 20.x`, recommended `20 LTS` or `22 LTS`) | Required for Next.js build/dev, Vitest, and Playwright |
| Package Manager | `npm >= 10.x` (ships with Node LTS) | Lockfile (`package-lock.json`) committed in Phase 1 for deterministic local installs |
| Disk Space | `>= 2 GB` free | Accommodates `node_modules`, Playwright browser binary, `.next` build cache, and local GLB/texture assets |
| Hardware (Target 60 FPS @ 1080p) | Quad-core CPU, `>= 8 GB` RAM, dedicated or modern integrated GPU supporting WebGL2 | Aligned with [17_PERFORMANCE_OPTIMIZATION.md](./17_PERFORMANCE_OPTIMIZATION.md) |

---

## 4. Browser Requirements

*Solara Bay* targets **desktop Chromium-based browsers first**, with modern Firefox and Safari as secondary compatibility targets (see [01_REQUIREMENTS.md](./01_REQUIREMENTS.md)).

| Capability | Required? | Purpose | Fallback / Handling if Missing |
| --- | --- | --- | --- |
| **WebGL 2.0** | Mandatory | Three.js / React Three Fiber 3D rendering, instancing, shadows | Render clear unsupported-browser screen before booting `GameEngine` |
| **WebAssembly (WASM)** | Mandatory | Rapier 3D physics engine | Fatal boot guard with actionable message |
| **IndexedDB** | Strongly Recommended | Save slots, world state, progression, inventory | Playable in-memory session with non-blocking warning toast |
| **Cookies & `localStorage`** | Optional | Small graphics/audio/controls settings & UI prefs | In-memory defaults applied for the current session |
| **Pointer Lock API** | Recommended | Third-person mouse camera look | Click-and-drag fallback camera orbit |
| **Fullscreen API** | Optional | Borderless desktop play | Standard viewport fill |
| **Web Audio API** | Optional | SFX, vehicle engines, ambience | Silent mode if blocked or unavailable |
| **ES2022+ / `OffscreenCanvas`** | ES2022 Mandatory / `OffscreenCanvas` Optional | Modern JS runtime; optional future worker optimizations | Single-threaded main-thread rendering works natively |

### Desktop Browser Matrix
| Browser | Support Level | Notes |
| --- | --- | --- |
| Chrome / Edge (latest 2 major) | Tier 1 (Primary) | Primary Playwright & performance benchmark target |
| Firefox (latest 2 major) | Tier 2 (Supported) | Verified manually at milestone gates M1–M4 |
| Safari Desktop (latest 2 major) | Tier 2 (Best-effort) | Watch for WebGL2 shadow precision & Pointer Lock quirks |
| Mobile Browsers | Out of Scope | Touch controls and mobile GPU budgets are non-goals for v1 |

---

## 5. HTTP Headers: Security, WASM, & Optional COOP/COEP

Because `output: "export"` emits static files, Next.js `headers()` in `next.config` does **not** run in production. Configure headers on the static host (e.g., `public/_headers` for Cloudflare Pages/Netlify, `vercel.json` for Vercel, or local server config). On GitHub Pages, custom HTTP headers are unavailable. Keep CSP rules aligned with [18_SECURITY_AND_DATA_INTEGRITY.md](./18_SECURITY_AND_DATA_INTEGRITY.md).

### Baseline Headers (Phases 1–12)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `X-Frame-Options: DENY`
- `Content-Security-Policy` restricting `default-src 'self'`, `connect-src 'self'`, `img-src 'self' data: blob:`, `script-src 'self' 'wasm-unsafe-eval'` (required for WebAssembly compilation in strict CSP), and `style-src 'self' 'unsafe-inline'` (if required by Tailwind/Next runtime style injection).

### `COOP` / `COEP` Headers (Conditional — Only If `SharedArrayBuffer` Is Adopted)
Standard single-threaded Rapier 3D WASM running on the main thread or in a standard Web Worker via `postMessage` does **NOT** require `SharedArrayBuffer` or cross-origin isolation.

Enable the headers below **only if** a later optimization (e.g., Phase 12 evaluation or post-v1 threaded physics) explicitly adopts `SharedArrayBuffer` / WASM pthreads:

| Header | Value | Effect / Caveat |
| --- | --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context group |
| `Cross-Origin-Embedder-Policy` | `require-corp` | Required alongside COOP for `SharedArrayBuffer`; blocks any non-CORP cross-origin resource (harmless in zero-cloud localhost mode) |

---

## 6. Asset Serving & Local Caching Strategy

All game assets live under `public/assets/` (see [04_PROJECT_STRUCTURE.md](./04_PROJECT_STRUCTURE.md) and [16_ASSET_PIPELINE.md](./16_ASSET_PIPELINE.md)) and are served directly by Next.js on localhost.

| Asset Type | Location / Extension | Required MIME Type | Recommended `Cache-Control` (Local Prod) | Notes |
| --- | --- | --- | --- | --- |
| 3D Models | `public/assets/models/**/*.glb` | `model/gltf-binary` | `public, max-age=86400, must-revalidate` (or `immutable` when filename is content-hashed/versioned) | Ensure versioned filenames or manifest hashes avoid stale geometry after Blender re-exports |
| GLTF JSON | `public/assets/models/**/*.gltf` | `model/gltf+json` | `no-cache` | Prefer binary `.glb` for fewer HTTP requests and smaller payloads |
| Textures / Atlases | `public/assets/textures/**/*.{png,webp,ktx2}` | `image/png`, `image/webp`, `image/ktx2` | `public, max-age=86400, must-revalidate` | Use KTX2/Basis only if decoder WASM is bundled locally (never fetched from a CDN) |
| Audio | `public/assets/audio/**/*.{ogg,mp3,wav}` | `audio/ogg`, `audio/mpeg`, `audio/wav` | `public, max-age=86400` | Lazy-load non-critical SFX and ambience |
| Physics WASM | Bundled via Next.js (`_next/static/media/*.wasm` or `public/wasm/*.wasm`) | `application/wasm` | `public, max-age=31536000, immutable` (hashed) | Wrong MIME type breaks `WebAssembly.instantiateStreaming` |
| Data / Manifests | `public/assets/manifests/*.json`, `public/assets/missions/*.json` | `application/json` | `no-cache` | Always revalidate so edited mission/world definitions take effect on reload |
| Next.js Hashed Bundles | `/_next/static/**` | Handled by Next.js | `public, max-age=31536000, immutable` | Built-in Next.js default |

> **Localhost Caching Pitfall:** During active asset iteration in dev mode, browser HTTP caching can serve stale `.glb` files. Use `?v=<manifestVersion>` query strings or `no-cache` headers in development so updated Blender exports appear immediately.

---

## 7. Zero-Cloud Verification Checklist

Run this checklist at every milestone gate (M1–M4) to confirm *Solara Bay* honors its strict zero-cloud, zero-database constraint:

- [ ] **Localhost Binding:** Production server is started bound to `127.0.0.1:3000` (not exposed on `0.0.0.0` by default).
- [ ] **Zero Outbound Network Requests:** Browser DevTools Network tab (and Playwright `zero-cloud.spec.ts`) confirms **0 requests** to external hosts during boot, gameplay, save, and reload.
- [ ] **No External CDNs:** Fonts, Draco/Meshopt decoders, KTX2 transcoders, WASM binaries, textures, and icons are all bundled locally — zero Google Fonts CDN, unpkg, jsDelivr, or CDN imports.
- [ ] **No Analytics / Telemetry:** Zero third-party tracking scripts, error-reporting SaaS SDKs, or beacon calls.
- [ ] **No Database Connections:** Zero SQL/NoSQL drivers, ORMs, Prisma schemas, Docker databases, or backend API routes exist.
- [ ] **Offline Airplane-Mode Smoke:** With internet disabled on the host machine, serving `out/` on `127.0.0.1:3000` launches, loads Solara Bay, plays smoothly, saves to IndexedDB, and restores after page reload.
- [ ] **No Secrets Required:** Application boots with zero `.env` files, API keys, or cloud credentials.

---

## 8. Future Optional Self-Hosted Colyseus Deployment (FUTURE-ONLY)

> [!WARNING]
> **FUTURE-ONLY — OUT OF SCOPE FOR PHASES 1–12.**  
> *Solara Bay* Phases 1–12 implement **zero live multiplayer, zero WebSocket servers, and zero cloud hosting**. The notes below exist solely so future post-v1 work aligns with the contracts in [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md).

When (and only if) a post-v1 multiplayer milestone is approved:
1. **Separate Server Process:** Deploy a dedicated Node.js Colyseus server (e.g., `server/` or sibling repo) running headless simulation and `Schema` state sync — never embed authoritative WebSocket rooms inside Next.js serverless routes.
2. **Transport:** `ws://127.0.0.1:2567` for local LAN/localhost testing; `wss://` behind a TLS-terminating reverse proxy (e.g., Caddy or Nginx) for any future self-hosted deployment.
3. **Adapter Swap:** Swap the client's `IGameNetwork` implementation from `LocalLoopbackNetwork` to a future `ColyseusNetworkAdapter` using an explicit client-side feature flag; single-player offline mode must remain 100% functional without any server running.
4. **CSP Update:** Only then expand `connect-src` in CSP to permit the configured self-hosted `ws://` / `wss://` origin.
5. **Resource Sizing:** Keep chunk-based Area of Interest (AOI) filtering enabled so each room only syncs nearby player/vehicle/world state deltas.
