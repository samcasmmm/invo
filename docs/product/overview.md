# Product overview

## What
Invo lets a freelancer or small business create, track, and export invoices — entirely in the browser. Open the app, and your data is there; nothing is sent to a server.

## Who
- **Primary:** solo freelancers / contractors who send a handful of invoices a month and want something faster than a spreadsheet.
- **Secondary:** small studios with one person doing billing on one device.

## Core jobs
1. Keep a list of **clients**.
2. Create an **invoice** with line items, tax, and discount; get correct totals.
3. Track **status**: draft → sent → paid (overdue is derived from due date).
4. Produce a **printable / PDF** invoice to send.
5. See **what's outstanding** at a glance (dashboard).
6. **Back up / restore** data, since it only lives in this browser.

## Principles
- **Local-first.** Works offline; zero sign-up; data never leaves the device unless the user exports it.
- **Correct money.** Integer minor units, deterministic rounding (see [data-model](../architecture/data-model.md#money)).
- **Fast and calm UI.** shadcn/ui, keyboard-friendly, accessible, light/dark.
- **Data safety.** Because a cleared browser = lost data, export/import and persistent storage are first-class, not afterthoughts.

## Out of scope (for now)
- Accounts, auth, multi-user, multi-device sync
- Server-side storage, emailing invoices from a server
- Online payments (Stripe etc.)
- Full accounting (ledgers, expenses, reports beyond the dashboard)

These can be revisited — record the decision in an ADR if one changes.
