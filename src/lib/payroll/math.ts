import type { Minor } from "@/lib/core/money";

export interface Component {
  id: string;
  label: string;
  amount: Minor;
}

export interface PayslipTotals {
  earnings: (Component & { earned: Minor })[];
  deductions: Component[];
  grossFull: Minor;
  grossEarned: Minor;
  totalDeductions: Minor;
  netPay: Minor;
  prorated: boolean;
}

/** Days in a "YYYY-MM" month. */
export function daysInMonth(period: string): number {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m) return 30;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** "2026-09" → "September 2026" */
export function formatPeriod(period: string): string {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m) return period;
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

export function nextPeriod(period: string): string {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Earnings are monthly amounts, prorated by paid days / total days (rounded per line).
 * Deductions are taken as entered.
 */
export function computePayslip(input: {
  earnings: Component[];
  deductions: Component[];
  totalDays: number;
  paidDays: number;
}): PayslipTotals {
  const total = Math.max(1, input.totalDays);
  const paid = Math.min(Math.max(0, input.paidDays), total);
  const prorated = paid < total;
  const earnings = input.earnings.map((e) => ({
    ...e,
    earned: prorated ? Math.round((e.amount * paid) / total) : e.amount,
  }));
  const grossFull = input.earnings.reduce((a, e) => a + e.amount, 0);
  const grossEarned = earnings.reduce((a, e) => a + e.earned, 0);
  const totalDeductions = input.deductions.reduce((a, d) => a + d.amount, 0);
  return {
    earnings,
    deductions: input.deductions,
    grossFull,
    grossEarned,
    totalDeductions,
    netPay: grossEarned - totalDeductions,
    prorated,
  };
}
