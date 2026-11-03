# Spec: MVP slice (Milestone 0 + 1)

- Status: Done; superseded in scope by [v2-suite.md](v2-suite.md)
- Date: 2026-11-03
- Roadmap: [Milestone 0 + 1](../product/roadmap.md)

## Goal
A freelancer can set up their business profile, add clients, create an invoice with line items / tax / discount, move it through draft → sent → paid (or void), and print / save it as PDF — all stored locally in IndexedDB. Plus a JSON backup so data isn't trapped in one browser.

## Acceptance criteria
1. **Settings**: business name, email, phone, address, tax ID, default currency, default tax %, payment terms (days), invoice prefix, next number. Persisted; used as defaults for new invoices.
2. **Clients**: list with search; create / edit in a side sheet; archive / restore; client detail shows their invoices and outstanding total. A client with invoices can't be deleted, only archived.
3. **Invoices list**: filter by status (All, Draft, Sent, Overdue, Paid, Void) + text search (number / client). Summary of outstanding and overdue totals. Overdue is derived.
4. **Invoice editor**: client picker, number (unique), issue/due dates (due auto from terms), currency, line items (add / remove / reorder by keyboard-accessible buttons), per-line tax %, discount (% or fixed), notes, terms. Totals update live. Only drafts are editable.
5. **Status flow**: Mark sent (freezes client snapshot) · Mark paid · Void · Revert to draft · Delete (drafts only) · Duplicate. Confirm dialogs on destructive actions; toast on every mutation.
6. **Invoice document**: a paper-like view that prints cleanly on A4/Letter (no app chrome), with a status stamp.
7. **Backup**: export all data to JSON; import with validation and a confirm (replaces current data). Request persistent storage after first save.
8. Every data view has skeleton / empty / data states. Light + dark. Keyboard reachable. `bun run lint`, unit tests, and `bun run build` pass.

## Three-perspective design

### Frontend
- Routes (`src/app/(app)/…`): `/` → redirect `/invoices`; `/invoices`; `/invoices/[id]` (document + actions); `/invoices/[id]/edit`; `/clients`; `/clients/[id]`; `/settings`.
- Pages are Server Components that render the shell + `<Suspense>`; data components are `'use client'` using `useLiveQuery`. Dynamic `[id]` params are passed as a Promise to a client child and unwrapped with `use()` inside `<Suspense>` (required by `cacheComponents`).
- shadcn/ui (Radix base) + sonner + react-hook-form + zod. Icons: lucide (shadcn default).
- Theme: `next-themes` (inline script → no flash), `suppressHydrationWarning` on `<html>`.

### Data ("backend" — in the browser)
- `src/lib/db/` — Dexie `InvoDB` (schema v1 per [data-model](../architecture/data-model.md)), created lazily on the client only.
- Repositories: `settings.ts`, `clients.ts`, `invoices.ts`, `backup.ts`. All writes go through them; multi-table writes use `db.transaction('rw', …)`.
- Invoice number: allocated in the same transaction that increments `settings.nextInvoiceNumber`; uniqueness enforced by the `&number` index and checked on edit.
- Pure logic: `money.ts`, `invoice-math.ts`, `dates.ts` — Vitest unit tests.

### Security (client-only threat model)
| Threat | Control |
| --- | --- |
| XSS via user text (client names, notes) | React escaping only; **no `dangerouslySetInnerHTML` with data**; CSP header |
| Malicious import file | Size cap (10 MB), `JSON.parse` in try/catch, full **zod** validation, unknown keys stripped, confirm before replace, all-or-nothing transaction |
| Logo upload (later) | Out of MVP scope — no file uploads in this slice |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` |
| Data loss | Export, `navigator.storage.persist()`, destructive actions confirmed |
| Supply chain | Only well-known deps (dexie, zod, react-hook-form, next-themes, sonner, radix via shadcn); lockfile committed |
| Privacy | No analytics, no network calls for data; `connect-src 'self'` |

Headers set in `next.config.ts` (`headers()`): CSP (no-nonce variant from the bundled Next CSP guide — nonces would force dynamic rendering), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy` (camera/mic/geolocation off).

## Build order
1. Deps + shadcn init + components; fonts, tokens (DESIGN.md), theme provider, app shell.
2. `money` / `dates` / `invoice-math` + tests.
3. Dexie db + repositories + hooks.
4. Settings → Clients → Invoices list → Editor → Document/print → Status actions → Backup.
5. Security headers; lint / test / build; browser walkthrough; docs + roadmap update.
