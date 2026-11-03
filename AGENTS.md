<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Invo — agent guide

Local-first business document suite (multiple businesses; billing + payroll). **All data lives in the browser (IndexedDB via Dexie). No backend, no auth.**

## Read first
- [docs/README.md](docs/README.md) — doc map
- [docs/architecture/overview.md](docs/architecture/overview.md) — server renders the shell, browser owns the data
- [docs/architecture/data-model.md](docs/architecture/data-model.md) — entities, money, dates, invariants
- [docs/architecture/conventions.md](docs/architecture/conventions.md) — folders, naming, components, forms
- [docs/development/skills.md](docs/development/skills.md) — which installed skill to use when
- [DESIGN.md](DESIGN.md) — approved visual direction (Stripe × Bloom, white). Don't restyle without asking.
- [docs/specs/v2-suite.md](docs/specs/v2-suite.md) — plan of record (businesses, billing types, payroll, next phases)

## Hard rules
1. Never read app data in Server Components, Server Actions, or Route Handlers — use `src/lib/db/` from `'use client'` code only.
2. Every query is scoped to the active business; new tables need a `businessId`.
3. Money is integer minor units; percentages are basis points. Convert only via `src/lib/core/money.ts`.
4. `useParams` / `useSearchParams` / `usePathname` on dynamic routes go inside `<Suspense>` (`cacheComponents` is on). Visited routes stay mounted but hidden (React Activity), so browser tests target visible elements.
5. Every data view handles loading (`undefined`), empty (`[]`), and data states.
6. Schema changes add a new `db.version(n)` with an upgrade and a test in `src/lib/db/migration.test.ts`; never edit a shipped version.
7. New billing document types are a config entry in `src/lib/billing/doc-types.ts`, not new screens.
8. Use Bun (`bun dev`, `bun run build`, `bun run test`, `bunx --bun shadcn@latest add …`).
9. Update the relevant doc and the roadmap status in the same change.
