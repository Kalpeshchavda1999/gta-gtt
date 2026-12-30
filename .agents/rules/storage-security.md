---
trigger: always_on
description: Local-only storage schemas, cookie restrictions, and save import safety.
---

## Storage & Security

- Keep cookies limited to small preferences (`sb_settings_v1`, `CookieSettingsV1`).
- Store persistent game saves in IndexedDB (`SaveGameDataV1`) behind `IStorageService`.
- Compute and verify SHA-256 checksums for save integrity.
- Sanitize and schema-validate imported JSON before writing to IndexedDB.
- Maintain zero-cloud local execution: no telemetry calls, no external auth, no hidden network dependencies.
