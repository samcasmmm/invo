<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Invo — agent guide

Local-first invoicing app. **All data lives in the browser (IndexedDB via Dexie). No backend, no auth.**

## Read first
- [docs/README.md](docs/README.md) — doc map
- [docs/architecture/overview.md](docs/architecture/overview.md) — server renders the shell, browser owns the data
- [docs/architecture/data-model.md](docs/architecture/data-model.md) — entities, money, dates, invariants
- [docs/architecture/conventions.md](docs/architecture/conventions.md) — folders, naming, components, forms
- [docs/development/skills.md](docs/development/skills.md) — which installed skill to use when

## Hard rules
1. Never read app data in Server Components, Server Actions, or Route Handlers — use `src/lib/db/` from `'use client'` code only.
2. Money is integer minor units; percentages are basis points. Convert only via `src/lib/money.ts`.
3. `useParams` / `useSearchParams` on dynamic routes go inside `<Suspense>` (`cacheComponents` is on).
4. Every data view handles loading (`undefined`), empty (`[]`), and data states.
5. Schema changes add a new `db.version(n)`; never edit a shipped version.
6. Use Bun (`bun dev`, `bun run build`, `bunx --bun shadcn@latest add …`).
7. Update the relevant doc and the roadmap status in the same change.
