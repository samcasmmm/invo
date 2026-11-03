/**
 * Money helpers. All amounts are integers in minor units (paise, cents).
 * See docs/decisions/0003-money-integer-minor-units.md.
 */

export type Minor = number;

export interface CurrencyInfo {
  code: string;
  label: string;
  locale: string;
  major: string; // "Rupees"
  minor: string; // "Paise"
}

export const CURRENCIES: readonly CurrencyInfo[] = [
  { code: "INR", label: "Indian rupee", locale: "en-IN", major: "Rupees", minor: "Paise" },
  { code: "USD", label: "US dollar", locale: "en-US", major: "US Dollars", minor: "Cents" },
  { code: "EUR", label: "Euro", locale: "en-IE", major: "Euros", minor: "Cents" },
  { code: "GBP", label: "British pound", locale: "en-GB", major: "Pounds", minor: "Pence" },
  { code: "AUD", label: "Australian dollar", locale: "en-AU", major: "Australian Dollars", minor: "Cents" },
  { code: "CAD", label: "Canadian dollar", locale: "en-CA", major: "Canadian Dollars", minor: "Cents" },
  { code: "SGD", label: "Singapore dollar", locale: "en-SG", major: "Singapore Dollars", minor: "Cents" },
  { code: "AED", label: "UAE dirham", locale: "en-AE", major: "Dirhams", minor: "Fils" },
] as const;

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

export function currencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, withSymbol: boolean) {
  const key = `${currency}:${withSymbol}`;
  let f = formatters.get(key);
  if (!f) {
    const { locale } = currencyInfo(currency);
    f = withSymbol
      ? new Intl.NumberFormat(locale, { style: "currency", currency })
      : new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    formatters.set(key, f);
  }
  return f;
}

/** 123456 (INR) → "₹1,234.56" */
export function formatMoney(amount: Minor, currency: string): string {
  return formatter(currency, true).format(amount / 100);
}

/** 123456 (INR) → "1,234.56" — for table columns where the currency is stated once. */
export function formatAmount(amount: Minor, currency: string): string {
  return formatter(currency, false).format(amount / 100);
}

/** 123450 → "1234.50" — the value to put back into an <input>. */
export function toInputString(amount: Minor): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Parse human input into minor units without floating point.
 * Accepts "1,234.5", "₹ 1234", "1234.56". Returns null if not a valid amount.
 */
export function parseMoney(input: string): Minor | null {
  const cleaned = input.trim().replace(/[\s,]/g, "").replace(/^[^\d.-]+/, "");
  if (cleaned === "") return null;
  const match = /^(-)?(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match || (match[2] === "" && (match[3] ?? "") === "")) return null;
  const whole = Number(match[2] || "0");
  const frac = Number((match[3] ?? "").padEnd(2, "0"));
  const value = whole * 100 + frac;
  if (!Number.isSafeInteger(value)) return null;
  return match[1] ? -value : value;
}

/* ---------- percentages as basis points (1 bps = 0.01 %) ---------- */

/** "18" → 1800, "12.5" → 1250. Returns null when invalid or outside 0–100. */
export function parsePercent(input: string): number | null {
  const cleaned = input.trim().replace(/%$/, "").trim();
  if (cleaned === "") return 0;
  const match = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return bps > 10_000 ? null : bps;
}

/** 1800 → "18", 1250 → "12.5" */
export function formatPercent(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

/* ---------- amount in words ---------- */

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

function belowThousand(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (rest) parts.push(belowHundred(rest));
  return parts.join(" ");
}

/** Indian system: crore, lakh, thousand. */
function indianWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${indianWords(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  return parts.join(" ");
}

/** International system: billion, million, thousand. */
function internationalWords(n: number): string {
  if (n === 0) return "Zero";
  const scales = [
    [1_000_000_000_000, "Trillion"],
    [1_000_000_000, "Billion"],
    [1_000_000, "Million"],
    [1000, "Thousand"],
  ] as const;
  const parts: string[] = [];
  for (const [size, name] of scales) {
    if (n >= size) {
      parts.push(`${internationalWords(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n) parts.push(belowThousand(n));
  return parts.join(" ");
}

/** 4980000 (INR) → "Rupees Forty-Nine Thousand Eight Hundred Only" */
export function amountInWords(amount: Minor, currency: string): string {
  const info = currencyInfo(currency);
  const abs = Math.abs(amount);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const toWords = info.code === "INR" ? indianWords : internationalWords;
  let text = `${info.major} ${toWords(major)}`;
  if (minor) text += ` and ${belowHundred(minor)} ${info.minor}`;
  return `${amount < 0 ? "Minus " : ""}${text} Only`;
}
