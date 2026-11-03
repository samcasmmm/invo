import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isISODate, todayISO } from "./dates";
import { displayStatus, sendBlockers } from "./invoice-status";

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

describe("invoice status", () => {
  it("derives overdue only for sent invoices past due", () => {
    expect(displayStatus({ status: "sent", dueDate: "2026-11-02" }, "2026-11-03")).toBe("overdue");
    expect(displayStatus({ status: "sent", dueDate: "2026-11-03" }, "2026-11-03")).toBe("sent");
    expect(displayStatus({ status: "paid", dueDate: "2026-01-01" }, "2026-11-03")).toBe("paid");
    expect(displayStatus({ status: "draft", dueDate: "2026-01-01" }, "2026-11-03")).toBe("draft");
  });
  it("lists send blockers", () => {
    expect(sendBlockers({ clientId: null, lineItems: [] })).toHaveLength(2);
    expect(
      sendBlockers({
        clientId: "c1",
        lineItems: [{ id: "l", description: "Design", quantity: 1, unitPrice: 100, taxRateBps: 0 }],
      }),
    ).toEqual([]);
  });
});
