import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computeInvoiceTotals } from "@/lib/billing/math";
import { displayStatus } from "@/lib/billing/status";
import { InvoDB } from "./db";
import { deleteSampleData, hasSampleData, seedSampleData } from "./seed";

const TODAY = "2026-11-03";
let db: InvoDB;

beforeEach(async () => {
  db = new InvoDB();
  await db.open(); // fresh install: one empty business of the user's own
});

afterEach(async () => {
  db.close();
  await Dexie.delete("invo");
});

describe("sample data", () => {
  it("adds two flagged businesses with documents in every status and switches to the first", async () => {
    const [mine] = await db.businesses.toArray();
    const result = await seedSampleData(db, TODAY);

    const businesses = await db.businesses.toArray();
    expect(businesses).toHaveLength(3);
    expect(businesses.filter((b) => b.seed)).toHaveLength(2);
    expect((await db.settings.get("app"))?.activeBusinessId).toBe(result.activeBusinessId);

    const docs = await db.invoices.where("businessId").equals(result.activeBusinessId).toArray();
    const statuses = new Set(docs.map((d) => `${d.type}:${displayStatus(d, TODAY)}`));
    for (const s of ["invoice:paid", "invoice:overdue", "invoice:sent", "invoice:draft", "invoice:void",
      "quotation:accepted", "quotation:declined", "quotation:overdue", "quotation:sent",
      "receipt:sent", "purchase-order:paid", "purchase-order:sent", "purchase-order:draft"]) {
      expect(statuses, s).toContain(s);
    }
    expect(await db.employees.count()).toBe(3);
    expect(await db.payslips.count()).toBe(4);
    expect(mine.seed).toBeUndefined();
  });

  it("keeps receipts equal to the invoices they confirm, and numbering continues after the samples", async () => {
    const { activeBusinessId } = await seedSampleData(db, TODAY);
    const docs = await db.invoices.where("businessId").equals(activeBusinessId).toArray();
    const byNumber = new Map(docs.filter((d) => d.type === "invoice").map((d) => [d.number, d]));
    for (const r of docs.filter((d) => d.type === "receipt")) {
      const ref = r.lineItems[0].description.match(/INV-\d+/)![0];
      expect(computeInvoiceTotals(r).total).toBe(computeInvoiceTotals(byNumber.get(ref)!).total);
    }
    const studio = (await db.businesses.get(activeBusinessId))!;
    expect(studio.numbering.invoice.next).toBe(docs.filter((d) => d.type === "invoice").length + 1);
    expect(studio.numbering.payslip.next).toBe(5);
  });

  it("refuses to load twice", async () => {
    await seedSampleData(db, TODAY);
    await expect(seedSampleData(db, TODAY)).rejects.toThrow(/already loaded/);
  });

  it("deletes only sample data and returns to the user's business", async () => {
    const [mine] = await db.businesses.toArray();
    await db.clients.add({
      id: "my-client", businessId: mine.id, name: "My real client", email: "", phone: "", address: "",
      taxId: "", notes: "", createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z",
    });
    await seedSampleData(db, TODAY);
    expect(await hasSampleData(db)).toBe(true);

    const { removed } = await deleteSampleData(db);
    expect(removed).toBe(2);
    expect(await hasSampleData(db)).toBe(false);
    expect((await db.businesses.toArray()).map((b) => b.id)).toEqual([mine.id]);
    expect(await db.clients.toArray()).toHaveLength(1);
    expect(await db.invoices.count()).toBe(0);
    expect(await db.employees.count()).toBe(0);
    expect(await db.payslips.count()).toBe(0);
    expect((await db.settings.get("app"))?.activeBusinessId).toBe(mine.id);
  });

  it("creates an empty business if only sample data existed", async () => {
    const [mine] = await db.businesses.toArray();
    await db.businesses.delete(mine.id);
    await seedSampleData(db, TODAY);
    await deleteSampleData(db);
    const left = await db.businesses.toArray();
    expect(left).toHaveLength(1);
    expect(left[0].seed).toBeUndefined();
    expect((await db.settings.get("app"))?.activeBusinessId).toBe(left[0].id);
  });
});
