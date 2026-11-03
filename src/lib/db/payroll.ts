"use client";

import Dexie from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { todayISO } from "@/lib/core/dates";
import { daysInMonth, nextPeriod } from "@/lib/payroll/math";
import { businessSnapshot, formatDocNumber, getActiveBusiness, requireActiveBusiness } from "./businesses";
import { getDb, newId, now, requestPersistentStorage } from "./db";
import { normalizeBusiness } from "./defaults";
import type { Employee, EmployeeSnapshot, PayComponent, Payslip } from "./payroll-types";

export class PayrollError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

/* ------------------------------ employees ------------------------------ */

export type EmployeeInput = Omit<Employee, "id" | "businessId" | "createdAt" | "updatedAt" | "archivedAt">;

export const emptyEmployee: EmployeeInput = {
  name: "",
  code: "",
  designation: "",
  department: "",
  dateOfJoining: "",
  location: "",
  pan: "",
  uan: "",
  bankName: "",
  accountNumber: "",
  ifsc: "",
  email: "",
  earnings: [],
  deductions: [],
};

const byName = (a: Employee, b: Employee) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export function useEmployees(): Employee[] | undefined {
  return useLiveQuery(async () => {
    const b = await getActiveBusiness();
    if (!b) return [];
    return (await getDb().employees.where("businessId").equals(b.id).toArray()).sort(byName);
  }, []);
}

export function useEmployee(id: string | null | undefined): Employee | null | undefined {
  return useLiveQuery(async () => (id ? ((await getDb().employees.get(id)) ?? null) : null), [id]);
}

export async function createEmployee(input: EmployeeInput): Promise<Employee> {
  const b = await requireActiveBusiness();
  const ts = now();
  const e: Employee = { ...input, id: newId(), businessId: b.id, createdAt: ts, updatedAt: ts };
  await getDb().employees.add(e);
  requestPersistentStorage();
  return e;
}

export async function updateEmployee(id: string, patch: Partial<EmployeeInput>) {
  await getDb().employees.update(id, { ...patch, updatedAt: now() });
}

export async function setEmployeeArchived(id: string, archived: boolean) {
  const db = getDb();
  if (archived) await db.employees.update(id, { archivedAt: now(), updatedAt: now() });
  else
    await db.employees
      .where("id")
      .equals(id)
      .modify((e) => {
        delete e.archivedAt;
        e.updatedAt = now();
      });
}

export async function deleteEmployee(id: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const db = getDb();
  return db.transaction("rw", db.employees, db.payslips, async () => {
    const count = await db.payslips.where("employeeId").equals(id).count();
    if (count) return { ok: false as const, reason: `This employee has ${count} payslip${count === 1 ? "" : "s"}. Archive instead.` };
    await db.employees.delete(id);
    return { ok: true as const };
  });
}

export function employeeSnapshot(e: Employee): EmployeeSnapshot {
  const { businessId: _b, earnings: _e, deductions: _d, createdAt: _c, updatedAt: _u, archivedAt: _a, ...snap } = e;
  void [_b, _e, _d, _c, _u, _a];
  return snap;
}

export function copyComponents(list: PayComponent[]): PayComponent[] {
  return list.map((c) => ({ ...c, id: newId() }));
}

/* ------------------------------- payslips ------------------------------- */

export type PayslipPatch = Partial<
  Pick<
    Payslip,
    "employeeId" | "number" | "period" | "totalDays" | "paidDays" | "currency" | "earnings" | "deductions" | "notes" | "template"
  >
>;

const newestFirst = (a: Payslip, b: Payslip) => b.period.localeCompare(a.period) || b.number.localeCompare(a.number);

export function usePayslips(): Payslip[] | undefined {
  return useLiveQuery(async () => {
    const b = await getActiveBusiness();
    if (!b) return [];
    return (await getDb().payslips.where("businessId").equals(b.id).toArray()).sort(newestFirst);
  }, []);
}

export function usePayslip(id: string): Payslip | null | undefined {
  return useLiveQuery(async () => (await getDb().payslips.get(id)) ?? null, [id]);
}

async function numberTaken(businessId: string, number: string, exceptId?: string) {
  const hit = await getDb().payslips.where("[businessId+number]").equals([businessId, number]).first();
  return Boolean(hit && hit.id !== exceptId);
}

async function allocateNumber(businessId: string): Promise<string> {
  const db = getDb();
  const b = normalizeBusiness((await db.businesses.get(businessId))!);
  const { prefix } = b.numbering.payslip;
  let n = b.numbering.payslip.next;
  let number = formatDocNumber(prefix, n);
  while (await numberTaken(b.id, number)) number = formatDocNumber(prefix, ++n);
  await db.businesses.update(b.id, { numbering: { ...b.numbering, payslip: { prefix, next: n + 1 } }, updatedAt: now() });
  return number;
}

export async function createPayslip(opts: { employeeId?: string; period?: string; from?: Partial<Payslip> } = {}): Promise<Payslip> {
  const db = getDb();
  const slip = await db.transaction("rw", db.settings, db.businesses, db.employees, db.payslips, async () => {
    const b = await requireActiveBusiness();
    const employee = opts.employeeId ? await db.employees.get(opts.employeeId) : undefined;
    const period = opts.period ?? todayISO().slice(0, 7);
    const days = daysInMonth(period);
    const ts = now();
    const p: Payslip = {
      id: newId(),
      businessId: b.id,
      employeeId: employee?.id ?? "",
      employeeSnapshot: null,
      businessSnapshot: null,
      number: await allocateNumber(b.id),
      period,
      totalDays: days,
      paidDays: days,
      currency: b.defaultCurrency,
      earnings: employee ? copyComponents(employee.earnings) : [],
      deductions: employee ? copyComponents(employee.deductions) : [],
      template: b.templates.payslip ?? "modern",
      status: "draft",
      notes: "",
      createdAt: ts,
      updatedAt: ts,
      ...opts.from,
    };
    await db.payslips.add(p);
    return p;
  });
  requestPersistentStorage();
  return slip;
}

export async function updatePayslipDraft(id: string, patch: PayslipPatch) {
  const db = getDb();
  try {
    await db.transaction("rw", db.payslips, async () => {
      const cur = await db.payslips.get(id);
      if (!cur) throw new PayrollError("This payslip no longer exists.");
      if (cur.status !== "draft") throw new PayrollError("Only drafts can be edited. Revert it to a draft first.");
      if (patch.number !== undefined) {
        const number = patch.number.trim();
        if (!number) throw new PayrollError("Number is required.", "number");
        if (await numberTaken(cur.businessId, number, id)) throw new PayrollError(`${number} is already used.`, "number");
        patch = { ...patch, number };
      }
      await db.payslips.update(id, { ...patch, updatedAt: now() });
    });
  } catch (err) {
    if (err instanceof Dexie.ConstraintError) throw new PayrollError("That number is already in use.", "number");
    throw err;
  }
}

export async function setPayslipTemplate(id: string, template: Payslip["template"]) {
  await getDb().payslips.update(id, { template, updatedAt: now() });
}

export async function issuePayslip(id: string) {
  const db = getDb();
  await db.transaction("rw", db.payslips, db.employees, db.businesses, async () => {
    const p = await db.payslips.get(id);
    if (!p) throw new PayrollError("This payslip no longer exists.");
    if (p.status !== "draft") throw new PayrollError("This payslip is already issued.");
    const e = p.employeeId ? await db.employees.get(p.employeeId) : undefined;
    if (!e) throw new PayrollError("Choose an employee.");
    if (p.earnings.length === 0) throw new PayrollError("Add at least one earning.");
    const b = await db.businesses.get(p.businessId);
    await db.payslips.update(id, {
      status: "issued",
      issuedAt: now(),
      employeeSnapshot: employeeSnapshot(e),
      businessSnapshot: b ? businessSnapshot(b) : null,
      updatedAt: now(),
    });
  });
}

export async function revertPayslip(id: string) {
  await getDb().payslips.update(id, {
    status: "draft",
    issuedAt: undefined,
    employeeSnapshot: null,
    businessSnapshot: null,
    updatedAt: now(),
  });
}

export async function deletePayslip(id: string) {
  const p = await getDb().payslips.get(id);
  if (p?.status === "issued") throw new PayrollError("Issued payslips can't be deleted. Revert it to a draft first.");
  await getDb().payslips.delete(id);
}

/** Same employee and pay structure, next month. */
export async function copyToNextMonth(id: string): Promise<Payslip> {
  const src = await getDb().payslips.get(id);
  if (!src) throw new PayrollError("This payslip no longer exists.");
  const period = nextPeriod(src.period);
  const days = daysInMonth(period);
  return createPayslip({
    employeeId: src.employeeId || undefined,
    period,
    from: {
      earnings: copyComponents(src.earnings),
      deductions: copyComponents(src.deductions),
      template: src.template,
      currency: src.currency,
      notes: src.notes,
      totalDays: days,
      paidDays: days,
    },
  });
}
