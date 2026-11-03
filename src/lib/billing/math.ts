import type { Minor } from "@/lib/core/money";

export interface MathLineItem {
  id: string;
  quantity: number; // up to 3 decimals
  unitPrice: Minor;
  taxRateBps: number;
}

export type Discount =
  | { type: "percent"; bps: number }
  | { type: "fixed"; amount: Minor };

export interface LineTotals {
  id: string;
  net: Minor; // quantity × unit price
  discount: Minor; // this line's share of the invoice discount
  tax: Minor;
}

export interface TaxLine {
  rateBps: number;
  taxable: Minor;
  tax: Minor;
}

export interface InvoiceTotals {
  lines: LineTotals[];
  subtotal: Minor;
  discount: Minor;
  taxable: Minor;
  taxes: TaxLine[]; // grouped by rate, ascending, zero-rate excluded
  tax: Minor;
  total: Minor;
}

/** quantity × unitPrice, rounded half away from zero, without float drift on 3-dp quantities. */
export function lineNet(quantity: number, unitPrice: Minor): Minor {
  const milli = Math.round(quantity * 1000);
  return Math.round((milli * unitPrice) / 1000);
}

function percentOf(amount: Minor, bps: number): Minor {
  return Math.round((amount * bps) / 10_000);
}

/**
 * Split `total` across `weights` proportionally so the parts sum exactly to `total`
 * (largest-remainder method).
 */
export function allocate(total: Minor, weights: Minor[]): Minor[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0 || total === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const parts = raw.map(Math.floor);
  let remainder = total - parts.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remainder <= 0) break;
    parts[i] += 1;
    remainder -= 1;
  }
  return parts;
}

export function computeInvoiceTotals(input: {
  lineItems: MathLineItem[];
  discount?: Discount | null;
}): InvoiceTotals {
  const nets = input.lineItems.map((l) => lineNet(l.quantity, l.unitPrice));
  const subtotal = nets.reduce((a, b) => a + b, 0);

  let discount = 0;
  if (input.discount?.type === "percent") discount = percentOf(subtotal, input.discount.bps);
  if (input.discount?.type === "fixed") discount = Math.min(Math.max(input.discount.amount, 0), subtotal);
  discount = Math.min(discount, subtotal);

  const shares = allocate(discount, nets);
  const lines: LineTotals[] = input.lineItems.map((l, i) => ({
    id: l.id,
    net: nets[i],
    discount: shares[i],
    tax: percentOf(nets[i] - shares[i], l.taxRateBps),
  }));

  const byRate = new Map<number, TaxLine>();
  input.lineItems.forEach((l, i) => {
    if (l.taxRateBps === 0) return;
    const entry = byRate.get(l.taxRateBps) ?? { rateBps: l.taxRateBps, taxable: 0, tax: 0 };
    entry.taxable += lines[i].net - lines[i].discount;
    entry.tax += lines[i].tax;
    byRate.set(l.taxRateBps, entry);
  });

  const tax = lines.reduce((a, l) => a + l.tax, 0);
  const taxable = subtotal - discount;
  return {
    lines,
    subtotal,
    discount,
    taxable,
    taxes: [...byRate.values()].sort((a, b) => a.rateBps - b.rateBps),
    tax,
    total: taxable + tax,
  };
}
