/**
 * Billing document types share one engine (ADR 0004). Everything that differs
 * between an invoice, a quotation, a receipt, and a purchase order lives here.
 */

export const DOC_TYPE_IDS = ["invoice", "quotation", "receipt", "purchase-order"] as const;
export type DocType = (typeof DOC_TYPE_IDS)[number];

/** Everything with its own number series and default template: billing types + payslips. */
export const NUMBERED_KINDS = [...DOC_TYPE_IDS, "payslip"] as const;
export type NumberedKind = (typeof NUMBERED_KINDS)[number];

export const KIND_LABEL: Record<NumberedKind, string> = {
  invoice: "Invoice",
  quotation: "Quotation",
  receipt: "Receipt",
  "purchase-order": "Purchase order",
  payslip: "Payslip",
};

export const KIND_PREFIX: Record<NumberedKind, string> = {
  invoice: "INV-",
  quotation: "QUO-",
  receipt: "RCT-",
  "purchase-order": "PO-",
  payslip: "PS-",
};

export const TEMPLATE_IDS = ["modern", "classic", "minimal"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TEMPLATES: Record<TemplateId, { label: string; description: string }> = {
  modern: { label: "Modern", description: "Accent band, big amount due, clean rules" },
  classic: { label: "Classic", description: "Bordered boxes and a gridded table" },
  minimal: { label: "Minimal", description: "Monochrome, lots of whitespace" },
};

/** Stored statuses. `overdue` / `expired` are derived for display, never stored. */
export type StoredStatus = "draft" | "sent" | "paid" | "void" | "accepted" | "declined";
export type DisplayStatus = StoredStatus | "overdue";

export interface DocTypeConfig {
  id: DocType;
  label: string;
  plural: string;
  slug: string; // for URLs and copy
  prefix: string;
  /** Who the document is addressed to. */
  partyLabel: string;
  /** Second date field. null = only an issue date. */
  date2: { label: string; docLabel: string; defaultDays: number } | null;
  /** Primary amount line on the document. */
  amountLabel: string;
  /** What "sent" means for this type. */
  sendVerb: string;
  statusLabel: Partial<Record<DisplayStatus, string>>;
  /** Display statuses offered as list filters, in order. */
  filters: DisplayStatus[];
  /** Sent documents past date2 become `overdue` (shown with statusLabel.overdue). */
  derivesOverdue: boolean;
}

export const DOC_TYPES: Record<DocType, DocTypeConfig> = {
  invoice: {
    id: "invoice",
    label: "Invoice",
    plural: "Invoices",
    slug: "invoice",
    prefix: "INV-",
    partyLabel: "Bill to",
    date2: { label: "Due date", docLabel: "Date due", defaultDays: 14 },
    amountLabel: "Amount due",
    sendVerb: "Mark as sent",
    statusLabel: { draft: "Draft", sent: "Sent", overdue: "Overdue", paid: "Paid", void: "Void" },
    filters: ["draft", "sent", "overdue", "paid", "void"],
    derivesOverdue: true,
  },
  quotation: {
    id: "quotation",
    label: "Quotation",
    plural: "Quotations",
    slug: "quotation",
    prefix: "QUO-",
    partyLabel: "Quote for",
    date2: { label: "Valid until", docLabel: "Valid until", defaultDays: 30 },
    amountLabel: "Quoted total",
    sendVerb: "Mark as sent",
    statusLabel: {
      draft: "Draft",
      sent: "Sent",
      overdue: "Expired",
      accepted: "Accepted",
      declined: "Declined",
      void: "Void",
    },
    filters: ["draft", "sent", "overdue", "accepted", "declined"],
    derivesOverdue: true,
  },
  receipt: {
    id: "receipt",
    label: "Receipt",
    plural: "Receipts",
    slug: "receipt",
    prefix: "RCT-",
    partyLabel: "Received from",
    date2: null,
    amountLabel: "Amount received",
    sendVerb: "Issue receipt",
    statusLabel: { draft: "Draft", sent: "Issued", void: "Void" },
    filters: ["draft", "sent", "void"],
    derivesOverdue: false,
  },
  "purchase-order": {
    id: "purchase-order",
    label: "Purchase order",
    plural: "Purchase orders",
    slug: "purchase order",
    prefix: "PO-",
    partyLabel: "Vendor",
    date2: { label: "Delivery date", docLabel: "Deliver by", defaultDays: 7 },
    amountLabel: "Order total",
    sendVerb: "Issue PO",
    statusLabel: { draft: "Draft", sent: "Issued", paid: "Fulfilled", void: "Cancelled" },
    filters: ["draft", "sent", "paid", "void"],
    derivesOverdue: false,
  },
};

export function docType(type: DocType | undefined): DocTypeConfig {
  return DOC_TYPES[type ?? "invoice"] ?? DOC_TYPES.invoice;
}

export function isDocType(value: unknown): value is DocType {
  return typeof value === "string" && (DOC_TYPE_IDS as readonly string[]).includes(value);
}

export function statusLabel(type: DocType, status: DisplayStatus): string {
  return docType(type).statusLabel[status] ?? status;
}
