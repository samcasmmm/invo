import type { ISODate } from "./dates";
import type { DisplayStatus, Invoice } from "./db/types";

export function displayStatus(invoice: Pick<Invoice, "status" | "dueDate">, today: ISODate): DisplayStatus {
  if (invoice.status === "sent" && invoice.dueDate < today) return "overdue";
  return invoice.status;
}

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  overdue: "Overdue",
  paid: "Paid",
  void: "Void",
};

export const STATUS_ORDER: DisplayStatus[] = ["draft", "sent", "overdue", "paid", "void"];

/** Problems that block sending an invoice, in the order a person should fix them. */
export function sendBlockers(invoice: Pick<Invoice, "clientId" | "lineItems">): string[] {
  const problems: string[] = [];
  if (!invoice.clientId) problems.push("Choose a client.");
  const realLines = invoice.lineItems.filter((l) => l.description.trim() !== "");
  if (realLines.length === 0) problems.push("Add at least one line item with a description.");
  return problems;
}
