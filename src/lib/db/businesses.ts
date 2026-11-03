"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { normalizeBusiness, newBusiness } from "./defaults";
import { getDb, newId, now, requestPersistentStorage } from "./db";
import type { Business, BusinessSnapshot } from "./types";

/** The active business, falling back to the first non-archived one. null only if none exist. */
export async function getActiveBusiness(): Promise<Business | null> {
  const db = getDb();
  const app = await db.settings.get("app");
  const active = app?.activeBusinessId ? await db.businesses.get(app.activeBusinessId) : undefined;
  if (active && !active.archivedAt) return normalizeBusiness(active);
  const all = await db.businesses.toArray();
  const first = all.filter((b) => !b.archivedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  return first ? normalizeBusiness(first) : null;
}

export async function requireActiveBusiness(): Promise<Business> {
  const b = await getActiveBusiness();
  if (!b) throw new Error("Add a business in Settings first.");
  return b;
}

/** undefined while loading. */
export function useActiveBusiness(): Business | null | undefined {
  return useLiveQuery(getActiveBusiness, []);
}

/** All businesses, oldest first. undefined while loading. */
export function useBusinesses(): Business[] | undefined {
  return useLiveQuery(async () => {
    const all = await getDb().businesses.toArray();
    return all.map(normalizeBusiness).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, []);
}

export async function setActiveBusiness(id: string) {
  await getDb().settings.put({ id: "app", activeBusinessId: id });
}

export async function createBusiness(input: Partial<Business> & { name: string }): Promise<Business> {
  const db = getDb();
  const ts = now();
  const business = newBusiness(newId(), ts, input);
  await db.transaction("rw", db.businesses, db.settings, async () => {
    await db.businesses.add(business);
    await db.settings.put({ id: "app", activeBusinessId: business.id });
  });
  requestPersistentStorage();
  return business;
}

export async function updateBusiness(id: string, patch: Partial<Omit<Business, "id" | "createdAt">>) {
  await getDb().businesses.update(id, { ...patch, updatedAt: now() });
  requestPersistentStorage();
}

export async function setBusinessArchived(id: string, archived: boolean) {
  const db = getDb();
  await db.transaction("rw", db.businesses, db.settings, async () => {
    if (archived) {
      const others = (await db.businesses.toArray()).filter((b) => b.id !== id && !b.archivedAt);
      if (others.length === 0) throw new Error("You need at least one active business. Add another before archiving this one.");
      await db.businesses.update(id, { archivedAt: now(), updatedAt: now() });
      const app = await db.settings.get("app");
      if (app?.activeBusinessId === id) await db.settings.put({ id: "app", activeBusinessId: others[0].id });
    } else {
      await db.businesses
        .where("id")
        .equals(id)
        .modify((b) => {
          delete b.archivedAt;
          b.updatedAt = now();
        });
    }
  });
}

export function businessSnapshot(b: Business): BusinessSnapshot {
  return { name: b.name, email: b.email, phone: b.phone, address: b.address, taxId: b.taxId };
}

export function formatDocNumber(prefix: string, n: number) {
  return `${prefix}${String(n).padStart(4, "0")}`;
}

export function businessInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "B";
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}
