"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon, SearchIcon, UsersIcon } from "lucide-react";
import { EmptyState, TableSkeleton } from "@/components/data-states";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToday } from "@/hooks/use-today";
import { useClients } from "@/lib/db/clients";
import { useInvoices } from "@/lib/db/invoices";
import { useActiveBusiness } from "@/lib/db/businesses";
import type { Client, Invoice } from "@/lib/db/types";
import { formatTotals, matchesQuery, summarize } from "@/lib/billing/summary";
import { cn } from "@/lib/utils";
import { ClientSheet } from "./client-sheet";

export function AddClientButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <PlusIcon /> Add contact
      </Button>
      <ClientSheet open={open} onOpenChange={setOpen} onSaved={(c) => router.push(`/contacts/${c.id}`)} />
    </>
  );
}

export function ClientsView() {
  const router = useRouter();
  const clients = useClients();
  const invoices = useInvoices();
  const settings = useActiveBusiness();
  const today = useToday();
  const [tab, setTab] = useState<"active" | "archived">("active");
  const [query, setQuery] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);

  const byClient = useMemo(() => {
    const map = new Map<string, Invoice[]>();
    for (const inv of invoices ?? []) {
      if (!inv.clientId) continue;
      map.set(inv.clientId, [...(map.get(inv.clientId) ?? []), inv]);
    }
    return map;
  }, [invoices]);

  if (!clients || !invoices || !settings) return <TableSkeleton />;

  if (clients.length === 0) {
    return (
      <>
        <EmptyState
          icon={<UsersIcon />}
          title="No contacts yet"
          description="Add clients you bill and vendors you buy from. Their details fill in automatically on every document."
        >
          <Button onClick={() => setSheetOpen(true)}>
            <PlusIcon /> Add your first contact
          </Button>
        </EmptyState>
        <ClientSheet open={sheetOpen} onOpenChange={setSheetOpen} onSaved={(c) => router.push(`/contacts/${c.id}`)} />
      </>
    );
  }

  const archivedCount = clients.filter((c) => c.archivedAt).length;
  const visible = clients
    .filter((c) => (tab === "archived" ? c.archivedAt : !c.archivedAt))
    .filter((c) => matchesQuery([c.name, c.email, c.taxId], query));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">
              Archived{archivedCount ? <span className="tabular-nums text-muted-foreground">{archivedCount}</span> : null}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <InputGroup className="w-full sm:ml-auto sm:w-72">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Search name, email, tax ID"
            aria-label="Search contacts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </InputGroup>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={query ? `No clients match “${query}”` : tab === "archived" ? "No archived clients" : "No active clients"}
          description={
            query
              ? "Check the spelling, or search by email or tax ID."
              : tab === "archived"
                ? "Archive clients you no longer work with to keep this list short."
                : "All your clients are archived."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card shadow-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Name</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead className="text-right">Documents</TableHead>
                <TableHead className="pr-4 text-right">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((c) => (
                <ClientRow
                  key={c.id}
                  client={c}
                  invoices={byClient.get(c.id) ?? []}
                  today={today}
                  currency={settings.defaultCurrency}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function ClientRow({
  client,
  invoices,
  today,
  currency,
}: {
  client: Client;
  invoices: Invoice[];
  today: string;
  currency: string;
}) {
  const router = useRouter();
  const s = summarize(invoices, today);
  return (
    <TableRow className="cursor-pointer" onClick={() => router.push(`/contacts/${client.id}`)}>
      <TableCell className="pl-4 font-medium">
        <Link href={`/contacts/${client.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>
          {client.name}
        </Link>
      </TableCell>
      <TableCell className="hidden text-muted-foreground md:table-cell">{client.email || "—"}</TableCell>
      <TableCell className="text-right tabular-nums">{invoices.length}</TableCell>
      <TableCell
        className={cn("pr-4 text-right tabular-nums", s.overdueCount ? "text-ink-overdue" : s.outstandingCount ? "" : "text-muted-foreground")}
      >
        {formatTotals(s.outstanding, invoices[0]?.currency ?? currency)}
      </TableCell>
    </TableRow>
  );
}
