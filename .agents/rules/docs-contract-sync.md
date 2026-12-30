---
trigger: always_on
description: Keep interface contracts, ADRs, and graphify knowledge graph synchronized with code changes.
---

## Docs & Contract Sync

- When changing types or interfaces in `src/types/`, update `docs/25_API_AND_INTERFACE_CONTRACTS.md`.
- When making or revising architectural choices, record an ADR in `docs/24_ARCHITECTURE_DECISIONS.md`.
- After modifying code files, run `graphify update .` (AST-only, no API cost).
- After modifying Markdown docs, run `/graphify . --update` to refresh semantic nodes and edges.
