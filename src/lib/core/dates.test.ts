import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isISODate, todayISO } from "@/lib/core/dates";

describe("dates", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-25", 14)).toBe("2027-01-08");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
  it("counts days between dates", () => {
    expect(daysBetween("2026-11-01", "2026-11-15")).toBe(14);
    expect(daysBetween("2026-11-15", "2026-11-01")).toBe(-14);
  });
  it("validates ISO dates", () => {
    expect(isISODate("2026-02-28")).toBe(true);
    expect(isISODate("2026-02-30")).toBe(false);
    expect(isISODate("26-2-1")).toBe(false);
  });
  it("formats today from local fields", () => {
    expect(todayISO(new Date(2026, 10, 3, 23, 59))).toBe("2026-11-03");
  });
});
