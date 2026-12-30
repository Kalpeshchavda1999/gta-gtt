# Agent Instructions

## graphify

This project maintains a knowledge graph at `graphify-out/` (`graph.json`, `GRAPH_REPORT.md`, `graph.html`).

### Querying
- Before raw file search or grep on architecture, docs, or codebase questions, query `graphify-out/graph.json` first.
- Use graphify MCP tools when available: `query_graph`, `get_node`, `get_section`, `get_neighbors`, `get_community`, `god_nodes`, `graph_stats`, `shortest_path`, `affected`, `import_cycles`.
- Use CLI for terse `file:line` lookups: `graphify def NAME`, `graphify callers NAME`, `graphify callees NAME`, `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, `graphify outline FILE`.
- Use `graphify section "<heading>"` or MCP `get_section` for Markdown headings instead of opening whole `.md` files.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture reviews or when targeted graph queries lack context.

### Updating
- After modifying code files, run `graphify update .` (AST-only, no API cost) to keep the graph current.
- After modifying Markdown docs or adding non-code files, run `/graphify . --update` to re-extract semantic nodes and edges.
- Git hooks (`post-commit`, `post-checkout`, `post-merge`, `post-rewrite`) auto-update code nodes on git operations when installed via `graphify hook install`.
