# Spec: v2 — multi-business document suite

- Status: Phase A and B done (2026-11-03); C–E planned
- Date: 2026-11-03
- Supersedes the single-business scope in [mvp.md](mvp.md); the MVP code is the foundation.

## What changes
Invo becomes a **local-first business document suite**:

1. **Multiple businesses, as separate workspaces.** Each business has its own details, clients, employees, numbering, and documents. A switcher in the top bar sets the active business.
2. **Six tool categories**, each with several **document types**, each type with several **visual templates**.
3. Still **local only** (IndexedDB). Backup/restore covers every business.

## Categories and build order

| # | Category | Document types / tools | Phase |
| --- | --- | --- | --- |
| 1 | Invoice & Billing | Invoice, Quotation, Receipt, Purchase order | **A** |
| 2 | HR & Payroll | Payslip, Salary (CTC) breakup calculator, HR letters (offer, experience, relieving) | **B** |
| 3 | Finance & Tax | GST, salary/take-home, income-tax estimate, margin, expense calculators | C |
| 4 | Legal & Templates | Agreements, declarations, certificates, letters | D |
| 5 | Business operations | Proposals, reports, delivery notes, vendor forms | D |
| 6 | PDF & File utilities | Merge/split PDF, image→PDF, QR codes, formatting | E |

The Home screen lists all six categories; unbuilt tools show as "Coming soon".

## Visual templates (apply to every printable document)
| Template | Character |
| --- | --- |
| **Modern** | Current design: accent band, big "amount due", clean rules (default) |
| **Classic** | Bordered boxes and a gridded table — the traditional Indian business format (matches the payslip sample) |
| **Minimal** | Monochrome, generous whitespace, no accent colour |

Templates are presentation only: switching never changes data. Chosen per document; each business stores a default per document type.

## Data model (Dexie schema v2)

```ts
businesses: "id, name, archivedAt"          // replaces settings.default
settings:   "id"                             // { id: "app", activeBusinessId }
clients:    "id, businessId, name, email, updatedAt, archivedAt"
invoices:   "id, businessId, type, &[businessId+type+number], clientId, status, issueDate, dueDate, updatedAt"
payments:   "id, invoiceId, date"
employees:  "id, businessId, name, archivedAt"                 // phase B
payslips:   "id, businessId, employeeId, period, &[businessId+number], updatedAt"  // phase B
```

- `Business` = old BusinessProfile + `numbering: Record<DocType, { prefix, next }>` + `templates: Record<DocType, TemplateId>`.
- `invoices` rows become **billing documents**: `type: "invoice" | "quotation" | "receipt" | "purchase-order"`, `businessId`, `template`, `businessSnapshot` (frozen when issued, like `clientSnapshot`).
- Statuses stay `draft | sent | paid | void`, plus `accepted | declined` for quotations. Labels are per type (e.g. receipt `sent` = "Issued", PO `paid` = "Fulfilled", quotation `dueDate` = "Valid until").
- Purchase orders bill a **vendor**: same contacts list, labelled by context.
- **Migration v1 → v2**: the existing `settings.default` row becomes the first business; every client/invoice gets that `businessId`; invoices get `type: "invoice"`, `template: "modern"`.

## Type rules (billing)
| Type | Default prefix | Date 2 label | Flow | Notes |
| --- | --- | --- | --- | --- |
| Invoice | `INV-` | Due date | draft → sent → paid / void | overdue derived |
| Quotation | `QUO-` | Valid until | draft → sent → accepted / declined; expired derived | "Convert to invoice" copies lines |
| Receipt | `RCT-` | — | draft → issued | always shows "Paid"; payment method |
| Purchase order | `PO-` | Delivery date | draft → issued → fulfilled / void | "Vendor" instead of "Bill to" |

## Phase B — payroll
- `Employee`: name, employee code, designation, department, date of joining, location, PAN, bank name, account no., IFSC, UAN, default earnings/deductions.
- `Payslip`: employee snapshot, period (`YYYY-MM`), reference no., total days / paid days, earnings[] and deductions[] (label + amount), net pay, amount in words, template, draft → issued.
- Salary (CTC) calculator: annual CTC → monthly basic / HRA / special allowance / PF / PT / take-home (no storage; can prefill a payslip).
- HR letters: text templates with variables filled from business + employee.

## Navigation
Top bar: **Business switcher** · Home · Billing · Payroll · Contacts · Settings · (+ New ▾).
- `/` Home (tool hub) · `/billing` (tabs per type) · `/billing/[id]` · `/billing/[id]/edit`
- `/payroll` (payslips + employees) · `/contacts` (was `/clients`) · `/settings` (active business + business list + backup)
- Old `/invoices/*` and `/clients/*` redirect.

## Out of scope (still)
Accounts, sync, sending email, online payments.
