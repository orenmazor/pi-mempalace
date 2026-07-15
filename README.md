# pi-mempalace

A simple, configurable memory extension for the [pi coding agent](https://github.com/badlogic/pi-mono).

## Why this exists

There's already a `pi-mempalace` with semantic search, embeddings, a vector index, and a
knowledge graph. This is a deliberately smaller sibling: no native dependencies (no
`better-sqlite3`, no `sqlite-vec`, no embedding model download), no database — just an
append-only JSONL file and keyword search. If you need semantic recall across thousands of
memories, use the other one. If you want a memory tool that installs in one second, stores
data in a format you can `cat` and `grep`, and has exactly one knob that matters, use this one.

## Install

```bash
pi install git:github.com/orenmazor/pi-mempalace
```

**Zero installed dependencies, verified — not just a claim.** `@earendil-works/pi-coding-agent`
is imported only as `import type` (a compile-time-only construct pi's TypeScript loader,
[jiti](https://github.com/unjs/jiti), erases entirely — nothing to resolve at runtime), so it's
listed as a `devDependency` purely for local editor type-checking; `pi install`'s production
install (`npm install --omit=dev`) never touches it. Tool parameter schemas are hand-written
JSON Schema objects instead of built with `typebox`'s `Type.Object()` — pi's tool-calling only
needs a JSON-Schema-shaped plain object at runtime, so the builder library isn't needed either.
The result: `pi install` creates no `node_modules` directory at all for this package.

## Configuration

Storage location, in order of precedence:

1. `MEMPALACE_DIR` environment variable
2. `~/.mempalace` (default)

Everything else lives in `<storage dir>/config.json`:

```json
{
  "defaultProject": "my-project",
  "defaultLimit": 5
}
```

| Key | Default | Meaning |
|---|---|---|
| `defaultProject` | `null` | Used when `memory_save` isn't given an explicit `project`. |
| `defaultLimit` | `5` | Max results for `memory_search`/`memory_recall` when the caller doesn't specify one. |

Missing or malformed config falls back to defaults silently — memory is a nice-to-have, not
something that should ever break a session.

## Data

`<storage dir>/memories.jsonl` — one JSON object per line:

```json
{"id":"...","content":"...","project":"...","topic":"...","importance":0.5,"createdAt":"..."}
```

Human-readable, append-only, `grep`-able, and trivially portable — copy the file, back it up,
diff it, whatever. No migrations, no schema versioning, because there's no schema to version.

## Tools

- `memory_save(content, project?, topic?, importance?)` — save a memory
- `memory_search(query, project?, topic?, limit?)` — keyword search (substring match, scored by term overlap)
- `memory_recall(project?, topic?, limit?)` — browse recent memories without a query
- `memory_delete(id)` — remove a memory by id
- `memory_status()` — count, storage path/size, active config

## What's deliberately not here

No semantic/embedding search, no cross-project knowledge graph, no diary, no auto-capture.
These are real, useful features in the fuller `pi-mempalace` — they're just not YAGNI here.
If keyword search over a flat file stops being enough, that's the signal to reach for the
bigger tool, not to grow this one to match it.

## Development

```
src/
├── index.ts    # extension entry point, registers the tools
├── config.ts   # config file + env var resolution
├── store.ts    # the JSONL read/write/search logic
└── schema.ts   # hand-rolled JSON Schema helper (no typebox)
```

No build step — pi loads TypeScript directly via [jiti](https://github.com/unjs/jiti).
