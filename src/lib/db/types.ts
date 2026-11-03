import type { ISODate } from "@/lib/core/dates";
import type { DisplayStatus, DocType, NumberedKind, StoredStatus, TemplateId } from "@/lib/billing/doc-types";
import type { Discount } from "@/lib/billing/math";
import type { Minor } from "@/lib/core/money";

/** Entity types. Keep in sync with docs/architecture/data-model.md and docs/specs/v2-suite.md. */

export type { DisplayStatus, DocType, TemplateId };
export type ID = string;
export type ISOTimestamp = string;

export interface Numbering {
  prefix: string;
  next: number;
}

/** A business is a workspace: it owns clients, employees, and documents. */
export interface Business {
  id: ID;
  name: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  defaultCurrency: string;
  defaultPaymentTermsDays: number;
  defaultTaxRateBps: number;
  defaultNotes: string;
  defaultTerms: string;
  numbering: Record<NumberedKind, Numbering>;
  templates: Record<NumberedKind, TemplateId>;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
  archivedAt?: ISOTimestamp;
  /** Created by "Load sample data"; removed by "Delete sample data". */
  seed?: boolean;
}

/** @deprecated v1 name; kept so older imports read naturally. */
export type BusinessProfile = Business;

export type BusinessSnapshot = Pick<Business, "name" | "email" | "phone" | "address" | "taxId">;

export interface AppSettings {
  id: "app";
  activeBusinessId: ID | null;
}

export interface Client {
  id: ID;
  businessId: ID;
  name: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  notes: string;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
  archivedAt?: ISOTimestamp;
}

export type ClientSnapshot = Pick<Client, "name" | "email" | "phone" | "address" | "taxId">;

export type InvoiceStatus = StoredStatus;

export interface LineItem {
  id: ID;
  description: string;
  quantity: number;
  unitPrice: Minor;
  taxRateBps: number;
}

/** A billing document: invoice, quotation, receipt, or purchase order. */
export interface Invoice {
  id: ID;
  businessId: ID;
  type: DocType;
  template: TemplateId;
  number: string;
  clientId: ID | null;
  clientSnapshot: ClientSnapshot | null;
  businessSnapshot: BusinessSnapshot | null;
  status: InvoiceStatus;
  issueDate: ISODate;
  dueDate: ISODate;
  currency: string;
  lineItems: LineItem[];
  discount: Discount | null;
  notes: string;
  terms: string;
  /** Quotation converted into this invoice, or invoice created from this quotation. */
  sourceId?: ID;
  convertedToId?: ID;
  sentAt?: ISOTimestamp;
  paidAt?: ISOTimestamp;
  voidedAt?: ISOTimestamp;
  decidedAt?: ISOTimestamp;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Payment {
  id: ID;
  invoiceId: ID;
  amount: Minor;
  date: ISODate;
  method?: "bank" | "cash" | "card" | "upi" | "other";
  note?: string;
  createdAt: ISOTimestamp;
}
