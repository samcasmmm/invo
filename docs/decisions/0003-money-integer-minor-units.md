# 0003. Money as integer minor units
- Status: Accepted
- Date: 2026-11-03

## Context
Floating-point money (`0.1 + 0.2`) produces wrong totals and mismatched invoices.

## Decision
- All money is stored and computed as **integers in minor units** (`Minor`).
- Percentages (tax, discount) are stored in **basis points** (1 bps = 0.01%).
- Rounding: `Math.round` **per line**, then sum.
- All conversion lives in `src/lib/core/money.ts` (`parseMoney`, `formatMoney`); all totals in `src/lib/billing/math.ts` (pure, unit-tested).

## Consequences
- UI must convert at the edges; no `parseFloat` on money anywhere else.
- Multi-currency with non-2-decimal currencies needs `core/money.ts` to look up the exponent — isolated to one file.
