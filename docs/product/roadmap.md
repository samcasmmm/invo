# Roadmap

Status: `planned` · `in progress` · `done`

Plan of record: [specs/v2-suite.md](../specs/v2-suite.md). The MVP ([specs/mvp.md](../specs/mvp.md)) is done and is the foundation.

## Foundation (MVP)
| Feature | Status | Notes |
| --- | --- | --- |
| App shell (top bar, Stripe × Bloom white theme) | done | [DESIGN.md](../../DESIGN.md) |
| Dexie data layer, repositories, live queries | done | [data-model](../architecture/data-model.md) |
| Money / dates / billing math + unit tests | done | `src/lib/core`, `src/lib/billing`, [ADR 0003](../decisions/0003-money-integer-minor-units.md) |
| Contacts: list, search, add/edit, archive | done | `/contacts` |
| Invoice editor (inline sheet, autosave), status flow, print/PDF | done | |
| Stats strip: outstanding, overdue, paid this month, drafts | done | |
| Duplicate document | done | |
| Backup export / import, persistent storage | done | Covers every business |
| Security headers (CSP, frame-ancestors, nosniff…) | done | `next.config.ts` |
| Sample data: load / delete from Settings | done | Two flagged sample businesses; `src/lib/db/seed.ts` |

## Phase A — Businesses + billing suite
| Feature | Status | Notes |
| --- | --- | --- |
| Multiple businesses as separate workspaces + switcher | done | [ADR 0004](../decisions/0004-workspaces-and-document-engine.md) |
| Schema v2 + migration of v1 data (tested) | done | `src/lib/db/migration.test.ts` |
| Quotation (accept / decline / expire, convert to invoice) | done | |
| Receipt | done | |
| Purchase order (issue, fulfil, cancel) | done | |
| Templates: Modern, Classic, Minimal (per document, default per type) | done | |
| Per-business numbering per document type | done | Settings → Numbering and templates |
| Home tool hub (all six categories) | done | Unbuilt tools show "Coming soon" |

## Phase B — HR & Payroll
| Feature | Status | Notes |
| --- | --- | --- |
| Employees (details, statutory, bank, salary structure) | done | `/payroll?tab=employees` |
| Payslips (prorated days, 3 templates, issue, copy to next month) | done | Classic mirrors the sample slip |
| Salary (CTC) breakup calculator → save as salary structure | done | `/payroll/salary-calculator` |
| HR letters: offer, experience, relieving | planned | |

## Phase C — Finance & Tax
| Feature | Status |
| --- | --- |
| GST calculator (add/remove, CGST/SGST/IGST) | planned |
| Income-tax estimate (old vs new regime) | planned |
| Margin / markup calculator | planned |
| Expense tracker | planned |

## Phase D — Legal templates & Business operations
| Feature | Status |
| --- | --- |
| Service agreement, NDA, declarations, certificates | planned |
| Proposal, delivery note (challan), report, vendor form | planned |

## Phase E — PDF & file utilities
| Feature | Status |
| --- | --- |
| Merge / split PDF, images → PDF, QR codes | planned |

## Ideas
- Logo upload per business (shown on every template)
- Partial payments on invoices (the `payments` table already exists)
- Saved products/services catalog for quick line items
- Recurring invoices; CSV export for accountants
- PWA install + offline (`experimental.useOffline`)
- Optional sync backend (new ADR)
