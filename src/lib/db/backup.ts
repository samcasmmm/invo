"use client";

import { z } from "zod";
import { isISODate } from "@/lib/core/dates";
import { DOC_TYPE_IDS, NUMBERED_KINDS, TEMPLATE_IDS } from "@/lib/billing/doc-types";
import { CURRENCY_CODES } from "@/lib/core/money";
import { getDb, now, SCHEMA_VERSION } from "./db";
import { newBusiness, normalizeBusiness } from "./defaults";
import type { Business } from "./types";

/**
 * Export / import of the whole database (every business) as JSON.
 * An imported file is untrusted input: it is size-capped, parsed defensively,
 * validated field by field, and written in a single all-or-nothing transaction.
 * v1 backups (single business) are upgraded on import.
 */

export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

const text = (max: number) => z.string().max(max);
const isoDate = z.string().refine(isISODate, "Expected a YYYY-MM-DD date");
const timestamp = z.iso.datetime();
const minor = z.number().int().safe();
const bps = z.number().int().min(0).max(10_000);
const currency = z.enum(CURRENCY_CODES as [string, ...string[]]);
const id = z.string().min(1).max(64);
const docTypeSchema = z.enum(DOC_TYPE_IDS);
const templateSchema = z.enum(TEMPLATE_IDS);
const numbering = z.object({ prefix: text(20), next: z.number().int().min(1).max(1_000_000_000) });

const profileFields = {
  name: text(200),
  email: text(200),
  phone: text(50),
  address: text(1000),
  taxId: text(50),
  defaultCurrency: currency,
  defaultPaymentTermsDays: z.number().int().min(0).max(365),
  defaultTaxRateBps: bps,
  defaultNotes: text(5000),
  defaultTerms: text(5000),
};

const businessSchema = z.object({
  id,
  ...profileFields,
  numbering: z.partialRecord(z.enum(NUMBERED_KINDS), numbering),
  templates: z.partialRecord(z.enum(NUMBERED_KINDS), templateSchema),
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: timestamp.optional(),
  seed: z.boolean().optional(),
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
  businessId: id,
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
  businessId: id,
  type: docTypeSchema,
  template: templateSchema,
  number: z.string().min(1).max(40),
  clientId: id.nullable(),
  clientSnapshot: snapshotSchema.nullable(),
  businessSnapshot: snapshotSchema.nullable(),
  status: z.enum(["draft", "sent", "paid", "void", "accepted", "declined"]),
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
  sourceId: id.optional(),
  convertedToId: id.optional(),
  sentAt: timestamp.optional(),
  paidAt: timestamp.optional(),
  voidedAt: timestamp.optional(),
  decidedAt: timestamp.optional(),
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

const payComponent = z.object({ id, label: text(100), amount: minor.min(0) });

const employeeFields = {
  id,
  name: text(200),
  code: text(50),
  designation: text(100),
  department: text(100),
  dateOfJoining: z.union([isoDate, z.literal("")]),
  location: text(100),
  pan: text(20),
  uan: text(20),
  bankName: text(100),
  accountNumber: text(40),
  ifsc: text(20),
  email: text(200),
};

const employeeSchema = z.object({
  ...employeeFields,
  businessId: id,
  earnings: z.array(payComponent).max(50),
  deductions: z.array(payComponent).max(50),
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: timestamp.optional(),
});

const payslipSchema = z.object({
  id,
  businessId: id,
  employeeId: id,
  employeeSnapshot: z.object(employeeFields).nullable(),
  businessSnapshot: snapshotSchema.nullable(),
  number: z.string().min(1).max(40),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  totalDays: z.number().int().min(1).max(31),
  paidDays: z.number().min(0).max(31),
  currency,
  earnings: z.array(payComponent).max(50),
  deductions: z.array(payComponent).max(50),
  template: templateSchema,
  status: z.enum(["draft", "issued"]),
  notes: text(5000),
  issuedAt: timestamp.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const backupV2 = z.object({
  app: z.literal("invo"),
  schemaVersion: z.literal(2),
  exportedAt: timestamp,
  data: z.object({
    activeBusinessId: id.nullable(),
    businesses: z.array(businessSchema).min(1).max(100),
    clients: z.array(clientSchema).max(100_000),
    invoices: z.array(invoiceSchema).max(100_000),
    payments: z.array(paymentSchema).max(1_000_000),
    employees: z.array(employeeSchema).max(100_000),
    payslips: z.array(payslipSchema).max(1_000_000),
  }),
});

/** v1 (MVP) backups: one business in `settings`, invoices without type/business. */
const backupV1 = z.object({
  app: z.literal("invo"),
  schemaVersion: z.literal(1),
  exportedAt: timestamp,
  data: z.object({
    settings: z
      .array(
        z.object({
          id: z.literal("default"),
          ...profileFields,
          invoicePrefix: text(20),
          nextInvoiceNumber: z.number().int().min(1),
          updatedAt: z.union([timestamp, z.literal("")]),
        }),
      )
      .max(1),
    clients: z.array(clientSchema.omit({ businessId: true })).max(100_000),
    invoices: z
      .array(invoiceSchema.omit({ businessId: true, type: true, template: true, businessSnapshot: true }))
      .max(100_000),
    payments: z.array(paymentSchema).max(1_000_000),
  }),
});

export type Backup = z.infer<typeof backupV2>;

function upgradeV1(v1: z.infer<typeof backupV1>): Backup {
  const ts = now();
  const bid = crypto.randomUUID();
  const s = v1.data.settings[0];
  const business = newBusiness(bid, ts);
  if (s) {
    for (const key of Object.keys(profileFields) as (keyof typeof profileFields)[]) {
      (business as unknown as Record<string, unknown>)[key] = s[key];
    }
    business.numbering.invoice = { prefix: s.invoicePrefix, next: s.nextInvoiceNumber };
  }
  return {
    app: "invo",
    schemaVersion: 2,
    exportedAt: v1.exportedAt,
    data: {
      activeBusinessId: bid,
      businesses: [business],
      clients: v1.data.clients.map((c) => ({ ...c, businessId: bid })),
      invoices: v1.data.invoices.map((i) => ({
        ...i,
        businessId: bid,
        type: "invoice" as const,
        template: "modern" as const,
        businessSnapshot: null,
      })),
      payments: v1.data.payments,
      employees: [],
      payslips: [],
    },
  };
}

export async function exportBackup(): Promise<Blob> {
  const db = getDb();
  const tables = [db.settings, db.businesses, db.clients, db.invoices, db.payments, db.employees, db.payslips];
  const backup: Backup = await db.transaction("r", tables, async () => ({
    app: "invo" as const,
    schemaVersion: SCHEMA_VERSION as 2,
    exportedAt: now(),
    data: {
      activeBusinessId: (await db.settings.get("app"))?.activeBusinessId ?? null,
      businesses: await db.businesses.toArray(),
      clients: await db.clients.toArray(),
      invoices: await db.invoices.toArray(),
      payments: await db.payments.toArray(),
      employees: await db.employees.toArray(),
      payslips: await db.payslips.toArray(),
    },
  }));
  return new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
}

export function backupFileName(date = new Date()) {
  return `invo-backup-${date.toISOString().slice(0, 10)}.json`;
}

export type ParseResult =
  | { ok: true; backup: Backup; counts: { businesses: number; clients: number; documents: number } }
  | { ok: false; error: string };

export async function parseBackupFile(file: File): Promise<ParseResult> {
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, error: "That file is larger than 20 MB. Choose an Invo backup file." };
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: "That file isn't valid JSON. Choose a file exported from Invo." };
  }
  const version = (json as { schemaVersion?: unknown } | null)?.schemaVersion;
  const result = version === 1 ? backupV1.safeParse(json) : backupV2.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.join(".") || "file";
    return { ok: false, error: `This isn't a valid Invo backup (${where}: ${issue?.message ?? "invalid"}).` };
  }
  const backup = result.data.schemaVersion === 1 ? upgradeV1(result.data) : result.data;
  const { data } = backup;

  const businessIds = new Set(data.businesses.map((b) => b.id));
  const numbers = new Set<string>();
  for (const inv of data.invoices) {
    if (!businessIds.has(inv.businessId)) return { ok: false, error: `Document ${inv.number} belongs to a missing business.` };
    const key = `${inv.businessId}|${inv.type}|${inv.number}`;
    if (numbers.has(key)) return { ok: false, error: `The backup has two documents numbered ${inv.number}.` };
    numbers.add(key);
  }
  return {
    ok: true,
    backup,
    counts: { businesses: data.businesses.length, clients: data.clients.length, documents: data.invoices.length + data.payslips.length },
  };
}

/** Replaces everything. All-or-nothing. */
export async function restoreBackup(backup: Backup) {
  const db = getDb();
  const { data } = backup;
  const tables = [db.settings, db.businesses, db.clients, db.invoices, db.payments, db.employees, db.payslips];
  await db.transaction("rw", tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
    await db.businesses.bulkAdd(data.businesses.map((b) => normalizeBusiness(b as Business)));
    await db.settings.put({ id: "app", activeBusinessId: data.activeBusinessId ?? data.businesses[0].id });
    await db.clients.bulkAdd(data.clients);
    await db.invoices.bulkAdd(data.invoices);
    await db.payments.bulkAdd(data.payments);
    await db.employees.bulkAdd(data.employees);
    await db.payslips.bulkAdd(data.payslips);
  });
}
