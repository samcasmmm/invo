# Data model

All data lives in one IndexedDB database, `invo`, accessed through Dexie in `src/lib/db/`.
Components never call Dexie tables directly — they use the repository functions and hooks exported from `src/lib/db/` and `src/features/*/hooks`.

## Entities

```ts
type ID = string;              // crypto.randomUUID()
type ISODate = string;         // calendar date "YYYY-MM-DD" (no time zone)
type ISOTimestamp = string;    // new Date().toISOString()
type Minor = number;           // integer money in minor units (cents, paise…)
type CurrencyCode = string;    // ISO 4217, e.g. "USD", "INR"

interface BusinessProfile {    // singleton, id = "default"
  id: "default";
  name: string; email?: string; phone?: string; address?: string; taxId?: string;
  logo?: Blob;
  defaultCurrency: CurrencyCode;
  defaultPaymentTermsDays: number;   // e.g. 14
  defaultTaxRateBps: number;         // basis points, 1800 = 18%
  invoicePrefix: string;             // e.g. "INV-"
  nextInvoiceNumber: number;         // incremented atomically on invoice create
  updatedAt: ISOTimestamp;
}

interface Client {
  id: ID;
  name: string; email?: string; phone?: string; address?: string; taxId?: string; notes?: string;
  createdAt: ISOTimestamp; updatedAt: ISOTimestamp;
  archivedAt?: ISOTimestamp;         // soft delete — clients with invoices are never hard-deleted
}

type InvoiceStatus = "draft" | "sent" | "paid" | "void";

interface LineItem {
  id: ID;
  description: string;
  quantity: number;                  // decimals allowed (1.5 hours), max 3 dp
  unitPrice: Minor;
  taxRateBps: number;                // per-line tax
}

interface Invoice {
  id: ID;
  number: string;                    // "INV-0007" — unique
  clientId: ID;
  clientSnapshot: Pick<Client, "name" | "email" | "address" | "taxId">; // frozen when sent
  status: InvoiceStatus;
  issueDate: ISODate;
  dueDate: ISODate;
  currency: CurrencyCode;
  lineItems: LineItem[];             // embedded, ordered
  discount?: { type: "percent"; bps: number } | { type: "fixed"; amount: Minor };
  notes?: string; terms?: string;
  sentAt?: ISOTimestamp; paidAt?: ISOTimestamp; voidedAt?: ISOTimestamp;
  createdAt: ISOTimestamp; updatedAt: ISOTimestamp;
}

interface Payment {                  // enables partial payments
  id: ID; invoiceId: ID;
  amount: Minor; date: ISODate;
  method?: "bank" | "cash" | "card" | "upi" | "other";
  note?: string;
  createdAt: ISOTimestamp;
}
```

## Dexie schema (v1)

```ts
db.version(1).stores({
  settings: "id",
  clients:  "id, name, email, updatedAt, archivedAt",
  invoices: "id, &number, clientId, status, issueDate, dueDate, updatedAt",
  payments: "id, invoiceId, date",
});
```

Schema changes = **new `db.version(n)`** with an `.upgrade()` if data must move. Never edit a shipped version in place.

## Derived values (never stored)
- **Totals** — `computeInvoiceTotals(invoice)` in `src/lib/invoice-math.ts` returns `{ subtotal, discount, tax, total }`.
- **Amount paid / balance** — sum of `payments` for the invoice.
- **Overdue** — `status === "sent" && dueDate < today`. Display status is `overdue`; stored status stays `sent`.

## Money
- Store **integers in minor units**. Never store floats for money.
- Line total = `Math.round(quantity × unitPrice)`; line tax = `Math.round(lineNet × taxRateBps / 10_000)`.
- Rounding is **per line**, then summed. Discount applies to the subtotal before tax and is distributed proportionally across lines for tax.
- Format only at the edge with `Intl.NumberFormat(locale, { style: "currency", currency })` via `formatMoney()` in `src/lib/money.ts`.
- Parse user input with `parseMoney()` (string → minor units); never `parseFloat(x) * 100`.
- Assumes 2-decimal currencies for v1; `money.ts` owns the minor-unit exponent so 0-/3-decimal currencies can be added later.

## Dates
- `issueDate` / `dueDate` are **calendar dates** (`YYYY-MM-DD`), compared as strings — no time-zone drift.
- Audit fields are ISO timestamps.
- Format for display on the client only.

## Invariants
- Invoice `number` is unique and assigned in a Dexie transaction that also increments `settings.nextInvoiceNumber`.
- Only `draft` invoices are freely editable. Editing a `sent` invoice requires an explicit "revert to draft".
- `clientSnapshot` is captured when an invoice is marked sent, so later client edits don't rewrite history.
- Marking paid sets `paidAt`; recording payments whose sum ≥ total auto-marks paid.

## Durability
- Request persistent storage with `navigator.storage.persist()` after the first write.
- Export/import the whole DB as versioned JSON (`{ app: "invo", schemaVersion, exportedAt, data }`). Import validates with the same zod schemas used by forms.
