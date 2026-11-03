import Dexie, { type EntityTable, type Table } from "dexie";
import { newBusiness } from "./defaults";
import type { AppSettings, Business, Client, Invoice, Payment } from "./types";
import type { Employee, Payslip } from "./payroll-types";

/**
 * The one IndexedDB database. Browser-only: import from 'use client' modules.
 * Schema changes add a new `this.version(n)`; never edit a shipped version.
 */
export class InvoDB extends Dexie {
  settings!: Table<AppSettings, string>;
  businesses!: EntityTable<Business, "id">;
  clients!: EntityTable<Client, "id">;
  invoices!: EntityTable<Invoice, "id">;
  payments!: EntityTable<Payment, "id">;
  employees!: EntityTable<Employee, "id">;
  payslips!: EntityTable<Payslip, "id">;

  constructor() {
    super("invo");

    // v1 — single business (shipped in the MVP).
    this.version(1).stores({
      settings: "id",
      clients: "id, name, email, updatedAt, archivedAt",
      invoices: "id, &number, clientId, status, issueDate, dueDate, updatedAt",
      payments: "id, invoiceId, date",
    });

    // v2 — business workspaces, billing document types, payroll. See docs/specs/v2-suite.md.
    this.version(2)
      .stores({
        settings: "id",
        businesses: "id, name, archivedAt",
        clients: "id, businessId, name, email, updatedAt, archivedAt",
        invoices: "id, businessId, type, &[businessId+type+number], clientId, status, issueDate, dueDate, updatedAt",
        payments: "id, invoiceId, date",
        employees: "id, businessId, name, archivedAt",
        payslips: "id, businessId, employeeId, period, &[businessId+number], updatedAt",
      })
      .upgrade(async (tx) => {
        const ts = new Date().toISOString();
        const old = (await tx.table("settings").get("default")) as Record<string, unknown> | undefined;
        const id = crypto.randomUUID();
        const business = newBusiness(id, ts);
        if (old) {
          for (const key of [
            "name",
            "email",
            "phone",
            "address",
            "taxId",
            "defaultCurrency",
            "defaultPaymentTermsDays",
            "defaultTaxRateBps",
            "defaultNotes",
            "defaultTerms",
          ] as const) {
            if (old[key] !== undefined) (business as unknown as Record<string, unknown>)[key] = old[key];
          }
          business.numbering.invoice = {
            prefix: typeof old.invoicePrefix === "string" ? old.invoicePrefix : "INV-",
            next: typeof old.nextInvoiceNumber === "number" ? old.nextInvoiceNumber : 1,
          };
        }
        await tx.table("businesses").add(business);
        await tx.table("settings").delete("default");
        await tx.table("settings").put({ id: "app", activeBusinessId: id } satisfies AppSettings);
        await tx
          .table("clients")
          .toCollection()
          .modify((c: Client) => {
            c.businessId = id;
          });
        await tx
          .table("invoices")
          .toCollection()
          .modify((inv: Invoice) => {
            inv.businessId = id;
            inv.type = "invoice";
            inv.template = "modern";
            inv.businessSnapshot ??= null;
          });
      });

    // Fresh install: start with one empty business so every screen has a workspace.
    this.on("populate", (tx) => {
      const ts = new Date().toISOString();
      const id = crypto.randomUUID();
      tx.table("businesses").add(newBusiness(id, ts));
      tx.table("settings").put({ id: "app", activeBusinessId: id } satisfies AppSettings);
    });
  }
}

export const SCHEMA_VERSION = 2;

let instance: InvoDB | null = null;

export function getDb(): InvoDB {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB is only available in the browser.");
  }
  instance ??= new InvoDB();
  return instance;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function now(): string {
  return new Date().toISOString();
}

let persistRequested = false;
/** Ask the browser not to evict our data under storage pressure. Called after writes. */
export function requestPersistentStorage() {
  if (persistRequested || typeof navigator === "undefined" || !navigator.storage?.persist) return;
  persistRequested = true;
  navigator.storage.persisted().then((already) => {
    if (!already) void navigator.storage.persist();
  });
}
