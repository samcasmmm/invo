# Architecture overview

## Stack
| Layer | Choice |
| --- | --- |
| Framework | Next.js **16.4** (App Router). This is *not* the Next.js in most training data, so read `node_modules/next/dist/docs/` first |
| UI runtime | React **19.3** |
| Styling | Tailwind CSS **v4** (CSS-first tokens in `src/app/globals.css`, via `@tailwindcss/turbopack`). See [DESIGN.md](../../DESIGN.md) |
| Components | shadcn/ui (`radix-nova` style, Radix base) in `src/components/ui`. See [ADR 0002](../decisions/0002-shadcn-ui.md) |
| Persistence | IndexedDB via **Dexie** + `dexie-react-hooks`. See [ADR 0001](../decisions/0001-local-first-indexeddb.md) |
| Forms | react-hook-form + zod |
| Tests | Vitest (+ `fake-indexeddb` for schema migrations) |
| Package manager | **Bun** (`bun.lock`) |

Next config flags (`next.config.ts`): `cacheComponents`, `partialPrefetching`, `experimental.agentFeedback`, plus security headers and v1 → v2 URL redirects.

## The one big idea: the server renders the shell, the browser owns the data

IndexedDB exists only in the browser. So:

```
Server (build / request)                Browser
────────────────────────                ─────────────────────────────
layout.tsx, page.tsx  (Server Comps)    hydrate shell
  static chrome: top bar, headings,──►  <InvoicesView/> ('use client')
  <Suspense> boundaries                   useLiveQuery(() => db.invoices…)
                                          → skeleton until first result
                                          → live-updates on every write
```

- **Server Components** render the static shell: layout, top bar, page titles, skeletons. They **never** read app data.
- **Client Components** read and write IndexedDB through `src/lib/db/`.
- **No Server Actions or Route Handlers for app data.**
- **Workspaces:** every query is scoped to the active business (`getActiveBusiness()` inside the live query, so switching re-renders everything). See [ADR 0004](../decisions/0004-workspaces-and-document-engine.md).

### Rules that follow from this
1. Never touch `window`, `indexedDB`, `localStorage`, or `navigator` at module top level in a file a Server Component imports. Keep `src/lib/db/**` in `'use client'` code.
2. `useParams`, `useSearchParams`, **and `usePathname`** on dynamic routes must sit inside `<Suspense>`, or the build fails under `cacheComponents`. The top nav is wrapped for this reason.
3. Format data (dates, currency) on the client only.
4. `useLiveQuery` returns `undefined` while loading. Render a skeleton for `undefined` and an empty state for `[]`.
5. **Routes are preserved, not unmounted.** Next 16 keeps up to 3 visited routes hidden with React `<Activity>` (`02-guides/preserving-ui-state.md`). Effects clean up on hide (autosave flushes then), state survives. Tests must target *visible* elements.
6. **No static properties on client exports used from server files** (`Foo.Static`). Client references don't carry them; export a separate component instead.

## Routes

| Route | What |
| --- | --- |
| `/` | Home: tool hub for all six categories |
| `/billing?type=&status=&q=` | Billing list: tabs per document type, status filter, search |
| `/billing/[id]` · `/billing/[id]/edit` | Document view (print, template, actions) · inline editor |
| `/payroll?tab=employees` | Payslips and employees |
| `/payroll/payslips/[id]` · `…/edit` | Payslip view · editor |
| `/payroll/salary-calculator` | CTC breakup calculator |
| `/contacts` · `/contacts/[id]` | Clients & vendors of the active business |
| `/settings` | Businesses, active business details, numbering/templates, backup |

Old `/invoices/*` and `/clients/*` URLs redirect permanently.

## Directory layout

```
src/
  app/(app)/                 # thin routes: page.tsx = header + <Suspense> + feature component
  components/
    ui/                      # shadcn/ui — edit sparingly
    layout/                  # top bar, top nav, business switcher, page header
    status.tsx, data-states.tsx
  features/
    invoices/                # billing: list, table, editor, document (3 templates), view, template picker
    payroll/                 # employees, payslip editor/document/view, salary calculator
    clients/                 # contacts list, detail, sheet
    settings/                # business form, businesses panel, backup, sample data
  lib/                       # grouped by domain; tests sit next to the code; no barrel files
    utils.ts                 # cn() — shadcn's alias target (components.json), keep here
    core/                    # money.ts (minor units, amount in words) · dates.ts · errors.ts
    billing/                 # doc-types.ts (per-type rules, templates, numbering kinds) · math.ts · status.ts · summary.ts
    payroll/                 # math.ts (payslip totals, periods) · salary.ts (CTC breakup)
    catalog/                 # tools.ts (Home catalog)
    db/                      # Dexie schema (v1→v2) + repositories: businesses, clients, invoices,
                             #   payroll, backup, seed (sample data); types.ts, payroll-types.ts, defaults.ts
```

`lib/core`, `lib/billing`, and `lib/payroll` are pure TypeScript (no React, no IndexedDB) and can be used anywhere. `lib/db` is browser-only and imported only from `'use client'` code.

## Relevant bundled Next.js guides
- `02-guides/preserving-ui-state.md`: Activity, what survives navigation
- `02-guides/single-page-applications.md` · `02-guides/server-and-client-boundary.md`
- `02-guides/content-security-policy.md`: why we use the no-nonce CSP
- `03-api-reference/04-functions/use-pathname.md` / `use-params.md`: Suspense rules under Cache Components
