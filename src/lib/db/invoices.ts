"use client";

import Dexie from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays, todayISO } from "@/lib/core/dates";
import { docType, type DocType } from "@/lib/billing/doc-types";
import { sendBlockers } from "@/lib/billing/status";
import { businessSnapshot, formatDocNumber, getActiveBusiness, requireActiveBusiness } from "./businesses";
import { snapshotOf } from "./clients";
import { getDb, newId, now, requestPersistentStorage } from "./db";
import { normalizeBusiness } from "./defaults";
import type { Business, Invoice, LineItem } from "./types";

/**
 * Billing documents (invoice, quotation, receipt, purchase order) for the active business.
 * Rules per type live in src/lib/doc-types.ts.
 */

export type InvoiceDraftPatch = Partial<
  Pick<
    Invoice,
    | "number"
    | "clientId"
    | "issueDate"
    | "dueDate"
    | "currency"
    | "lineItems"
    | "discount"
    | "notes"
    | "terms"
    | "template"
  >
>;

export class InvoiceError extends Error {
  constructor(
    message: string,
    readonly field?: keyof Invoice,
  ) {
    super(message);
  }
}

const newestFirst = (a: Invoice, b: Invoice) =>
  b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number);

/** Documents of the active business, newest first; optionally one type. undefined while loading. */
export function useInvoices(type?: DocType): Invoice[] | undefined {
  return useLiveQuery(async () => {
    const business = await getActiveBusiness();
    if (!business) return [];
    const all = await getDb().invoices.where("businessId").equals(business.id).toArray();
    return (type ? all.filter((i) => i.type === type) : all).sort(newestFirst);
  }, [type]);
}

/** undefined while loading, null when not found. */
export function useInvoice(id: string): Invoice | null | undefined {
  return useLiveQuery(async () => (await getDb().invoices.get(id)) ?? null, [id]);
}

export const newLineId = newId;

export function emptyLine(taxRateBps = 0): LineItem {
  return { id: newId(), description: "", quantity: 1, unitPrice: 0, taxRateBps };
}

async function numberTaken(businessId: string, type: DocType, number: string, exceptId?: string) {
  const hit = await getDb()
    .invoices.where("[businessId+type+number]")
    .equals([businessId, type, number])
    .first();
  return Boolean(hit && hit.id !== exceptId);
}

/** Allocates the next free number for this business + type inside the caller's transaction. */
async function allocateNumber(business: Business, type: DocType): Promise<string> {
  const db = getDb();
  const fresh = normalizeBusiness((await db.businesses.get(business.id)) ?? business);
  const { prefix } = fresh.numbering[type];
  let n = fresh.numbering[type].next;
  let number = formatDocNumber(prefix, n);
  while (await numberTaken(fresh.id, type, number)) {
    n += 1;
    number = formatDocNumber(prefix, n);
  }
  await db.businesses.update(fresh.id, {
    numbering: { ...fresh.numbering, [type]: { prefix, next: n + 1 } },
    updatedAt: now(),
  });
  return number;
}

export async function createDraftInvoice(
  opts: { type?: DocType; clientId?: string | null; from?: Partial<Invoice> } = {},
): Promise<Invoice> {
  const db = getDb();
  const type = opts.type ?? "invoice";
  const cfg = docType(type);
  const invoice = await db.transaction("rw", db.settings, db.businesses, db.invoices, async () => {
    const business = await requireActiveBusiness();
    const issueDate = todayISO();
    const days = type === "invoice" ? business.defaultPaymentTermsDays : (cfg.date2?.defaultDays ?? 0);
    const ts = now();
    const draft: Invoice = {
      id: newId(),
      businessId: business.id,
      type,
      template: business.templates[type] ?? "modern",
      number: await allocateNumber(business, type),
      clientId: opts.clientId ?? null,
      clientSnapshot: null,
      businessSnapshot: null,
      status: "draft",
      issueDate,
      dueDate: cfg.date2 ? addDays(issueDate, days) : issueDate,
      currency: business.defaultCurrency,
      lineItems: [emptyLine(business.defaultTaxRateBps)],
      discount: null,
      notes: business.defaultNotes,
      terms: type === "receipt" ? "" : business.defaultTerms,
      createdAt: ts,
      updatedAt: ts,
      ...opts.from,
    };
    await db.invoices.add(draft);
    return draft;
  });
  requestPersistentStorage();
  return invoice;
}

export async function updateDraft(id: string, patch: InvoiceDraftPatch) {
  const db = getDb();
  try {
    await db.transaction("rw", db.invoices, async () => {
      const current = await db.invoices.get(id);
      if (!current) throw new InvoiceError("This document no longer exists.");
      if (current.status !== "draft") throw new InvoiceError("Only drafts can be edited. Revert it to a draft first.");
      if (patch.number !== undefined) {
        const number = patch.number.trim();
        if (!number) throw new InvoiceError("Number is required.", "number");
        if (await numberTaken(current.businessId, current.type, number, id))
          throw new InvoiceError(`${number} is already used by another ${docType(current.type).slug}.`, "number");
        patch = { ...patch, number };
      }
      if (current.type === "receipt" && patch.issueDate) patch = { ...patch, dueDate: patch.issueDate };
      await db.invoices.update(id, { ...patch, updatedAt: now() });
    });
  } catch (err) {
    if (err instanceof Dexie.ConstraintError) throw new InvoiceError("That number is already in use.", "number");
    throw err;
  }
}

/** Change only the visual template. Allowed in any status: it never changes data. */
export async function setTemplate(id: string, template: Invoice["template"]) {
  await getDb().invoices.update(id, { template, updatedAt: now() });
}

async function transition(id: string, apply: (inv: Invoice) => Partial<Invoice> | Promise<Partial<Invoice>>) {
  const db = getDb();
  await db.transaction("rw", db.invoices, db.clients, db.businesses, async () => {
    const inv = await db.invoices.get(id);
    if (!inv) throw new InvoiceError("This document no longer exists.");
    await db.invoices.update(id, { ...(await apply(inv)), updatedAt: now() });
  });
}

function needs(inv: Invoice, allowed: Invoice["status"][], message: string) {
  if (!allowed.includes(inv.status)) throw new InvoiceError(message);
}

/** draft → sent ("Issued" for receipts and POs). Freezes the client and business details. */
export function markSent(id: string) {
  return transition(id, async (inv) => {
    needs(inv, ["draft"], "Only drafts can be sent or issued.");
    const blockers = sendBlockers(inv);
    if (blockers.length) throw new InvoiceError(blockers.join(" "));
    const db = getDb();
    const client = await db.clients.get(inv.clientId!);
    if (!client) throw new InvoiceError("The selected contact no longer exists.");
    const business = await db.businesses.get(inv.businessId);
    const lineItems = inv.lineItems.filter((l) => l.description.trim() !== "" || l.unitPrice !== 0);
    return {
      status: "sent",
      sentAt: now(),
      clientSnapshot: snapshotOf(client),
      businessSnapshot: business ? businessSnapshot(business) : null,
      lineItems,
    };
  });
}

/** Invoice: paid. Purchase order: fulfilled. */
export function markPaid(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["sent"], `Only sent ${docType(inv.type).plural.toLowerCase()} can be completed.`);
    return { status: "paid", paidAt: now() };
  });
}

export function markUnpaid(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["paid"], "This document isn't marked as complete.");
    return { status: "sent", paidAt: undefined };
  });
}

export function markAccepted(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["sent"], "Only sent quotations can be accepted.");
    return { status: "accepted", decidedAt: now() };
  });
}

export function markDeclined(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["sent"], "Only sent quotations can be declined.");
    return { status: "declined", decidedAt: now() };
  });
}

export function undoDecision(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["accepted", "declined"], "This quotation has no decision to undo.");
    return { status: "sent", decidedAt: undefined };
  });
}

export function revertToDraft(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["sent", "void", "accepted", "declined"], "This document is already a draft.");
    return {
      status: "draft",
      sentAt: undefined,
      voidedAt: undefined,
      decidedAt: undefined,
      clientSnapshot: null,
      businessSnapshot: null,
    };
  });
}

export function voidInvoice(id: string) {
  return transition(id, (inv) => {
    needs(inv, ["sent"], "Only sent or issued documents can be voided. Delete a draft instead.");
    return { status: "void", voidedAt: now() };
  });
}

export async function deleteInvoice(id: string) {
  const db = getDb();
  await db.transaction("rw", db.invoices, db.payments, async () => {
    const inv = await db.invoices.get(id);
    if (!inv) return;
    if (inv.status === "sent" || inv.status === "paid" || inv.status === "accepted")
      throw new InvoiceError("Sent and completed documents can't be deleted. Void it instead.");
    await db.payments.where("invoiceId").equals(id).delete();
    await db.invoices.delete(id);
  });
}

function copyContent(source: Invoice): Partial<Invoice> {
  return {
    currency: source.currency,
    lineItems: source.lineItems.map((l) => ({ ...l, id: newId() })),
    discount: source.discount,
    notes: source.notes,
  };
}

export async function duplicateInvoice(id: string): Promise<Invoice> {
  const source = await getDb().invoices.get(id);
  if (!source) throw new InvoiceError("This document no longer exists.");
  return createDraftInvoice({
    type: source.type,
    clientId: source.clientId,
    from: { ...copyContent(source), terms: source.terms, template: source.template },
  });
}

/** Quotation → new draft invoice with the same client and lines. Marks a sent quotation accepted. */
export async function convertToInvoice(quotationId: string): Promise<Invoice> {
  const db = getDb();
  const quote = await db.invoices.get(quotationId);
  if (!quote || quote.type !== "quotation") throw new InvoiceError("Only quotations can be converted.");
  if (quote.convertedToId && (await db.invoices.get(quote.convertedToId)))
    throw new InvoiceError("This quotation was already converted to an invoice.");
  const invoice = await createDraftInvoice({
    type: "invoice",
    clientId: quote.clientId,
    from: { ...copyContent(quote), sourceId: quote.id },
  });
  await db.invoices.update(quote.id, {
    convertedToId: invoice.id,
    ...(quote.status === "sent" ? { status: "accepted" as const, decidedAt: now() } : {}),
    updatedAt: now(),
  });
  return invoice;
}
