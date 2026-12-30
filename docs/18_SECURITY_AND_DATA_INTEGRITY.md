# 18 — Security and Data Integrity

> **Document Status:** Architecture Blueprint — Implementation-Ready  
> **Project:** *Solara Bay* (Original Low-Poly Open-World Browser Game)  
> **Related Docs:** [01_REQUIREMENTS.md](./01_REQUIREMENTS.md) · [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md) · [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md) · [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md) · [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md)

---

## 1. Local-Only Threat Model

*Solara Bay* v1 runs **strictly on `localhost` in a single-player browser sandbox** with no cloud backend, no user accounts, no database, and no payment processing. Consequently, the security model focuses on **browser hygiene, accidental/malicious save-file corruption, XSS prevention, and safe future-proofing** rather than remote server exploitation.

| Asset / Surface | Primary Threats | Severity (v1) |
| :--- | :--- | :---: |
| **IndexedDB Save Data** | Accidental corruption, partial write, browser eviction, manual tampering via DevTools | Medium |
| **Imported Save JSON Files** | Malformed JSON, oversized file DoS, prototype pollution (`__proto__`), NaN/out-of-bounds physics crash, XSS via string fields (slot label) | High |
| **Cookies (`sb_settings_v1`)** | Malformed values, oversized cookie bloat, cross-site access | Low |
| **WebGL / React DOM** | Reflected/stored XSS via untrusted strings rendered with unsafe HTML injection | Medium |
| **npm Dependencies** | Supply-chain vulnerabilities or outdated packages | Medium |
| **Future Colyseus Server (Post-v1)** | Speed/teleport hacks, packet flooding, forged economy events, unauthorized room joins | High (Future) |

---

## 2. Save Integrity Checksums (Corruption Detection vs. Authority)

Every `SaveGameEnvelope` in IndexedDB includes a `checksum` field computed with the browser's built-in **Web Crypto API (`crypto.subtle.digest('SHA-256', ...)`)** over the canonical JSON serialization of `envelope.data`.

```ts
export async function computeSaveChecksum(data: unknown): Promise<string> {
  const canonical = JSON.stringify(sortObjectKeys(data));
  const bytes = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
```

### Important Distinction: Integrity ≠ Anti-Cheat
- **What SHA-256 guarantees locally:** Detects accidental bit flips, truncated exports, manual edits that forget to recompute the hash, or broken migrations.
- **What it does NOT guarantee:** Because the client controls the browser, a determined single-player user can always edit memory or recompute a SHA-256 checksum locally. That is acceptable for offline single-player (there is no competitive leaderboard).
- **Future Multiplayer:** True tamper resistance comes **only** from server authority (see Section 7 and [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)).

> Note: On insecure `http://127.0.0.1` vs `http://localhost`, Chrome/Firefox treat `http://localhost` as a **Secure Context**, so `crypto.subtle` is available. Provide a deterministic fallback check (FNV-1a / CRC32) only if running on a non-secure local LAN IP in testing.

---

## 3. JSON Import Sanitization & Schema Validation

All imported `.json` save files are treated as **untrusted input**:

1. **File Size Cap:** Reject files `> 2 MB` before reading into memory.
2. **File Type Check:** Accept `.json` / `application/json` (still validate parsed contents, never trust MIME alone).
3. **Safe Parsing:** Parse inside `try/catch` using a reviver function that strips dangerous keys:
   - `__proto__`
   - `constructor`
   - `prototype`
4. **Strict Runtime Schema Validation:**
   - Reject unknown `schemaVersion` values greater than `CURRENT_SAVE_SCHEMA_VERSION`.
   - Reject non-finite numbers (`NaN`, `Infinity`, `-Infinity`) in positions, rotations, health, cash, fuel, or timers.
   - Clamp world coordinates to Solara Bay bounds (`X, Z ∈ [-800, 800]`, `Y ∈ [-10, 200]`) or reject as out-of-bounds.
   - Validate string lengths and allow-lists (e.g., `slot label ≤ 40 chars`, stripped of HTML tags/control chars; `district` in enum).
   - Validate array length caps (`inventory.items ≤ maxSlots`, `vehicles.owned ≤ 50`, `completedIds ≤ 500`).
5. **No Automatic Overwrite:** Import shows a preview summary and asks for confirmation before replacing an existing manual slot (always backing up the prior slot first).

---

## 4. XSS Prevention & CSP Headers for Localhost Next.js

Configure security headers in `next.config.*` during implementation (Phase 1 / Phase 12):

| Header | Recommended Policy (Localhost Production) | Purpose |
| :--- | :--- | :--- |
| **`Content-Security-Policy`** | `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'` | Blocks external script injection and clickjacking while permitting Rapier WASM (`'wasm-unsafe-eval'`) and GLB blob textures |
| **`X-Content-Type-Options`** | `nosniff` | Prevents MIME-type confusion |
| **`Referrer-Policy`** | `no-referrer` | Avoids leaking local paths |
| **`X-Frame-Options`** | `DENY` | Prevents embedding in malicious iframes |

> Note: Next.js dev mode (`next dev`) requires `'unsafe-eval'` for Fast Refresh HMR. Apply the stricter CSP without `'unsafe-eval'` on your static host headers (`public/_headers` / `vercel.json` / local static server) when serving the static `out/` build.

### React Rendering Rules
- **Never** use `dangerouslySetInnerHTML`, `eval()`, `new Function()`, or raw DOM `innerHTML` with save data, mission labels, or toast messages.
- Render all user-editable text (save slot labels, imported filenames) as standard escaped JSX text nodes.

---

## 5. Cookie Flags (`sb_settings_v1`)

| Flag | Value | Rationale |
| :--- | :--- | :--- |
| **`Path`** | `/` | Accessible across all App Router pages |
| **`SameSite`** | `Lax` | Protects against CSRF while remaining compatible with normal navigation |
| **`Max-Age`** | `31536000` (1 year) | Persists graphics/audio/controls settings reliably |
| **`Secure`** | Conditional (`window.location.protocol === 'https:'`) | Set automatically on HTTPS; omitted on plain `http://localhost` so browsers do not drop the cookie |
| **`HttpOnly`** | **Omitted (false)** | Intentionally client-readable so `StorageService` and `SettingsStore` can update preferences synchronously without a backend API route |

> Because `sb_settings_v1` stores only non-sensitive graphics/audio/controls flags (no tokens, no PII, no credentials), omitting `HttpOnly` is both safe and necessary for zero-backend local operation.

---

## 6. Dependency Hygiene

- Pin major/minor versions via lockfile (`package-lock.json` committed once Phase 1 initializes).
- Run `npm audit --omit=dev` before every milestone gate.
- Keep dependency surface minimal: no unnecessary analytics SDKs, telemetry beacons, or remote CDN scripts (all fonts, icons, GLBs, and WASM served locally from `public/`).
- Verify zero outbound network requests during gameplay via Chrome DevTools Network tab (offline verification checklist in [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md)).

---

## 7. Future Multiplayer Anti-Cheat Boundaries (Post-v1 Only)

When a future Colyseus server is introduced (see [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)), enforce these non-negotiable server boundaries:

| Boundary | Rule |
| :--- | :--- |
| **Server Authority** | Never accept client-submitted position, health, cash, XP, inventory, or mission completion states—only `IPlayerInput` commands |
| **Input Validation** | Clamp movement axes to `[-1, 1]`, reject `NaN`/`Infinity`, verify action cooldowns (jump, enter/exit vehicle) |
| **Rate Limiting** | Token-bucket cap at `≤ 65` input packets/sec and `≤ 10` discrete event messages/sec per client |
| **AOI Scoping** | Only replicate entities within the client's `3×3` chunk Area of Interest |
| **Secure Transport** | Production remote servers must use `wss://` (TLS) and authenticated session tokens |
| **Audit Logging** | Log impossible state requests, repeated validation failures, and abnormal disconnect patterns server-side |

---

## 8. Cross-References

- Storage schemas, migration & error handling: [13_LOCAL_STORAGE_ARCHITECTURE.md](./13_LOCAL_STORAGE_ARCHITECTURE.md)
- Future multiplayer room & network contracts: [14_MULTIPLAYER_FUTURE_ARCHITECTURE.md](./14_MULTIPLAYER_FUTURE_ARCHITECTURE.md)
- Localhost deployment & zero-cloud checklist: [20_DEPLOYMENT_STRATEGY.md](./20_DEPLOYMENT_STRATEGY.md)
- Phase 10 acceptance criteria: [PHASE_10_LOCAL_SAVE_SYSTEM.md](./phases/PHASE_10_LOCAL_SAVE_SYSTEM.md)
