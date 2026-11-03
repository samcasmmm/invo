import type { Metadata } from "next";
import { SalaryCalculator } from "@/features/payroll/salary-calculator";

export const metadata: Metadata = { title: "Salary breakup" };

export default function SalaryCalculatorPage() {
  return <SalaryCalculator />;
}
