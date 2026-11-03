import Dexie, { type EntityTable } from "dexie";
import type { BusinessProfile, Client, Invoice, Payment } from "./types";

/**
 * The one IndexedDB database. Browser-only: import from 'use client' modules.
 * Schema changes add a new `this.version(n)`; never edit a shipped version.
 */
export class InvoDB extends Dexie {
  settings!: EntityTable<BusinessProfile, "id">;
  clients!: EntityTable<Client, "id">;
  invoices!: EntityTable<Invoice, "id">;
  payments!: EntityTable<Payment, "id">;

  constructor() {
    super("invo");
    this.version(1).stores({
      settings: "id",
      clients: "id, name, email, updatedAt, archivedAt",
      invoices: "id, &number, clientId, status, issueDate, dueDate, updatedAt",
      payments: "id, invoiceId, date",
    });
  }
}

export const SCHEMA_VERSION = 1;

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
