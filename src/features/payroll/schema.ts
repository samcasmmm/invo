import { z } from 'zod';
import { isISODate } from '@/lib/core/dates';
import type { PayComponent } from '@/lib/db/payroll-types';
import { parseMoney, toInputString } from '@/lib/core/money';

export const componentSchema = z.object({
  id: z.string(),
  label: z.string().trim().min(1, 'Name this line.').max(100),
  amount: z.string().refine((v) => {
    if (v.trim() === '') return true;
    const m = parseMoney(v);
    return m !== null && m >= 0;
  }, 'Enter an amount like 12,500.'),
});

export type ComponentValues = z.infer<typeof componentSchema>;

export const toComponentValues = (list: PayComponent[]): ComponentValues[] =>
  list.map((c) => ({ id: c.id, label: c.label, amount: c.amount ? toInputString(c.amount) : '' }));

export const fromComponentValues = (list: ComponentValues[]): PayComponent[] =>
  list.map((c) => ({ id: c.id, label: c.label.trim(), amount: parseMoney(c.amount) ?? 0 }));

/** Lenient conversion while typing (live totals). */
export const looseComponents = (list: Partial<ComponentValues>[] | undefined): PayComponent[] =>
  (list ?? []).map((c, i) => ({ id: c.id ?? String(i), label: c.label ?? '', amount: Math.max(parseMoney(c.amount ?? '') ?? 0, 0) }));

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email address, or leave it blank.');

export const employeeFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the employee's name.").max(200),
  code: z.string().trim().max(50),
  designation: z.string().trim().max(100),
  department: z.string().trim().max(100),
  dateOfJoining: z.string().refine((v) => v === '' || isISODate(v), 'Pick a valid date.'),
  location: z.string().trim().max(100),
  email: optionalEmail,
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'PAN looks like ABCDE1234F.'),
  uan: z.string().trim().max(20),
  bankName: z.string().trim().max(100),
  accountNumber: z.string().trim().max(40),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), 'IFSC looks like HDFC0001234.'),
  earnings: z.array(componentSchema).max(50),
  deductions: z.array(componentSchema).max(50),
});

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

/** A typical starting structure for a new employee. */
export const STARTER_EARNINGS = ['Basic', 'House Rent Allowance', 'Special Allowance'];
export const STARTER_DEDUCTIONS = ['Provident Fund', 'Professional Tax'];
