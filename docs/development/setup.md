# Development setup

## Requirements
- Bun **1.3+** (`packageManager` pins `bun@1.3.14`)
- A Chromium or Firefox browser (IndexedDB + DevTools → Application → IndexedDB to inspect data)

## Commands
| Task | Command |
| --- | --- |
| Install deps | `bun install` |
| Dev server | `bun dev` → http://localhost:3000 |
| Production build | `bun run build` |
| Serve build | `bun start` |
| Lint | `bun run lint` |
| Unit + migration tests | `bun run test` (watch: `bun run test:watch`) |
| Add shadcn component | `bunx --bun shadcn@latest add <component>` |
| Restore agent skills | `npx skills experimental_install` |

> `next dev` (re)writes the managed block at the top of `AGENTS.md`. That's expected — commit it.

## Inspecting / resetting local data
- DevTools → Application → Storage → IndexedDB → `invo`.
- To reset: DevTools → Application → Storage → **Clear site data** (this deletes all invoices — export first).

## Catching hydration bugs early
Server and browser locales differ in production. Occasionally run with a mismatched locale:

```bash
TZ=UTC LANG=ja_JP.UTF-8 bun dev
```

## Before opening a PR
1. `bun run lint` and `bun run build` pass (the build catches `cacheComponents` Suspense violations).
2. Loading / empty / data states checked for any screen you touched.
3. Docs updated if a rule changed.
