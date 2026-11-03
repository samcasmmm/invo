import { describe, expect, it } from "vitest";
import { computePayslip, daysInMonth, nextPeriod } from "@/lib/payroll/math";
import { computeSalary, DEFAULT_SALARY_INPUT } from "@/lib/payroll/salary";

const c = (label: string, rupees: number) => ({ id: label, label, amount: rupees * 100 });

describe("computePayslip", () => {
  // The user's sample payslip: 50,000 earnings, PT 200, net 49,800 for a full month.
  const sample = {
    earnings: [c("Basic", 12500), c("Dearness Allowance", 12500), c("Conveyance", 10000), c("House Rent", 12500), c("Special Allowance", 2500)],
    deductions: [c("PT", 200)],
  };

  it("matches the sample slip for a full month", () => {
    const t = computePayslip({ ...sample, totalDays: 30, paidDays: 30 });
    expect(t.grossEarned).toBe(5000000);
    expect(t.totalDeductions).toBe(20000);
    expect(t.netPay).toBe(4980000);
    expect(t.prorated).toBe(false);
  });

  it("prorates earnings by paid days, not deductions", () => {
    const t = computePayslip({ ...sample, totalDays: 30, paidDays: 15 });
    expect(t.earnings[0].earned).toBe(625000);
    expect(t.grossEarned).toBe(2500000);
    expect(t.netPay).toBe(2500000 - 20000);
    expect(t.prorated).toBe(true);
  });

  it("clamps paid days", () => {
    expect(computePayslip({ ...sample, totalDays: 30, paidDays: 45 }).grossEarned).toBe(5000000);
    expect(computePayslip({ ...sample, totalDays: 30, paidDays: -2 }).grossEarned).toBe(0);
  });
});

describe("periods", () => {
  it("knows month lengths", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2026-09")).toBe(30);
  });
  it("rolls to the next month", () => {
    expect(nextPeriod("2026-12")).toBe("2027-01");
    expect(nextPeriod("2026-09")).toBe("2026-10");
  });
});

describe("computeSalary", () => {
  it("splits ₹6 LPA with capped PF and PT", () => {
    const s = computeSalary(DEFAULT_SALARY_INPUT);
    expect(s.monthlyCtc).toBe(5000000);
    expect(s.basic).toBe(2000000); // 40%
    expect(s.hra).toBe(1000000); // 50% of basic
    expect(s.employerPf).toBe(180000); // 12% of 15,000 cap
    expect(s.gross).toBe(5000000 - 180000);
    expect(s.special).toBe(s.gross - s.basic - s.hra);
    expect(s.takeHome).toBe(s.gross - 180000 - 20000);
    expect(s.warning).toBeNull();
  });

  it("uses uncapped PF when asked", () => {
    const s = computeSalary({ ...DEFAULT_SALARY_INPUT, pfCapped: false });
    expect(s.employeePf).toBe(240000);
  });

  it("warns when basic + HRA exceed the gross", () => {
    const s = computeSalary({ ...DEFAULT_SALARY_INPUT, basicBps: 8000, hraBps: 5000 });
    expect(s.special).toBe(0);
    expect(s.warning).not.toBeNull();
  });
});
