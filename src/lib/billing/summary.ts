import type { Invoice } from "@/lib/db/types";
import { displayStatus } from "@/lib/billing/status";
import { computeInvoiceTotals } from "@/lib/billing/math";
import { formatMoney, type Minor } from "@/lib/core/money";

export function invoiceTotal(invoice: Pick<Invoice, "lineItems" | "discount">): Minor {
  return computeInvoiceTotals(invoice).total;
}

export type CurrencyTotals = Map<string, Minor>;

export function sumByCurrency(invoices: Invoice[]): CurrencyTotals {
  const totals: CurrencyTotals = new Map();
  for (const inv of invoices) totals.set(inv.currency, (totals.get(inv.currency) ?? 0) + invoiceTotal(inv));
  return totals;
}

/** "₹12,000.00 + $300.00", or the zero amount in `fallbackCurrency`. */
export function formatTotals(totals: CurrencyTotals, fallbackCurrency: string): string {
  const parts = [...totals.entries()].filter(([, v]) => v !== 0).map(([c, v]) => formatMoney(v, c));
  return parts.length ? parts.join(" + ") : formatMoney(0, fallbackCurrency);
}

/** Money owed to you: sent invoices only (not quotations, receipts, or purchase orders). */
export function summarize(invoices: Invoice[], today: string) {
  const outstanding = invoices.filter((i) => (i.type ?? "invoice") === "invoice" && i.status === "sent");
  const overdue = outstanding.filter((i) => displayStatus(i, today) === "overdue");
  return {
    outstanding: sumByCurrency(outstanding),
    outstandingCount: outstanding.length,
    overdue: sumByCurrency(overdue),
    overdueCount: overdue.length,
  };
}

export function matchesQuery(haystack: (string | null | undefined)[], query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return haystack.some((h) => h?.toLowerCase().includes(q));
}
