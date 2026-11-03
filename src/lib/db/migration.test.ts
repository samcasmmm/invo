import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { InvoDB } from "./db";
import { parseBackupFile } from "./backup";

const ts = "2026-11-01T10:00:00.000Z";

async function seedV1() {
  const v1 = new Dexie("invo");
  v1.version(1).stores({
    settings: "id",
    clients: "id, name, email, updatedAt, archivedAt",
    invoices: "id, &number, clientId, status, issueDate, dueDate, updatedAt",
    payments: "id, invoiceId, date",
  });
  await v1.open();
  await v1.table("settings").put({
    id: "default",
    name: "Northwind Studio",
    email: "billing@northwind.studio",
    phone: "",
    address: "Mumbai",
    taxId: "27ABCDE1234F1Z5",
    defaultCurrency: "INR",
    defaultPaymentTermsDays: 30,
    defaultTaxRateBps: 1800,
    invoicePrefix: "NW-",
    nextInvoiceNumber: 8,
    defaultNotes: "",
    defaultTerms: "",
    updatedAt: ts,
  });
  await v1.table("clients").add({
    id: "c1", name: "Acme", email: "", phone: "", address: "", taxId: "", notes: "", createdAt: ts, updatedAt: ts,
  });
  await v1.table("invoices").add({
    id: "i1", number: "NW-0007", clientId: "c1", clientSnapshot: null, status: "sent",
    issueDate: "2026-11-01", dueDate: "2026-11-15", currency: "INR",
    lineItems: [{ id: "l1", description: "Design", quantity: 1, unitPrice: 100000, taxRateBps: 1800 }],
    discount: null, notes: "", terms: "", createdAt: ts, updatedAt: ts,
  });
  v1.close();
}

afterEach(async () => {
  await Dexie.delete("invo");
});

describe("schema v1 → v2 migration", () => {
  it("moves the single business, clients, and invoices into a workspace", async () => {
    await seedV1();
    const db = new InvoDB();
    await db.open();

    const businesses = await db.businesses.toArray();
    expect(businesses).toHaveLength(1);
    const [b] = businesses;
    expect(b).toMatchObject({ name: "Northwind Studio", taxId: "27ABCDE1234F1Z5", defaultTaxRateBps: 1800 });
    expect(b.numbering.invoice).toEqual({ prefix: "NW-", next: 8 });
    expect(b.numbering.quotation).toEqual({ prefix: "QUO-", next: 1 });

    expect(await db.settings.get("app")).toEqual({ id: "app", activeBusinessId: b.id });
    expect(await db.settings.get("default" as never)).toBeUndefined();

    const client = await db.clients.get("c1");
    expect(client?.businessId).toBe(b.id);

    const inv = await db.invoices.get("i1");
    expect(inv).toMatchObject({ businessId: b.id, type: "invoice", template: "modern", number: "NW-0007" });

    // The new compound unique index is usable.
    const hit = await db.invoices.where("[businessId+type+number]").equals([b.id, "invoice", "NW-0007"]).first();
    expect(hit?.id).toBe("i1");
    db.close();
  });

  it("creates one empty business on a fresh install", async () => {
    const db = new InvoDB();
    await db.open();
    const businesses = await db.businesses.toArray();
    expect(businesses).toHaveLength(1);
    expect((await db.settings.get("app"))?.activeBusinessId).toBe(businesses[0].id);
    db.close();
  });
});

describe("backup import", () => {
  it("upgrades a v1 backup file", async () => {
    const v1 = {
      app: "invo",
      schemaVersion: 1,
      exportedAt: ts,
      data: {
        settings: [
          {
            id: "default", name: "Old Co", email: "", phone: "", address: "", taxId: "",
            defaultCurrency: "INR", defaultPaymentTermsDays: 14, defaultTaxRateBps: 0,
            invoicePrefix: "INV-", nextInvoiceNumber: 3, defaultNotes: "", defaultTerms: "", updatedAt: ts,
          },
        ],
        clients: [],
        invoices: [],
        payments: [],
      },
    };
    const file = new File([JSON.stringify(v1)], "old.json", { type: "application/json" });
    const result = await parseBackupFile(file);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.schemaVersion).toBe(2);
    expect(result.backup.data.businesses[0]).toMatchObject({ name: "Old Co", numbering: { invoice: { prefix: "INV-", next: 3 } } });
  });

  it("rejects junk", async () => {
    const result = await parseBackupFile(new File(["{\"app\":\"evil\"}"], "x.json"));
    expect(result.ok).toBe(false);
  });
});
