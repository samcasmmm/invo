"use client";

import Dexie from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { addDays, todayISO } from "@/lib/dates";
import { sendBlockers } from "@/lib/invoice-status";
import { snapshotOf } from "./clients";
import { getDb, newId, now, requestPersistentStorage } from "./db";
import { formatInvoiceNumber, getSettings } from "./settings";
import type { Invoice, LineItem } from "./types";

export type InvoiceDraftPatch = Partial<
  Pick<
    Invoice,
    "number" | "clientId" | "issueDate" | "dueDate" | "currency" | "lineItems" | "discount" | "notes" | "terms"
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

/** Newest first. undefined while loading. */
export function useInvoices(): Invoice[] | undefined {
  return useLiveQuery(async () => {
    const all = await getDb().invoices.toArray();
    return all.sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number));
  }, []);
}

/** undefined while loading, null when not found. */
export function useInvoice(id: string): Invoice | null | undefined {
  return useLiveQuery(async () => (await getDb().invoices.get(id)) ?? null, [id]);
}

export const newLineId = newId;

export function emptyLine(taxRateBps = 0): LineItem {
  return { id: newId(), description: "", quantity: 1, unitPrice: 0, taxRateBps };
}

/** Allocates the next free invoice number inside the caller's transaction. */
async function allocateNumber(): Promise<string> {
  const db = getDb();
  const settings = await getSettings();
  let n = settings.nextInvoiceNumber;
  let number = formatInvoiceNumber(settings.invoicePrefix, n);
  // Skip numbers taken by hand-edited invoices.
  while (await db.invoices.where("number").equals(number).count()) {
    n += 1;
    number = formatInvoiceNumber(settings.invoicePrefix, n);
  }
  await db.settings.put({ ...settings, nextInvoiceNumber: n + 1, updatedAt: now() });
  return number;
}

export async function createDraftInvoice(opts: { clientId?: string | null } = {}): Promise<Invoice> {
  const db = getDb();
  const invoice = await db.transaction("rw", db.settings, db.invoices, async () => {
    const settings = await getSettings();
    const issueDate = todayISO();
    const ts = now();
    const draft: Invoice = {
      id: newId(),
      number: await allocateNumber(),
      clientId: opts.clientId ?? null,
      clientSnapshot: null,
      status: "draft",
      issueDate,
      dueDate: addDays(issueDate, settings.defaultPaymentTermsDays),
      currency: settings.defaultCurrency,
      lineItems: [emptyLine(settings.defaultTaxRateBps)],
      discount: null,
      notes: settings.defaultNotes,
      terms: settings.defaultTerms,
      createdAt: ts,
      updatedAt: ts,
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
      if (!current) throw new InvoiceError("This invoice no longer exists.");
      if (current.status !== "draft") throw new InvoiceError("Only drafts can be edited. Revert it to a draft first.");
      if (patch.number !== undefined) {
        const number = patch.number.trim();
        if (!number) throw new InvoiceError("Invoice number is required.", "number");
        const clash = await db.invoices.where("number").equals(number).first();
        if (clash && clash.id !== id) throw new InvoiceError(`${number} is already used by another invoice.`, "number");
        patch = { ...patch, number };
      }
      await db.invoices.update(id, { ...patch, updatedAt: now() });
    });
  } catch (err) {
    if (err instanceof Dexie.ConstraintError) throw new InvoiceError("That invoice number is already in use.", "number");
    throw err;
  }
}

async function transition(id: string, apply: (inv: Invoice) => Partial<Invoice> | Promise<Partial<Invoice>>) {
  const db = getDb();
  await db.transaction("rw", db.invoices, db.clients, async () => {
    const inv = await db.invoices.get(id);
    if (!inv) throw new InvoiceError("This invoice no longer exists.");
    await db.invoices.update(id, { ...(await apply(inv)), updatedAt: now() });
  });
}

export function markSent(id: string) {
  return transition(id, async (inv) => {
    if (inv.status !== "draft") throw new InvoiceError("Only drafts can be marked as sent.");
    const blockers = sendBlockers(inv);
    if (blockers.length) throw new InvoiceError(blockers.join(" "));
    const client = await getDb().clients.get(inv.clientId!);
    if (!client) throw new InvoiceError("The selected client no longer exists.");
    const lineItems = inv.lineItems.filter((l) => l.description.trim() !== "" || l.unitPrice !== 0);
    return { status: "sent", sentAt: now(), clientSnapshot: snapshotOf(client), lineItems };
  });
}

export function markPaid(id: string) {
  return transition(id, (inv) => {
    if (inv.status !== "sent") throw new InvoiceError("Only sent invoices can be marked as paid.");
    return { status: "paid", paidAt: now() };
  });
}

export function markUnpaid(id: string) {
  return transition(id, (inv) => {
    if (inv.status !== "paid") throw new InvoiceError("This invoice isn't marked as paid.");
    return { status: "sent", paidAt: undefined };
  });
}

export function revertToDraft(id: string) {
  return transition(id, (inv) => {
    if (inv.status !== "sent" && inv.status !== "void")
      throw new InvoiceError("Only sent or void invoices can go back to draft.");
    return { status: "draft", sentAt: undefined, voidedAt: undefined, clientSnapshot: null };
  });
}

export function voidInvoice(id: string) {
  return transition(id, (inv) => {
    if (inv.status !== "sent") throw new InvoiceError("Only sent invoices can be voided. Delete a draft instead.");
    return { status: "void", voidedAt: now() };
  });
}

export async function deleteInvoice(id: string) {
  const db = getDb();
  await db.transaction("rw", db.invoices, db.payments, async () => {
    const inv = await db.invoices.get(id);
    if (!inv) return;
    if (inv.status === "sent" || inv.status === "paid")
      throw new InvoiceError("Sent and paid invoices can't be deleted. Void it instead.");
    await db.payments.where("invoiceId").equals(id).delete();
    await db.invoices.delete(id);
  });
}

export async function duplicateInvoice(id: string): Promise<Invoice> {
  const db = getDb();
  const source = await db.invoices.get(id);
  if (!source) throw new InvoiceError("This invoice no longer exists.");
  const draft = await createDraftInvoice({ clientId: source.clientId });
  const patch: InvoiceDraftPatch = {
    currency: source.currency,
    lineItems: source.lineItems.map((l) => ({ ...l, id: newId() })),
    discount: source.discount,
    notes: source.notes,
    terms: source.terms,
  };
  await updateDraft(draft.id, patch);
  return { ...draft, ...patch };
}
