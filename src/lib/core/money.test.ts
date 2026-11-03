import { describe, expect, it } from "vitest";
import {
  amountInWords,
  formatMoney,
  formatPercent,
  parseMoney,
  parsePercent,
  toInputString,
} from "@/lib/core/money";

describe("parseMoney", () => {
  it.each([
    ["1234", 123400],
    ["1,234.5", 123450],
    ["1,234.56", 123456],
    ["₹ 49,800", 4980000],
    ["$0.07", 7],
    [".5", 50],
    ["0.1", 10],
    ["-12.30", -1230],
  ])("%s → %i", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it.each(["", "abc", "1.234", "1.2.3", "--1", "."])("rejects %j", (input) => {
    expect(parseMoney(input)).toBeNull();
  });

  it("round-trips with toInputString", () => {
    for (const v of [0, 7, 50, 123456, 4980000]) {
      expect(parseMoney(toInputString(v))).toBe(v);
    }
  });
});

describe("formatMoney", () => {
  it("uses Indian grouping for INR", () => {
    expect(formatMoney(1234567800, "INR")).toBe("₹1,23,45,678.00");
  });
  it("uses international grouping for USD", () => {
    expect(formatMoney(1234567800, "USD")).toBe("$12,345,678.00");
  });
});

describe("percent", () => {
  it.each([
    ["18", 1800],
    ["12.5", 1250],
    ["0", 0],
    ["", 0],
    ["100", 10000],
    ["5%", 500],
  ])("parsePercent(%j) → %i", (input, expected) => {
    expect(parsePercent(input)).toBe(expected);
  });
  it.each(["101", "-1", "1.234", "x"])("rejects %j", (input) => {
    expect(parsePercent(input)).toBeNull();
  });
  it("formats", () => {
    expect(formatPercent(1800)).toBe("18");
    expect(formatPercent(1250)).toBe("12.5");
    expect(formatPercent(1225)).toBe("12.25");
  });
});

describe("amountInWords", () => {
  it("matches the Indian payslip style", () => {
    expect(amountInWords(4980000, "INR")).toBe("Rupees Forty-Nine Thousand Eight Hundred Only");
  });
  it("handles lakh and crore", () => {
    expect(amountInWords(12345678900, "INR")).toBe(
      "Rupees Twelve Crore Thirty-Four Lakh Fifty-Six Thousand Seven Hundred Eighty-Nine Only",
    );
  });
  it("includes paise", () => {
    expect(amountInWords(10050, "INR")).toBe("Rupees One Hundred and Fifty Paise Only");
  });
  it("uses millions for USD", () => {
    expect(amountInWords(123456700, "USD")).toBe(
      "US Dollars One Million Two Hundred Thirty-Four Thousand Five Hundred Sixty-Seven Only",
    );
  });
  it("handles zero", () => {
    expect(amountInWords(0, "INR")).toBe("Rupees Zero Only");
  });
});
