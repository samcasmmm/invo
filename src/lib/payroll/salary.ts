import type { Minor } from "@/lib/core/money";

/**
 * CTC → monthly salary structure, the common Indian private-sector split.
 * An estimate for planning, not tax or legal advice. Income tax (TDS) is not included.
 */

export interface SalaryInput {
  annualCtc: Minor;
  /** Basic as % of CTC, in basis points (4000 = 40%). */
  basicBps: number;
  /** HRA as % of basic, in basis points (5000 = 50% metro, 4000 = 40% non-metro). */
  hraBps: number;
  /** Employer + employee PF at 12% of basic. */
  pf: boolean;
  /** Cap the PF wage at ₹15,000/month (statutory ceiling). */
  pfCapped: boolean;
  /** Gratuity provision at 4.81% of basic, inside CTC. */
  gratuity: boolean;
  /** Professional tax per month (state-specific; ₹200 in most states). */
  professionalTax: Minor;
}

export interface SalaryBreakup {
  monthlyCtc: Minor;
  basic: Minor;
  hra: Minor;
  special: Minor;
  employerPf: Minor;
  gratuity: Minor;
  gross: Minor;
  employeePf: Minor;
  professionalTax: Minor;
  takeHome: Minor;
  /** Set when the chosen percentages leave no room for a special allowance. */
  warning: string | null;
}

export const PF_WAGE_CEILING: Minor = 15_000_00;

const pct = (amount: Minor, bps: number) => Math.round((amount * bps) / 10_000);

export function computeSalary(input: SalaryInput): SalaryBreakup {
  const monthlyCtc = Math.round(input.annualCtc / 12);
  const basic = pct(monthlyCtc, input.basicBps);
  const hra = pct(basic, input.hraBps);
  const pfWage = input.pfCapped ? Math.min(basic, PF_WAGE_CEILING) : basic;
  const employerPf = input.pf ? pct(pfWage, 1200) : 0;
  const gratuity = input.gratuity ? pct(basic, 481) : 0;
  const gross = monthlyCtc - employerPf - gratuity;
  const rawSpecial = gross - basic - hra;
  const special = Math.max(0, rawSpecial);
  const employeePf = input.pf ? pct(pfWage, 1200) : 0;
  const professionalTax = Math.max(0, input.professionalTax);
  return {
    monthlyCtc,
    basic,
    hra,
    special,
    employerPf,
    gratuity,
    gross: basic + hra + special,
    employeePf,
    professionalTax,
    takeHome: basic + hra + special - employeePf - professionalTax,
    warning:
      rawSpecial < 0
        ? "Basic and HRA are larger than the CTC allows after PF and gratuity. Lower the basic or HRA percentage."
        : null,
  };
}

export const DEFAULT_SALARY_INPUT: SalaryInput = {
  annualCtc: 6_00_000_00,
  basicBps: 4000,
  hraBps: 5000,
  pf: true,
  pfCapped: true,
  gratuity: false,
  professionalTax: 200_00,
};
