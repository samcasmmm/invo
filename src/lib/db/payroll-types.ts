import type { ISODate } from "@/lib/core/dates";
import type { TemplateId } from "@/lib/billing/doc-types";
import type { Minor } from "@/lib/core/money";
import type { BusinessSnapshot, ID, ISOTimestamp } from "./types";

/** Payroll entities (phase B of docs/specs/v2-suite.md). */

export interface PayComponent {
  id: ID;
  label: string;
  amount: Minor;
}

export interface Employee {
  id: ID;
  businessId: ID;
  name: string;
  code: string;
  designation: string;
  department: string;
  dateOfJoining: ISODate | "";
  location: string;
  pan: string;
  uan: string;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  email: string;
  earnings: PayComponent[];
  deductions: PayComponent[];
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
  archivedAt?: ISOTimestamp;
}

export type EmployeeSnapshot = Omit<Employee, "businessId" | "earnings" | "deductions" | "createdAt" | "updatedAt" | "archivedAt">;

export interface Payslip {
  id: ID;
  businessId: ID;
  employeeId: ID;
  employeeSnapshot: EmployeeSnapshot | null;
  businessSnapshot: BusinessSnapshot | null;
  number: string;
  /** Pay period, "YYYY-MM". */
  period: string;
  totalDays: number;
  paidDays: number;
  currency: string;
  earnings: PayComponent[];
  deductions: PayComponent[];
  template: TemplateId;
  status: "draft" | "issued";
  notes: string;
  issuedAt?: ISOTimestamp;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}
