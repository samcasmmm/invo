"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import type { Client, Invoice } from "@/lib/db/types";
import { displayStatus } from "@/lib/invoice-status";
import { invoiceTotal } from "@/lib/invoice-summary";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function invoiceClientName(invoice: Invoice, clients: Map<string, Client>): string {
  return invoice.clientSnapshot?.name || (invoice.clientId && clients.get(invoice.clientId)?.name) || "";
}

export function InvoiceTable({
  invoices,
  clients,
  today,
  hideClient,
}: {
  invoices: Invoice[];
  clients: Map<string, Client>;
  today: string;
  hideClient?: boolean;
}) {
  const router = useRouter();
  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Number</TableHead>
            {hideClient ? null : <TableHead>Client</TableHead>}
            <TableHead className="hidden sm:table-cell">Issued</TableHead>
            <TableHead className="hidden sm:table-cell">Due</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4 text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((inv) => {
            const status = displayStatus(inv, today);
            const href = `/invoices/${inv.id}`;
            const clientName = invoiceClientName(inv, clients);
            return (
              <TableRow key={inv.id} className="cursor-pointer" onClick={() => router.push(href)}>
                <TableCell className="pl-4 font-medium tabular-nums">
                  <Link href={href} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                    {inv.number}
                  </Link>
                </TableCell>
                {hideClient ? null : (
                  <TableCell className={cn("max-w-56 truncate", !clientName && "text-muted-foreground")}>
                    {clientName || "No client"}
                  </TableCell>
                )}
                <TableCell className="hidden tabular-nums text-muted-foreground sm:table-cell">
                  {formatDate(inv.issueDate)}
                </TableCell>
                <TableCell
                  className={cn(
                    "hidden tabular-nums sm:table-cell",
                    status === "overdue" ? "text-ink-overdue" : "text-muted-foreground",
                  )}
                >
                  {formatDate(inv.dueDate)}
                </TableCell>
                <TableCell>
                  <StatusBadge status={status} />
                </TableCell>
                <TableCell
                  className={cn("pr-4 text-right font-medium tabular-nums", status === "void" && "text-muted-foreground line-through")}
                >
                  {formatMoney(invoiceTotal(inv), inv.currency)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
