# Product overview

## What
Invo is a **local-first business document suite**. One person can run several businesses side by side, and each one gets its own billing, payroll, contacts, numbering, and branding. Everything is stored in the browser; nothing is sent to a server.

## Who
- **Primary:** Indian freelancers, consultants, and small-business owners who make their own invoices and payslips.
- **Secondary:** someone who runs two or three small businesses (a studio and a shop) and wants them separate.

## Core jobs
1. Keep each **business** separate: details, tax ID, defaults, number series, templates.
2. **Billing:** invoices, quotations (convert to invoice), receipts, purchase orders, each with correct totals, GST-style tax per line, and the amount in words.
3. **Payroll:** employees with a salary structure, monthly payslips (prorated by paid days), and a CTC breakup calculator.
4. Pick a **template** (Modern, Classic, Minimal) and print or save as PDF.
5. See what's **outstanding** at a glance.
6. **Back up / restore** everything, since it only lives in this browser.

Later categories (Finance & tax calculators, Legal templates, Business operations, PDF utilities) are on the [roadmap](roadmap.md) and appear on Home as "Coming soon".

## Principles
- **Local-first.** Works offline; zero sign-up; data never leaves the device unless the user exports it.
- **Correct money.** Integer minor units, deterministic rounding ([ADR 0003](../decisions/0003-money-integer-minor-units.md)).
- **Calm, crisp UI.** Stripe-like white surfaces, and documents you edit on the page, as in Bloom ([DESIGN.md](../../DESIGN.md)).
- **Indian business conventions first.** INR with lakh/crore grouping, GSTIN/PAN, amount in words, an authorised-signatory block. Other currencies are supported.
- **Data safety.** Export/import and persistent storage are first-class features.

## Out of scope (for now)
Accounts, multi-device sync, emailing from a server, online payments, full accounting. Changing any of these needs an ADR.
