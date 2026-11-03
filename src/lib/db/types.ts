import type { ISODate } from "@/lib/dates";
import type { Discount } from "@/lib/invoice-math";
import type { Minor } from "@/lib/money";

/** Entity types. Keep in sync with docs/architecture/data-model.md. */

export type ID = string;
export type ISOTimestamp = string;

export interface BusinessProfile {
  id: "default";
  name: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  defaultCurrency: string;
  defaultPaymentTermsDays: number;
  defaultTaxRateBps: number;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  defaultNotes: string;
  defaultTerms: string;
  updatedAt: ISOTimestamp;
}

export interface Client {
  id: ID;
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

export type InvoiceStatus = "draft" | "sent" | "paid" | "void";
/** What the UI shows: `overdue` is derived from a sent invoice past its due date. */
export type DisplayStatus = InvoiceStatus | "overdue";

export interface LineItem {
  id: ID;
  description: string;
  quantity: number;
  unitPrice: Minor;
  taxRateBps: number;
}

export interface Invoice {
  id: ID;
  number: string;
  clientId: ID | null;
  clientSnapshot: ClientSnapshot | null;
  status: InvoiceStatus;
  issueDate: ISODate;
  dueDate: ISODate;
  currency: string;
  lineItems: LineItem[];
  discount: Discount | null;
  notes: string;
  terms: string;
  sentAt?: ISOTimestamp;
  paidAt?: ISOTimestamp;
  voidedAt?: ISOTimestamp;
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
