"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb, now, requestPersistentStorage } from "./db";
import type { BusinessProfile } from "./types";

export const DEFAULT_SETTINGS: BusinessProfile = {
  id: "default",
  name: "",
  email: "",
  phone: "",
  address: "",
  taxId: "",
  defaultCurrency: "INR",
  defaultPaymentTermsDays: 14,
  defaultTaxRateBps: 0,
  invoicePrefix: "INV-",
  nextInvoiceNumber: 1,
  defaultNotes: "",
  defaultTerms: "",
  updatedAt: "",
};

export async function getSettings(): Promise<BusinessProfile> {
  const stored = await getDb().settings.get("default");
  return { ...DEFAULT_SETTINGS, ...stored };
}

/** undefined while loading. */
export function useSettings(): BusinessProfile | undefined {
  return useLiveQuery(getSettings, []);
}

export async function saveSettings(patch: Partial<Omit<BusinessProfile, "id">>) {
  const db = getDb();
  await db.transaction("rw", db.settings, async () => {
    const current = await getSettings();
    await db.settings.put({ ...current, ...patch, id: "default", updatedAt: now() });
  });
  requestPersistentStorage();
}

export function formatInvoiceNumber(prefix: string, n: number) {
  return `${prefix}${String(n).padStart(4, "0")}`;
}
