"use client";

import { z } from "zod";
import { isISODate } from "@/lib/dates";
import { CURRENCY_CODES } from "@/lib/money";
import { getDb, now, SCHEMA_VERSION } from "./db";

/**
 * Export / import of the whole database as JSON.
 * An imported file is untrusted input: it is size-capped, parsed defensively,
 * validated field by field, and written in a single all-or-nothing transaction.
 */

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

const text = (max: number) => z.string().max(max);
const isoDate = z.string().refine(isISODate, "Expected a YYYY-MM-DD date");
const timestamp = z.iso.datetime();
const minor = z.number().int().safe();
const bps = z.number().int().min(0).max(10_000);
const currency = z.enum(CURRENCY_CODES as [string, ...string[]]);
const id = z.string().min(1).max(64);

const settingsSchema = z.object({
  id: z.literal("default"),
  name: text(200),
  email: text(200),
  phone: text(50),
  address: text(1000),
  taxId: text(50),
  defaultCurrency: currency,
  defaultPaymentTermsDays: z.number().int().min(0).max(365),
  defaultTaxRateBps: bps,
  invoicePrefix: text(20),
  nextInvoiceNumber: z.number().int().min(1).max(1_000_000_000),
  defaultNotes: text(5000),
  defaultTerms: text(5000),
  updatedAt: z.union([timestamp, z.literal("")]),
});

const snapshotSchema = z.object({
  name: text(200),
  email: text(200),
  phone: text(50),
  address: text(1000),
  taxId: text(50),
});

const clientSchema = snapshotSchema.extend({
  id,
  notes: text(5000),
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: timestamp.optional(),
});

const lineItemSchema = z.object({
  id,
  description: text(1000),
  quantity: z.number().min(0).max(1_000_000),
  unitPrice: minor.min(0),
  taxRateBps: bps,
});

const invoiceSchema = z.object({
  id,
  number: z.string().min(1).max(40),
  clientId: id.nullable(),
  clientSnapshot: snapshotSchema.nullable(),
  status: z.enum(["draft", "sent", "paid", "void"]),
  issueDate: isoDate,
  dueDate: isoDate,
  currency,
  lineItems: z.array(lineItemSchema).max(500),
  discount: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("percent"), bps }),
      z.object({ type: z.literal("fixed"), amount: minor.min(0) }),
    ])
    .nullable(),
  notes: text(5000),
  terms: text(5000),
  sentAt: timestamp.optional(),
  paidAt: timestamp.optional(),
  voidedAt: timestamp.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const paymentSchema = z.object({
  id,
  invoiceId: id,
  amount: minor,
  date: isoDate,
  method: z.enum(["bank", "cash", "card", "upi", "other"]).optional(),
  note: text(1000).optional(),
  createdAt: timestamp,
});

const backupSchema = z.object({
  app: z.literal("invo"),
  schemaVersion: z.literal(SCHEMA_VERSION),
  exportedAt: timestamp,
  data: z.object({
    settings: z.array(settingsSchema).max(1),
    clients: z.array(clientSchema).max(100_000),
    invoices: z.array(invoiceSchema).max(100_000),
    payments: z.array(paymentSchema).max(1_000_000),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

export async function exportBackup(): Promise<Blob> {
  const db = getDb();
  const backup = await db.transaction("r", db.settings, db.clients, db.invoices, db.payments, async () => ({
    app: "invo" as const,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now(),
    data: {
      settings: await db.settings.toArray(),
      clients: await db.clients.toArray(),
      invoices: await db.invoices.toArray(),
      payments: await db.payments.toArray(),
    },
  }));
  return new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
}

export function backupFileName(date = new Date()) {
  return `invo-backup-${date.toISOString().slice(0, 10)}.json`;
}

export type ParseResult =
  | { ok: true; backup: Backup; counts: { clients: number; invoices: number } }
  | { ok: false; error: string };

export async function parseBackupFile(file: File): Promise<ParseResult> {
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, error: "That file is larger than 10 MB. Choose an Invo backup file." };
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Choose a file exported from Invo." };
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.join(".") || "file";
    return { ok: false, error: `This isn't a valid Invo backup (${where}: ${issue?.message ?? "invalid"}).` };
  }
  const { data } = result.data;
  const numbers = new Set<string>();
  for (const inv of data.invoices) {
    if (numbers.has(inv.number)) return { ok: false, error: `The backup has two invoices numbered ${inv.number}.` };
    numbers.add(inv.number);
  }
  return {
    ok: true,
    backup: result.data,
    counts: { clients: data.clients.length, invoices: data.invoices.length },
  };
}

/** Replaces everything. All-or-nothing. */
export async function restoreBackup(backup: Backup) {
  const db = getDb();
  await db.transaction("rw", db.settings, db.clients, db.invoices, db.payments, async () => {
    await Promise.all([db.settings.clear(), db.clients.clear(), db.invoices.clear(), db.payments.clear()]);
    await db.settings.bulkAdd(backup.data.settings);
    await db.clients.bulkAdd(backup.data.clients);
    await db.invoices.bulkAdd(backup.data.invoices);
    await db.payments.bulkAdd(backup.data.payments);
  });
}
