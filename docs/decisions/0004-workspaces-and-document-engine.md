# 0004. Business workspaces and one document engine
- Status: Accepted
- Date: 2026-11-03

## Context
Users run more than one business and need many document kinds (invoices, quotations, receipts, purchase orders, payslips…), each in several visual styles.

## Decision
- **Workspaces:** every client, employee, and document carries a `businessId`. The active business is stored in `settings.app.activeBusinessId`; queries filter by it. Numbering is per business per document type.
- **One billing engine:** invoices, quotations, receipts, and purchase orders share the `invoices` table, editor, math, and status machine, differing by a `type` with per-type labels and rules (`src/lib/billing/doc-types.ts`).
- **Templates are presentation only:** a `template` id per document selects a renderer; data is identical across templates.
- Payroll gets its own tables (`employees`, `payslips`) because its shape (earnings/deductions, pay period) differs from line items.

## Consequences
- Dexie schema v2 with an upgrade that migrates v1 data into the first business.
- Adding a billing type = a config entry, not new screens.
- Backup format bumps to `schemaVersion: 2`; v1 backups are upgraded on import.
