import type { ISODate } from "@/lib/core/dates";
import type { DisplayStatus, Invoice } from "@/lib/db/types";
import { docType } from "@/lib/billing/doc-types";

/** Sent invoices past due become `overdue`; sent quotations past validity show as expired (same key). */
export function displayStatus(
  invoice: Pick<Invoice, "status" | "dueDate"> & Partial<Pick<Invoice, "type">>,
  today: ISODate,
): DisplayStatus {
  if (invoice.status === "sent" && docType(invoice.type).derivesOverdue && today && invoice.dueDate < today)
    return "overdue";
  return invoice.status;
}

/** Generic labels (invoice wording). Use statusLabel(type, status) from doc-types for per-type wording. */
export const STATUS_LABEL: Record<DisplayStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  overdue: "Overdue",
  paid: "Paid",
  void: "Void",
  accepted: "Accepted",
  declined: "Declined",
};

export const STATUS_ORDER: DisplayStatus[] = ["draft", "sent", "overdue", "accepted", "declined", "paid", "void"];

/** Problems that block sending a document, in the order a person should fix them. */
export function sendBlockers(invoice: Pick<Invoice, "clientId" | "lineItems"> & Partial<Pick<Invoice, "type">>): string[] {
  const problems: string[] = [];
  const party = docType(invoice.type).partyLabel.toLowerCase();
  if (!invoice.clientId) problems.push(party === "vendor" ? "Choose a vendor." : "Choose a client.");
  const realLines = invoice.lineItems.filter((l) => l.description.trim() !== "");
  if (realLines.length === 0) problems.push("Add at least one line item with a description.");
  return problems;
}
