---
trigger: always_on
description: Consult the graphify knowledge graph at graphify-out/ for codebase and architecture questions.
---

## graphify

This project has a graphify knowledge graph at `graphify-out/`.

Rules:
- For codebase, docs, or architecture questions, when `graphify-out/graph.json` exists, use the graph first.
- Prefer graphify MCP tools (`query_graph`, `get_node`, `get_section`, `get_neighbors`, `get_community`, `god_nodes`, `graph_stats`, `shortest_path`, `affected`, `import_cycles`) before raw file search or grep.
- For precise structural CLI lookups, run terse `file:line` commands: `graphify def NAME`, `graphify callers NAME`, `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with `rg`.
- For broad questions about how a feature spans files, run `graphify query "<question>"` (CLI) or `query_graph` (MCP). Use `graphify path "<A>" "<B>"` / `shortest_path` for relationships and `graphify explain "<concept>"` / `get_node` for focused concepts. For Markdown sections, use `graphify section "<heading>"` / `get_section` instead of opening the whole `.md`.
- If `graphify-out/wiki/index.md` exists, navigate it instead of reading raw files.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost).
- After modifying docs or adding non-code architecture files, run `/graphify . --update` to refresh semantic nodes and edges.
