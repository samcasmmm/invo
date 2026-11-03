import { describe, expect, it } from "vitest";
import { allocate, computeInvoiceTotals, lineNet } from "@/lib/billing/math";

const line = (id: string, quantity: number, unitPrice: number, taxRateBps = 0) => ({
  id,
  quantity,
  unitPrice,
  taxRateBps,
});

describe("lineNet", () => {
  it("multiplies without float drift", () => {
    expect(lineNet(3, 1999)).toBe(5997);
    expect(lineNet(1.5, 3333)).toBe(5000); // 4999.5 rounds up
    expect(lineNet(0.1, 30)).toBe(3);
    expect(lineNet(1.005, 100000)).toBe(100500);
  });
});

describe("allocate", () => {
  it("sums exactly to the total", () => {
    const parts = allocate(100, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100);
    expect(parts).toEqual([34, 33, 33]);
  });
  it("returns zeros for zero weights", () => {
    expect(allocate(50, [0, 0])).toEqual([0, 0]);
  });
});

describe("computeInvoiceTotals", () => {
  it("handles an empty invoice", () => {
    const t = computeInvoiceTotals({ lineItems: [] });
    expect(t).toMatchObject({ subtotal: 0, discount: 0, tax: 0, total: 0, taxes: [] });
  });

  it("applies per-line tax rounded per line", () => {
    const t = computeInvoiceTotals({
      lineItems: [line("a", 1, 1000000, 1800), line("b", 2, 333, 1800)],
    });
    expect(t.subtotal).toBe(1000666);
    expect(t.lines.map((l) => l.tax)).toEqual([180000, 120]);
    expect(t.tax).toBe(180120);
    expect(t.total).toBe(1180786);
    expect(t.taxes).toEqual([{ rateBps: 1800, taxable: 1000666, tax: 180120 }]);
  });

  it("applies a percent discount before tax, spread across lines", () => {
    const t = computeInvoiceTotals({
      lineItems: [line("a", 1, 10000, 1800), line("b", 1, 10000, 0)],
      discount: { type: "percent", bps: 1000 },
    });
    expect(t.discount).toBe(2000);
    expect(t.lines.map((l) => l.discount)).toEqual([1000, 1000]);
    expect(t.tax).toBe(1620); // 18% of 9000
    expect(t.total).toBe(18000 + 1620);
  });

  it("caps a fixed discount at the subtotal", () => {
    const t = computeInvoiceTotals({
      lineItems: [line("a", 1, 500, 1800)],
      discount: { type: "fixed", amount: 99999 },
    });
    expect(t.discount).toBe(500);
    expect(t.total).toBe(0);
  });

  it("groups tax by rate", () => {
    const t = computeInvoiceTotals({
      lineItems: [line("a", 1, 1000, 500), line("b", 1, 1000, 1800), line("c", 1, 1000, 500)],
    });
    expect(t.taxes).toEqual([
      { rateBps: 500, taxable: 2000, tax: 100 },
      { rateBps: 1800, taxable: 1000, tax: 180 },
    ]);
  });
});
