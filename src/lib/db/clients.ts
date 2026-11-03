"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getActiveBusiness, requireActiveBusiness } from "./businesses";
import { getDb, newId, now, requestPersistentStorage } from "./db";
import type { Client, ClientSnapshot } from "./types";

export type ClientInput = Pick<Client, "name" | "email" | "phone" | "address" | "taxId" | "notes">;

const byName = (a: Client, b: Client) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

/** Contacts of the active business (active + archived), sorted by name. undefined while loading. */
export function useClients(): Client[] | undefined {
  return useLiveQuery(async () => {
    const business = await getActiveBusiness();
    if (!business) return [];
    return (await getDb().clients.where("businessId").equals(business.id).toArray()).sort(byName);
  }, []);
}

/** undefined while loading, null when not found. */
export function useClient(id: string | null | undefined): Client | null | undefined {
  return useLiveQuery(async () => (id ? ((await getDb().clients.get(id)) ?? null) : null), [id]);
}

export async function createClient(input: ClientInput): Promise<Client> {
  const business = await requireActiveBusiness();
  const ts = now();
  const client: Client = { ...input, id: newId(), businessId: business.id, createdAt: ts, updatedAt: ts };
  await getDb().clients.add(client);
  requestPersistentStorage();
  return client;
}

export async function updateClient(id: string, input: ClientInput) {
  await getDb().clients.update(id, { ...input, updatedAt: now() });
}

export async function setClientArchived(id: string, archived: boolean) {
  const db = getDb();
  if (archived) await db.clients.update(id, { archivedAt: now(), updatedAt: now() });
  else
    await db.clients
      .where("id")
      .equals(id)
      .modify((c) => {
        delete c.archivedAt;
        c.updatedAt = now();
      });
}

/** Contacts with documents can only be archived, so history stays intact. */
export async function deleteClient(id: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const db = getDb();
  return db.transaction("rw", db.clients, db.invoices, async () => {
    const count = await db.invoices.where("clientId").equals(id).count();
    if (count > 0) {
      return {
        ok: false as const,
        reason: `This contact has ${count} document${count === 1 ? "" : "s"}. Archive it instead.`,
      };
    }
    await db.clients.delete(id);
    return { ok: true as const };
  });
}

export function snapshotOf(client: Client): ClientSnapshot {
  return {
    name: client.name,
    email: client.email,
    phone: client.phone,
    address: client.address,
    taxId: client.taxId,
  };
}
