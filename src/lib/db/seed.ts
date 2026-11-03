import { addDays, todayISO, type ISODate } from "@/lib/core/dates";
import { type DocType, type NumberedKind, type TemplateId } from "@/lib/billing/doc-types";
import { computeInvoiceTotals, type Discount } from "@/lib/billing/math";
import { formatDocNumber } from "./businesses";
import { getDb, type InvoDB } from "./db";
import { defaultNumbering, newBusiness } from "./defaults";
import type { Employee, PayComponent, Payslip } from "./payroll-types";
import type { Business, BusinessSnapshot, Client, ClientSnapshot, Invoice, LineItem } from "./types";
import { daysInMonth } from "@/lib/payroll/math";

/**
 * Sample data for trying Invo: two businesses flagged `seed: true`, with contacts,
 * billing documents in every status, employees, and payslips. Dates are relative to today,
 * so statuses like "overdue" stay realistic. Everything lives inside the sample businesses,
 * so deleting them removes all of it and never touches the user's own data.
 */

const rupees = (n: number) => Math.round(n * 100);
const uid = () => crypto.randomUUID();

/** A timestamp at 10:00 local time on a calendar date. */
function at(date: ISODate) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, 10, 0, 0).toISOString();
}

function line(description: string, quantity: number, unitPrice: number, taxRateBps = 1800): LineItem {
  return { id: uid(), description, quantity, unitPrice: rupees(unitPrice), taxRateBps };
}

function snap(c: Client): ClientSnapshot {
  return { name: c.name, email: c.email, phone: c.phone, address: c.address, taxId: c.taxId };
}

function bsnap(b: Business): BusinessSnapshot {
  return { name: b.name, email: b.email, phone: b.phone, address: b.address, taxId: b.taxId };
}

interface DocSpec {
  type: DocType;
  client: Client;
  /** Days relative to today. */
  issue: number;
  due?: number;
  status: Invoice["status"];
  lines: LineItem[];
  /** Days relative to today for paidAt / decidedAt / voidedAt. */
  done?: number;
  discount?: Discount;
  template?: TemplateId;
  notes?: string;
  terms?: string;
  key?: string;
}

function builder(business: Business, today: ISODate) {
  const counters = new Map<NumberedKind, number>();
  const next = (kind: NumberedKind) => {
    const n = (counters.get(kind) ?? 0) + 1;
    counters.set(kind, n);
    return formatDocNumber(business.numbering[kind].prefix, n);
  };
  const keyed = new Map<string, Invoice>();

  function doc(s: DocSpec): Invoice {
    const issueDate = addDays(today, s.issue);
    const dueDate = s.type === "receipt" ? issueDate : addDays(today, s.due ?? s.issue + 14);
    const issued = s.status !== "draft";
    const doneAt = s.done !== undefined ? at(addDays(today, s.done)) : undefined;
    const inv: Invoice = {
      id: uid(),
      businessId: business.id,
      type: s.type,
      template: s.template ?? business.templates[s.type],
      number: next(s.type),
      clientId: s.client.id,
      clientSnapshot: issued ? snap(s.client) : null,
      businessSnapshot: issued ? bsnap(business) : null,
      status: s.status,
      issueDate,
      dueDate,
      currency: business.defaultCurrency,
      lineItems: s.lines,
      discount: s.discount ?? null,
      notes: s.notes ?? (s.type === "invoice" ? business.defaultNotes : ""),
      terms: s.terms ?? (s.type === "invoice" || s.type === "quotation" ? business.defaultTerms : ""),
      createdAt: at(issueDate),
      updatedAt: doneAt ?? at(issueDate),
      ...(issued ? { sentAt: at(issueDate) } : {}),
      ...(s.status === "paid" ? { paidAt: doneAt } : {}),
      ...(s.status === "void" ? { voidedAt: doneAt } : {}),
      ...(s.status === "accepted" || s.status === "declined" ? { decidedAt: doneAt } : {}),
    };
    if (s.key) keyed.set(s.key, inv);
    return inv;
  }

  /** One receipt line for the full total of an earlier document, so the amounts always agree. */
  function paymentFor(key: string, method: string): LineItem[] {
    const inv = keyed.get(key)!;
    const total = computeInvoiceTotals(inv).total;
    return [{ id: uid(), description: `Payment received against ${inv.number} (${method})`, quantity: 1, unitPrice: total, taxRateBps: 0 }];
  }

  return { doc, next, counters, keyed, paymentFor };
}

function contact(business: Business, name: string, fields: Partial<Client> = {}): Client {
  const ts = at(addDays(todayISO(), -120));
  return {
    id: uid(),
    businessId: business.id,
    name,
    email: "",
    phone: "",
    address: "",
    taxId: "",
    notes: "",
    createdAt: ts,
    updatedAt: ts,
    ...fields,
  };
}

function comps(list: [string, number][]): PayComponent[] {
  return list.map(([label, amount]) => ({ id: uid(), label, amount: rupees(amount) }));
}

function numberingFrom(counters: Map<NumberedKind, number>) {
  const numbering = defaultNumbering();
  return (prefixes: Partial<Record<NumberedKind, string>>) => {
    for (const kind of Object.keys(numbering) as NumberedKind[]) {
      numbering[kind] = { prefix: prefixes[kind] ?? numbering[kind].prefix, next: (counters.get(kind) ?? 0) + 1 };
    }
    return numbering;
  };
}

export interface SeedResult {
  businesses: number;
  documents: number;
  contacts: number;
  employees: number;
  payslips: number;
  activeBusinessId: string;
}

export async function hasSampleData(db: InvoDB = getDb()): Promise<boolean> {
  return (await db.businesses.toArray()).some((b) => b.seed);
}

export async function seedSampleData(db: InvoDB = getDb(), today: ISODate = todayISO()): Promise<SeedResult> {
  const created = at(addDays(today, -120));

  /* ---------------- Business 1: a design studio (billing + payroll) ---------------- */
  const studio = newBusiness(uid(), created, {
    seed: true,
    name: "Northwind Design Studio",
    email: "billing@northwind.example",
    phone: "+91 98200 12345",
    address: "402, Lake View Towers\nPowai, Mumbai 400076",
    taxId: "27AAPFN1234K1Z5",
    defaultCurrency: "INR",
    defaultPaymentTermsDays: 14,
    defaultTaxRateBps: 1800,
    defaultNotes: "Bank: HDFC Bank · A/c 50100123456789 · IFSC HDFC0000123\nUPI: northwind@hdfcbank",
    defaultTerms: "Payment due within 14 days. Late payments attract 1.5% interest per month.",
  });

  const acme = contact(studio, "Acme Retail Pvt Ltd", {
    email: "accounts@acme.example",
    address: "12 MG Road\nBengaluru 560001",
    taxId: "29AACCA1234F1Z3",
  });
  const bluebird = contact(studio, "Bluebird Foods LLP", {
    email: "finance@bluebird.example",
    address: "Plot 7, Hinjewadi Phase 2\nPune 411057",
    taxId: "27AAKFB5678C1Z9",
  });
  const orbit = contact(studio, "Orbit Fintech Pvt Ltd", {
    email: "ap@orbit.example",
    address: "DLF Cyber City, Tower B\nGurugram 122002",
    taxId: "06AADCO4321H1Z6",
  });
  const saffron = contact(studio, "Saffron Hotels", {
    email: "gm@saffron.example",
    address: "MI Road\nJaipur 302001",
  });
  const printhub = contact(studio, "PrintHub Solutions", {
    email: "orders@printhub.example",
    address: "Unit 3, Marol Industrial Estate\nAndheri East, Mumbai 400059",
    taxId: "27AAHCP9876Q1Z1",
    notes: "Vendor — printing and signage.",
  });

  const s = builder(studio, today);
  const studioDocs: Invoice[] = [
    s.doc({ type: "invoice", client: acme, issue: -75, due: -61, status: "paid", done: -58, key: "inv1",
      lines: [line("Brand identity design", 1, 45000), line("Logo variations and usage guide", 1, 15000)] }),
    s.doc({ type: "invoice", client: bluebird, issue: -50, due: -36, status: "paid", done: 0, template: "minimal", key: "inv2",
      lines: [line("Packaging design, per SKU", 3, 12000)] }),
    s.doc({ type: "invoice", client: orbit, issue: -40, due: -26, status: "sent", key: "inv3",
      lines: [line("Website UI design, 12 screens", 1, 85000), line("Design system and components", 1, 35000)],
      discount: { type: "percent", bps: 500 } }),
    s.doc({ type: "invoice", client: saffron, issue: -10, due: 4, status: "sent",
      lines: [line("Menu and signage design", 1, 28000), line("Food photography, half day", 1, 18000)] }),
    s.doc({ type: "invoice", client: acme, issue: -3, due: 11, status: "sent",
      lines: [line("Social media templates", 20, 1500)] }),
    s.doc({ type: "invoice", client: bluebird, issue: 0, due: 14, status: "draft",
      lines: [line("Brochure design, 8 pages", 1, 22000)] }),
    s.doc({ type: "invoice", client: orbit, issue: -45, due: -31, status: "void", done: -44,
      lines: [line("Website UI design (issued twice by mistake)", 1, 85000)], notes: "Voided: duplicate of a later invoice." }),

    s.doc({ type: "quotation", client: orbit, issue: -48, due: -18, status: "accepted", done: -42, key: "quo1",
      lines: [line("Website UI design, 12 screens", 1, 85000), line("Design system and components", 1, 35000)],
      discount: { type: "percent", bps: 500 } }),
    s.doc({ type: "quotation", client: saffron, issue: -6, due: 24, status: "sent",
      lines: [line("Annual brand retainer, per month", 12, 25000)] }),
    s.doc({ type: "quotation", client: bluebird, issue: -30, due: 0, status: "declined", done: -21,
      lines: [line("Video ad production", 1, 150000)] }),
    s.doc({ type: "quotation", client: acme, issue: -40, due: -10, status: "sent",
      lines: [line("Store window displays, per store", 4, 18000)] }),

    s.doc({ type: "receipt", client: acme, issue: -58, status: "sent", template: "classic",
      lines: s.paymentFor("inv1", "bank transfer") }),
    s.doc({ type: "receipt", client: bluebird, issue: 0, status: "sent",
      lines: s.paymentFor("inv2", "UPI") }),

    s.doc({ type: "purchase-order", client: printhub, issue: -35, due: -28, status: "paid", done: -27,
      lines: [line("Business cards, 350gsm matte", 500, 4), line("Letterheads, 100gsm", 1000, 3)] }),
    s.doc({ type: "purchase-order", client: printhub, issue: -2, due: 5, status: "sent",
      lines: [line("Vinyl signage, 6 × 3 ft", 2, 6500)] }),
    s.doc({ type: "purchase-order", client: printhub, issue: 0, due: 7, status: "draft",
      lines: [line("Sample packaging prototypes", 3, 2200)] }),
  ];
  // The accepted quotation became INV-0003.
  const quo1 = s.keyed.get("quo1")!;
  const inv3 = s.keyed.get("inv3")!;
  quo1.convertedToId = inv3.id;
  inv3.sourceId = quo1.id;

  const employees: Employee[] = [
    {
      name: "Priya Sharma", code: "NW-001", designation: "Senior Designer", department: "Design",
      dateOfJoining: "2023-06-12", location: "Mumbai", pan: "ABCPS1234D", uan: "100123456789",
      bankName: "ICICI Bank", accountNumber: "123456789012", ifsc: "ICIC0001234", email: "priya@northwind.example",
      earnings: comps([["Basic", 30000], ["House Rent Allowance", 15000], ["Special Allowance", 12000]]),
      deductions: comps([["Provident Fund", 1800], ["Professional Tax", 200]]),
    },
    {
      name: "Rahul Mehta", code: "NW-002", designation: "Web Developer", department: "Engineering",
      dateOfJoining: "2024-01-08", location: "Mumbai", pan: "BCDPM5678E", uan: "100987654321",
      bankName: "HDFC Bank", accountNumber: "50100987654321", ifsc: "HDFC0000123", email: "rahul@northwind.example",
      earnings: comps([["Basic", 25000], ["House Rent Allowance", 12500], ["Conveyance", 1600], ["Special Allowance", 9000]]),
      deductions: comps([["Provident Fund", 1800], ["Professional Tax", 200]]),
    },
    {
      name: "Ananya Iyer", code: "NW-003", designation: "Design Intern", department: "Design",
      dateOfJoining: addDays(today, -95), location: "Mumbai", pan: "", uan: "",
      bankName: "State Bank of India", accountNumber: "32145678901", ifsc: "SBIN0001234", email: "ananya@northwind.example",
      earnings: comps([["Stipend", 15000]]),
      deductions: [],
    },
  ].map((e) => ({ ...e, id: uid(), businessId: studio.id, createdAt: created, updatedAt: created }));

  const thisMonth = today.slice(0, 7);
  const lastMonth = addDays(`${thisMonth}-01`, -1).slice(0, 7);
  const payslips: Payslip[] = [];
  const slip = (e: Employee, period: string, issued: boolean, paidDays?: number): Payslip => {
    const days = daysInMonth(period);
    const n = (s.counters.get("payslip") ?? 0) + 1;
    s.counters.set("payslip", n);
    const ts = at(issued ? `${thisMonth}-01` : today);
    const { businessId: _b, earnings: _e, deductions: _d, createdAt: _c, updatedAt: _u, ...snapshot } = e;
    void [_b, _e, _d, _c, _u];
    return {
      id: uid(),
      businessId: studio.id,
      employeeId: e.id,
      employeeSnapshot: issued ? snapshot : null,
      businessSnapshot: issued ? bsnap(studio) : null,
      number: formatDocNumber(studio.numbering.payslip.prefix, n),
      period,
      totalDays: days,
      paidDays: paidDays ?? days,
      currency: "INR",
      earnings: e.earnings.map((c) => ({ ...c, id: uid() })),
      deductions: e.deductions.map((c) => ({ ...c, id: uid() })),
      template: e.code === "NW-001" ? "classic" : "modern",
      status: issued ? "issued" : "draft",
      notes: "",
      ...(issued ? { issuedAt: ts } : {}),
      createdAt: ts,
      updatedAt: ts,
    };
  };
  payslips.push(
    slip(employees[0], lastMonth, true),
    slip(employees[1], lastMonth, true, daysInMonth(lastMonth) - 2), // 2 days unpaid leave
    slip(employees[2], lastMonth, true),
    slip(employees[0], thisMonth, false),
  );

  studio.numbering = numberingFrom(s.counters)({});

  /* ---------------- Business 2: a hardware shop (billing, Classic template) ---------------- */
  const shop = newBusiness(uid(), at(addDays(today, -110)), {
    seed: true,
    name: "Sharma Traders",
    email: "sharmatraders@example.com",
    phone: "+91 20 2445 6789",
    address: "Shop 14, Laxmi Road\nPune 411030",
    taxId: "27ABCDS5678M1Z2",
    defaultCurrency: "INR",
    defaultPaymentTermsDays: 7,
    defaultTaxRateBps: 1800,
    defaultNotes: "Goods once sold will not be taken back.",
    defaultTerms: "Payment due within 7 days.",
  });
  shop.templates = { invoice: "classic", quotation: "classic", receipt: "classic", "purchase-order": "classic", payslip: "classic" };

  const patil = contact(shop, "Patil Constructions", { address: "Kothrud\nPune 411038", taxId: "27AAEFP2345R1Z8" });
  const greenValley = contact(shop, "Green Valley Apartments Society", { address: "Baner Road\nPune 411045" });
  const steel = contact(shop, "Pune Steel Suppliers", { address: "Bhosari MIDC\nPune 411026", notes: "Vendor — steel and fittings." });

  const h = builder(shop, today);
  const shopDocs: Invoice[] = [
    h.doc({ type: "invoice", client: patil, issue: -20, due: -13, status: "paid", done: -12, key: "sinv1",
      lines: [line("Cement, 50 kg bag", 40, 380, 2800), line("TMT steel bar 12 mm, per kg", 250, 68), line("Binding wire, per kg", 10, 95)] }),
    h.doc({ type: "invoice", client: greenValley, issue: -5, due: 2, status: "sent",
      lines: [line("PVC pipe 1 inch, 10 ft", 24, 210), line("Ball valve 1 inch", 6, 340), line("Plumbing labour", 1, 2500, 0)] }),
    h.doc({ type: "invoice", client: patil, issue: 0, due: 7, status: "draft",
      lines: [line("Wall putty, 40 kg", 10, 820)] }),
    h.doc({ type: "quotation", client: greenValley, issue: -2, due: 13, status: "sent",
      lines: [line("Water tank 1000 L", 2, 7800), line("Installation", 2, 1500, 0)] }),
    h.doc({ type: "receipt", client: patil, issue: -12, status: "sent",
      lines: h.paymentFor("sinv1", "cash") }),
    h.doc({ type: "purchase-order", client: steel, issue: -4, due: 3, status: "sent",
      lines: [line("TMT steel bar 12 mm, per kg", 1000, 61), line("TMT steel bar 8 mm, per kg", 500, 63)] }),
  ];
  shop.numbering = numberingFrom(h.counters)({});

  /* ---------------- write ---------------- */
  const clients = [acme, bluebird, orbit, saffron, printhub, patil, greenValley, steel];
  const documents = [...studioDocs, ...shopDocs];
  await db.transaction("rw", [db.settings, db.businesses, db.clients, db.invoices, db.employees, db.payslips], async () => {
    if ((await db.businesses.toArray()).some((b) => b.seed)) throw new Error("Sample data is already loaded.");
    await db.businesses.bulkAdd([studio, shop]);
    await db.clients.bulkAdd(clients);
    await db.invoices.bulkAdd(documents);
    await db.employees.bulkAdd(employees);
    await db.payslips.bulkAdd(payslips);
    await db.settings.put({ id: "app", activeBusinessId: studio.id });
  });

  return {
    businesses: 2,
    documents: documents.length + payslips.length,
    contacts: clients.length,
    employees: employees.length,
    payslips: payslips.length,
    activeBusinessId: studio.id,
  };
}

/**
 * Removes every sample business and everything that belongs to it. The user's own businesses are untouched.
 * If a sample business was active, switches to the user's oldest business (creating an empty one if none is left).
 */
export async function deleteSampleData(db: InvoDB = getDb()): Promise<{ removed: number }> {
  return db.transaction(
    "rw",
    [db.settings, db.businesses, db.clients, db.invoices, db.payments, db.employees, db.payslips],
    async () => {
      const ids = (await db.businesses.toArray()).filter((b) => b.seed).map((b) => b.id);
      if (ids.length === 0) return { removed: 0 };
      const invoiceIds = (await db.invoices.where("businessId").anyOf(ids).primaryKeys()) as string[];
      if (invoiceIds.length) await db.payments.where("invoiceId").anyOf(invoiceIds).delete();
      await db.invoices.where("businessId").anyOf(ids).delete();
      await db.clients.where("businessId").anyOf(ids).delete();
      await db.employees.where("businessId").anyOf(ids).delete();
      await db.payslips.where("businessId").anyOf(ids).delete();
      await db.businesses.bulkDelete(ids);

      const app = await db.settings.get("app");
      if (!app?.activeBusinessId || ids.includes(app.activeBusinessId)) {
        const rest = (await db.businesses.toArray())
          .filter((b) => !b.archivedAt)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        let next = rest[0];
        if (!next) {
          next = newBusiness(uid(), new Date().toISOString());
          await db.businesses.add(next);
        }
        await db.settings.put({ id: "app", activeBusinessId: next.id });
      }
      return { removed: ids.length };
    },
  );
}
