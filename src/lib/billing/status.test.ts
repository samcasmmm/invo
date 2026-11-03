import { describe, expect, it } from "vitest";
import { displayStatus, sendBlockers } from "@/lib/billing/status";

describe("billing status", () => {
  it("derives overdue only for sent invoices past due", () => {
    expect(displayStatus({ status: "sent", dueDate: "2026-11-02" }, "2026-11-03")).toBe("overdue");
    expect(displayStatus({ status: "sent", dueDate: "2026-11-03" }, "2026-11-03")).toBe("sent");
    expect(displayStatus({ status: "paid", dueDate: "2026-01-01" }, "2026-11-03")).toBe("paid");
    expect(displayStatus({ status: "draft", dueDate: "2026-01-01" }, "2026-11-03")).toBe("draft");
  });
  it("expires sent quotations but never receipts or purchase orders", () => {
    expect(displayStatus({ type: "quotation", status: "sent", dueDate: "2026-11-01" }, "2026-11-03")).toBe("overdue");
    expect(displayStatus({ type: "receipt", status: "sent", dueDate: "2026-11-01" }, "2026-11-03")).toBe("sent");
    expect(displayStatus({ type: "purchase-order", status: "sent", dueDate: "2026-11-01" }, "2026-11-03")).toBe("sent");
  });
  it("lists send blockers", () => {
    expect(sendBlockers({ clientId: null, lineItems: [] })).toHaveLength(2);
    expect(sendBlockers({ type: "purchase-order", clientId: null, lineItems: [] })[0]).toBe("Choose a vendor.");
    expect(
      sendBlockers({
        clientId: "c1",
        lineItems: [{ id: "l", description: "Design", quantity: 1, unitPrice: 100, taxRateBps: 0 }],
      }),
    ).toEqual([]);
  });
});
