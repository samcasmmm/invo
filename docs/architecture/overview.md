# Architecture overview

## Stack
| Layer | Choice |
| --- | --- |
| Framework | Next.js **16.4** (App Router) — *not* the Next.js in most training data; read `node_modules/next/dist/docs/` first |
| UI runtime | React **19.3** |
| Styling | Tailwind CSS **v4** (CSS-first config in `src/app/globals.css`, loaded via `@tailwindcss/turbopack`) |
| Components | shadcn/ui (copied into `src/components/ui`) — see [ADR 0002](../decisions/0002-shadcn-ui.md) |
| Persistence | IndexedDB via **Dexie** + `dexie-react-hooks` — see [ADR 0001](../decisions/0001-local-first-indexeddb.md) |
| Package manager | **Bun** (`bun.lock`) |
| Language | TypeScript, strict |

Enabled Next config flags (`next.config.ts`): `cacheComponents`, `partialPrefetching`, `experimental.agentFeedback`.

## The one big idea: the server renders the shell, the browser owns the data

IndexedDB exists only in the browser. So:

```
Server (build / request)                Browser
────────────────────────                ─────────────────────────────
layout.tsx, page.tsx  (Server Comps)    hydrate shell
  static chrome: nav, headings,   ──►   <InvoiceList/> ('use client')
  empty states, <Suspense>                useLiveQuery(() => db.invoices…)
                                          → skeleton until first result
                                          → live-updates on every write
```

- **Server Components** render the static app shell: layout, navigation, page titles, skeletons. They **never** read invoice data.
- **Client Components** (`'use client'`) read and write IndexedDB through the data layer in `src/lib/db/`.
- **No Server Actions, no Route Handlers for app data.** Mutations are plain async functions called from event handlers / form `action`s on the client.
- With `cacheComponents` + `partialPrefetching`, the static shell is prerendered and prefetched by `<Link>` — navigation feels instant and the shell works offline once cached.

### Rules that follow from this
1. Never touch `window`, `indexedDB`, `localStorage`, or `navigator` at module top level in a file that a Server Component imports. Keep `src/lib/db/**` imported only from `'use client'` modules.
2. Client hooks that read URL data (`useParams`, `useSearchParams`) on dynamic routes **must sit inside `<Suspense>`** — with `cacheComponents` the build fails otherwise (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-params.md`).
3. Anything formatted from data (dates, currency) renders on the client only, so no hydration mismatch. Don't format user data on the server.
4. `useLiveQuery` returns `undefined` while loading — always render a skeleton for `undefined`, and a real empty state for `[]`.

## Directory layout

```
src/
  app/                     # routes only: layout.tsx, page.tsx, loading.tsx, error.tsx
    (app)/                 # route group for the main app chrome (sidebar/nav)
      invoices/ clients/ settings/ …
  components/
    ui/                    # shadcn/ui generated components — edit sparingly
    layout/                # app shell pieces (sidebar, header, page-header)
  features/
    invoices/              # components/, hooks/, schema.ts, actions.ts
    clients/
    settings/
  lib/
    db/                    # Dexie instance, schema/versions, repositories
    money.ts               # minor-unit helpers + Intl formatting
    invoice-math.ts        # pure totals calculation (unit-tested)
    dates.ts               # calendar-date helpers
    utils.ts               # cn() etc. (shadcn)
```

`features/*` owns domain UI and logic; `app/*` composes features into routes and stays thin.

## Relevant bundled Next.js guides
- `02-guides/single-page-applications.md` — client-heavy patterns in the App Router
- `02-guides/server-and-client-boundary.md`
- `02-guides/preventing-flash-before-hydration.md` — theme / persisted UI state
- `02-guides/offline-support.md` — `experimental.useOffline`, if we adopt it
- `03-api-reference/05-config/01-next-config-js/cacheComponents.md`
