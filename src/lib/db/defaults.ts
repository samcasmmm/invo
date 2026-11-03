import { KIND_PREFIX, NUMBERED_KINDS, type NumberedKind, type TemplateId } from "@/lib/billing/doc-types";
import type { Business, Numbering } from "./types";

export function defaultNumbering(): Record<NumberedKind, Numbering> {
  return Object.fromEntries(NUMBERED_KINDS.map((t) => [t, { prefix: KIND_PREFIX[t], next: 1 }])) as Record<
    NumberedKind,
    Numbering
  >;
}

export function defaultTemplates(): Record<NumberedKind, TemplateId> {
  return Object.fromEntries(NUMBERED_KINDS.map((t) => [t, "modern"])) as Record<NumberedKind, TemplateId>;
}

export function newBusiness(id: string, ts: string, overrides: Partial<Business> = {}): Business {
  return {
    id,
    name: "",
    email: "",
    phone: "",
    address: "",
    taxId: "",
    defaultCurrency: "INR",
    defaultPaymentTermsDays: 14,
    defaultTaxRateBps: 0,
    defaultNotes: "",
    defaultTerms: "",
    numbering: defaultNumbering(),
    templates: defaultTemplates(),
    createdAt: ts,
    updatedAt: ts,
    ...overrides,
  };
}

/** Fill in fields added after a business was stored (e.g. a new document type). */
export function normalizeBusiness(b: Business): Business {
  return {
    ...b,
    numbering: { ...defaultNumbering(), ...b.numbering },
    templates: { ...defaultTemplates(), ...b.templates },
  };
}
