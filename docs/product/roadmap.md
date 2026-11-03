# Roadmap

Status: `planned` · `in progress` · `done`

**Now:** v2 multi-business document suite. See [specs/v2-suite.md](../specs/v2-suite.md). Phase A (businesses + billing types + templates) → Phase B (payroll).

## Milestone 0 — Foundation
| Feature | Status | Notes |
| --- | --- | --- |
| shadcn/ui init + app shell (sidebar, header, theme toggle) | planned | `components.json`, tokens in `globals.css` |
| Data layer: Dexie db, schema v1, repositories, `useLiveQuery` hooks | planned | [data-model](../architecture/data-model.md) |
| `money.ts`, `invoice-math.ts`, `dates.ts` + unit tests | planned | [ADR 0003](../decisions/0003-money-integer-minor-units.md) |

## Milestone 1 — Core invoicing (MVP)
| Feature | Status | Notes |
| --- | --- | --- |
| Business profile & settings (name, address, currency, tax, prefix, terms) | planned | Singleton `settings` row |
| Clients: list, search, create, edit, archive | planned | |
| Invoices: list with status filter + search | planned | Overdue derived |
| Invoice editor: line items, tax, discount, live totals | planned | Draft autosave |
| Status flow: draft → sent → paid / void, revert to draft | planned | Client snapshot on send |
| Invoice document view + print / Save as PDF | planned | `print:` styles |

## Milestone 2 — Trust & insight
| Feature | Status | Notes |
| --- | --- | --- |
| Export / import JSON backup; persistent storage request | planned | Required by [ADR 0001](../decisions/0001-local-first-indexeddb.md) |
| Dashboard: outstanding, overdue, paid this month, recent invoices | planned | |
| Payments: record partial payments, balance due | planned | `payments` table |
| Duplicate invoice | planned | |

## Later / ideas
- Saved products/services catalog for quick line items
- Recurring invoices (generated on app open)
- Multiple currencies with 0/3-decimal support
- CSV export for accountants
- PWA install + offline (`experimental.useOffline`)
- Optional sync backend (new ADR)
