# Invo design system

**Direction: "Stripe × Bloom", white theme.** It combines Stripe's calm, crisp product UI with Bloom's approach of editing the document on the page. Chosen by the product owner on 2026-11-03, after rejecting "Ledger & stamp" (too plain) and "Bold & colorful violet" (too loud).

Mode: **Operate.** People are here to finish a task, so precision and restraint beat expression. The one place with a stronger voice is the paper document.

## Tokens (`src/app/globals.css`)
| Token | Value | Use |
| --- | --- | --- |
| `--background` | `#f6f8fa` | App canvas |
| `--card` | `#ffffff` | Panels, tables, sheets |
| `--foreground` | `#1a1f36` | Text (navy-black) |
| `--muted-foreground` | `#5c6577` | Secondary text (≥ 4.5:1 on white) |
| `--border` / `--input` | `#e3e8ee` / `#d5dbe3` | Hairlines / field borders |
| `--primary` | `#5b4fe9` | **Only** primary actions, focus, current selection, the document accent band |
| `--destructive` | `#d92d4a` | Destructive actions, errors |
| Status: draft / sent / overdue / paid / void | `#5c6577` / `#1d6fd8` / `#d92d4a` / `#0e7d4f` / `#6b7280` | Soft-filled pills (`bg-current/10`) |
| `--radius` | `0.5rem` | Controls and cards |
| `shadow-card` / `shadow-sheet` | faint 1–6px / 48px soft | One elevation per element: border + faint shadow, or sheet shadow |

The theme is white only (`forcedTheme="light"`). Dark tokens can return later without touching components.

## Type
- **Inter** (variable, `opsz`), one family. Body 14px, table rows ≈ 40px, page titles 26px semibold, section titles 16px semibold.
- `tabular-nums` for money and dates, but **not** for document numbers (it spaces the hyphen in "INV-0001").

## Layout
- A sticky white top bar: logo · business switcher · Home / Billing / Payroll / Contacts / Settings · **New ▾**. On mobile the nav moves to a second row.
- Content width `max-w-6xl`. Lists are a stats strip, then filters, then a white table.
- **Editors:** the paper sheet on the left, with fields that look like print until hovered or focused (`sheet-field` utility). A sticky options panel on the right (details, template, discount).

## Documents (print)
- An A4 sheet (`max-w-[210mm]`). Three templates, all presentation only:
  - **Modern** (default): 4px primary band, big amount, clean rules.
  - **Classic**: bordered boxes and a gridded table, the traditional Indian format (matches the sample payslip).
  - **Minimal**: monochrome, generous whitespace.
- Always include: the amount in words, the "For {business} / Authorised signatory" block, and tax IDs when present.
- **Prints as a full A4 page** (210 × 297 mm), verified by printing to PDF. App chrome and toasts are hidden, and the sheet is exactly the page width. A short document still fills the page because its footer (notes and signature) is pushed to the bottom (`.sheet-body` / `.sheet-footer` in `globals.css`). The on-screen preview is A4 tall too.
- **Symmetric margins:** `@page { margin: 12mm }` on all four sides of every page. In print the page margin replaces the template padding (`.sheet-body { padding: 0 }`), so page 1 and continuation pages look the same. Templates with a top accent band (`.sheet-band`) keep 7mm under it. Table headers repeat and rows never split across pages. For a clean page, turn off "Headers and footers" in the browser print dialog.
- New templates: put `sheet-body` on the padded root and `sheet-footer` on the last block, and use padding rather than margin above the footer.

## Rules
- Every data view has three states: skeleton (loading), empty state with an action, and data.
- Destructive actions use `AlertDialog`; every mutation gets a toast that names the action ("INV-0001 marked as paid").
- Copy: sentence case, plain verbs, buttons say what they do ("Issue payslip", "Convert to invoice").
- No gradients, glass, eyebrow labels, or decorative motion. Transitions are 150ms and only convey state.
