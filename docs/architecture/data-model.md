# Data model

All data lives in one IndexedDB database, `invo`, accessed through Dexie in `src/lib/db/`. Components never touch Dexie tables directly; they use the repository functions and hooks in `src/lib/db/*.ts`.

The source of truth for shapes is `src/lib/db/types.ts` and `src/lib/db/payroll-types.ts`. This page explains them.

## Workspaces
Every row except the business itself carries a `businessId`. The active business id lives in `settings` (`{ id: "app", activeBusinessId }`). Hooks read it inside the live query, so switching business re-renders every screen with that business's data.

## Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| **Business** | name, email, phone, address, taxId, defaultCurrency, defaultPaymentTermsDays, defaultTaxRateBps, defaultNotes/Terms, `numbering[kind] = {prefix, next}`, `templates[kind]`, archivedAt | `kind` = invoice, quotation, receipt, purchase-order, payslip |
| **Client** (contact) | businessId, name, email, phone, address, taxId, notes, archivedAt | Used as client *or* vendor depending on the document |
| **Invoice** (billing document) | businessId, **type**, **template**, number, clientId, clientSnapshot, businessSnapshot, status, issueDate, dueDate, currency, lineItems[], discount, notes, terms, sourceId/convertedToId, sentAt/paidAt/voidedAt/decidedAt | One table for all four billing types ([ADR 0004](../decisions/0004-workspaces-and-document-engine.md)) |
| **LineItem** (embedded) | description, quantity (≤3 dp), unitPrice (minor), taxRateBps | |
| **Payment** | invoiceId, amount, date, method | Reserved for partial payments |
| **Employee** | businessId, name, code, designation, department, dateOfJoining, location, PAN, UAN, bank, account no., IFSC, email, earnings[], deductions[] | `earnings`/`deductions` = default monthly structure |
| **Payslip** | businessId, employeeId, employeeSnapshot, businessSnapshot, number, period `YYYY-MM`, totalDays, paidDays, currency, earnings[], deductions[], template, status `draft`/`issued` | |

Types per billing document (labels, dates, statuses) live in `src/lib/billing/doc-types.ts`.

## Dexie schema

```ts
// v1 (MVP, shipped)
settings: "id"; clients: "id, name, email, updatedAt, archivedAt";
invoices: "id, &number, clientId, status, issueDate, dueDate, updatedAt"; payments: "id, invoiceId, date";

// v2
settings:   "id"
businesses: "id, name, archivedAt"
clients:    "id, businessId, name, email, updatedAt, archivedAt"
invoices:   "id, businessId, type, &[businessId+type+number], clientId, status, issueDate, dueDate, updatedAt"
payments:   "id, invoiceId, date"
employees:  "id, businessId, name, archivedAt"
payslips:   "id, businessId, employeeId, period, &[businessId+number], updatedAt"
```

**v1 → v2 upgrade:** `settings.default` becomes the first business (invoice prefix and next number carried over), and every client and invoice gets its `businessId`. Invoices get `type: "invoice"` and `template: "modern"`. Fresh installs get one empty business via `populate`. Covered by `src/lib/db/migration.test.ts`.

Schema changes = **new `db.version(n)`** with an `.upgrade()`. Never edit a shipped version.

## Derived values (never stored)
- **Billing totals**: `computeInvoiceTotals()` in `src/lib/billing/math.ts`.
- **Overdue / expired**: a `sent` invoice or quotation past `dueDate`. Display status is `overdue`, labelled "Expired" for quotations.
- **Outstanding**: sent *invoices* only (`summarize()`).
- **Payslip totals**: `computePayslip()` in `src/lib/payroll/math.ts`. Earnings are prorated by `paidDays / totalDays`, per line; deductions are taken as entered.
- **Salary breakup**: `computeSalary()` in `src/lib/payroll/salary.ts` (basic % of CTC, HRA % of basic, 12% PF with optional ₹15,000 wage cap, optional 4.81% gratuity, PT; special allowance balances the rest).

## Money
- Integers in **minor units**; percentages in **basis points**.
- Rounding: per line, then sum. Discounts apply before tax and are spread across lines (largest remainder).
- Format at the edge: `formatMoney()` / `formatAmount()` (INR uses Indian grouping). Parse input with `parseMoney()`, never `parseFloat`.
- `amountInWords()` uses the Indian system for INR ("One Lakh Three Hundred") and the international one for other currencies.

## Dates
Document dates are calendar dates (`YYYY-MM-DD`), compared as strings. Payslip periods are `YYYY-MM`. Audit fields are ISO timestamps. Format on the client only.

## Invariants
- Numbers are unique per **business + document type** (payslips per business). They're allocated in the same transaction that bumps `business.numbering[kind].next`, and gaps from hand-edited numbers are skipped.
- Only drafts are editable. Issuing freezes `clientSnapshot`/`employeeSnapshot` and `businessSnapshot`, so later edits don't rewrite history.
- Templates are presentation only and can change in any status.
- Contacts and employees with documents can only be archived, not deleted.
- At least one business stays active.

## Durability
- `navigator.storage.persist()` is requested after the first write.
- Backup = all businesses as JSON `{ app: "invo", schemaVersion: 2, data: {...} }`. Import accepts v1 and v2 files, validates every field with zod, and replaces everything in one transaction.

## Sample data
Settings → **Sample data** loads two businesses flagged `seed: true` ("Northwind Design Studio" with billing and payroll, and "Sharma Traders" using the Classic templates). It contains contacts, billing documents in every status, employees, and payslips, with dates relative to today, and switches to the first sample business. **Delete sample data** removes every `seed` business and all rows with its `businessId`, then switches back to the user's oldest business, creating an empty one if none is left. The user's own businesses are never touched. See `src/lib/db/seed.ts` and `seed.test.ts`.
