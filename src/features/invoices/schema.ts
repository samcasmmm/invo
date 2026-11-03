import { z } from "zod";
import { isISODate } from "@/lib/core/dates";
import type { Invoice } from "@/lib/db/types";
import type { InvoiceDraftPatch } from "@/lib/db/invoices";
import type { Discount } from "@/lib/billing/math";
import { TEMPLATE_IDS } from "@/lib/billing/doc-types";
import { CURRENCY_CODES, formatPercent, parseMoney, parsePercent, toInputString } from "@/lib/core/money";

/** "1", "1.5", "0.125" → number; null if invalid. Max 3 decimals. */
export function parseQuantity(input: string): number | null {
  const v = input.trim();
  if (!/^\d{1,7}(\.\d{1,3})?$/.test(v)) return null;
  const n = Number(v);
  return n > 0 && n <= 1_000_000 ? n : null;
}

const money = z.string().refine((v) => {
  if (v.trim() === "") return true; // blank = 0
  const m = parseMoney(v);
  return m !== null && m >= 0;
}, "Enter an amount like 1500 or 1,500.00.");

export const lineItemFormSchema = z.object({
  id: z.string(),
  description: z.string().max(1000, "Keep descriptions under 1,000 characters."),
  quantity: z.string().refine((v) => parseQuantity(v) !== null, "Use a number like 1 or 1.5."),
  unitPrice: money,
  taxRate: z.string().refine((v) => parsePercent(v) !== null, "Use a % between 0 and 100."),
});

export const invoiceFormSchema = z
  .object({
    number: z.string().trim().min(1, "Enter an invoice number.").max(40, "Keep it under 40 characters."),
    clientId: z.string(),
    issueDate: z.string().refine(isISODate, "Pick the issue date."),
    dueDate: z.string().refine(isISODate, "Pick the due date."),
    currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
    template: z.enum(TEMPLATE_IDS),
    lineItems: z.array(lineItemFormSchema).max(500),
    discountType: z.enum(["none", "percent", "fixed"]),
    discountValue: z.string(),
    notes: z.string().max(5000),
    terms: z.string().max(5000),
  })
  .superRefine((v, ctx) => {
    if (isISODate(v.issueDate) && isISODate(v.dueDate) && v.dueDate < v.issueDate) {
      ctx.addIssue({ code: "custom", path: ["dueDate"], message: "The due date can't be before the issue date." });
    }
    if (v.discountType === "percent" && parsePercent(v.discountValue) === null) {
      ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Use a % between 0 and 100." });
    }
    if (v.discountType === "fixed") {
      const m = parseMoney(v.discountValue);
      if (m === null || m < 0) ctx.addIssue({ code: "custom", path: ["discountValue"], message: "Enter an amount." });
    }
  });

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
export type LineItemFormValues = z.infer<typeof lineItemFormSchema>;

export function toFormValues(inv: Invoice): InvoiceFormValues {
  return {
    number: inv.number,
    clientId: inv.clientId ?? "",
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    currency: inv.currency,
    template: inv.template ?? "modern",
    lineItems: inv.lineItems.map((l) => ({
      id: l.id,
      description: l.description,
      quantity: String(l.quantity),
      unitPrice: l.unitPrice ? toInputString(l.unitPrice) : "",
      taxRate: formatPercent(l.taxRateBps),
    })),
    discountType: inv.discount?.type ?? "none",
    discountValue:
      inv.discount?.type === "percent"
        ? formatPercent(inv.discount.bps)
        : inv.discount?.type === "fixed"
          ? toInputString(inv.discount.amount)
          : "",
    notes: inv.notes,
    terms: inv.terms,
  };
}

/** Lenient per-field conversion used for live totals while the person is typing. */
export function toMathInput(values: Pick<InvoiceFormValues, "lineItems" | "discountType" | "discountValue">) {
  return {
    lineItems: (values.lineItems ?? []).map((l) => ({
      id: l.id,
      quantity: parseQuantity(l.quantity ?? "") ?? 0,
      unitPrice: Math.max(parseMoney(l.unitPrice ?? "") ?? 0, 0),
      taxRateBps: parsePercent(l.taxRate ?? "") ?? 0,
    })),
    discount: toDiscount(values.discountType, values.discountValue ?? ""),
  };
}

function toDiscount(type: InvoiceFormValues["discountType"], value: string): Discount | null {
  if (type === "percent") {
    const bps = parsePercent(value);
    return bps ? { type: "percent", bps } : null;
  }
  if (type === "fixed") {
    const amount = parseMoney(value);
    return amount && amount > 0 ? { type: "fixed", amount } : null;
  }
  return null;
}

/** Validated form values → repository patch. */
export function toPatch(v: InvoiceFormValues): InvoiceDraftPatch {
  return {
    number: v.number.trim(),
    clientId: v.clientId || null,
    issueDate: v.issueDate,
    dueDate: v.dueDate,
    currency: v.currency,
    template: v.template,
    lineItems: v.lineItems.map((l) => ({
      id: l.id,
      description: l.description.trim(),
      quantity: parseQuantity(l.quantity)!,
      unitPrice: parseMoney(l.unitPrice) ?? 0,
      taxRateBps: parsePercent(l.taxRate)!,
    })),
    discount: toDiscount(v.discountType, v.discountValue),
    notes: v.notes,
    terms: v.terms,
  };
}
