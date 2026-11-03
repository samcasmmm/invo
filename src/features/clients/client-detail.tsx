"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArchiveIcon, ArchiveRestoreIcon, ArrowLeftIcon, FileTextIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, NotFound, TableSkeleton } from "@/components/data-states";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/hooks/use-today";
import { deleteClient, setClientArchived, useClient } from "@/lib/db/clients";
import { useInvoices } from "@/lib/db/invoices";
import type { Client } from "@/lib/db/types";
import { errorMessage } from "@/lib/errors";
import { formatTotals, summarize } from "@/lib/invoice-summary";
import { InvoiceTable } from "@/features/invoices/invoice-table";
import { NewInvoiceButton } from "@/features/invoices/new-invoice-button";
import { ClientSheet } from "./client-sheet";

export function ClientDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const client = useClient(id);
  const invoices = useInvoices();
  const today = useToday();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const theirs = useMemo(() => (invoices ?? []).filter((i) => i.clientId === id), [invoices, id]);
  const clientMap = useMemo(() => new Map<string, Client>(client ? [[client.id, client]] : []), [client]);

  if (client === undefined || invoices === undefined) return <DetailSkeleton />;
  if (client === null)
    return (
      <PageBody>
        <NotFound what="client">
          <Button asChild variant="outline">
            <Link href="/clients">Back to clients</Link>
          </Button>
        </NotFound>
      </PageBody>
    );

  const s = summarize(theirs, today);
  const fallbackCurrency = theirs[0]?.currency ?? "INR";

  async function toggleArchive() {
    try {
      await setClientArchived(client!.id, !client!.archivedAt);
      toast.success(client!.archivedAt ? `Restored ${client!.name}` : `Archived ${client!.name}`);
    } catch (err) {
      toast.error("Couldn't update the client", { description: errorMessage(err) });
    }
  }

  async function remove() {
    const result = await deleteClient(client!.id);
    if (result.ok) {
      toast.success(`Deleted ${client!.name}`);
      router.push("/clients");
    } else toast.error("Couldn't delete the client", { description: result.reason });
  }

  return (
    <PageBody className="space-y-8">
      <div className="space-y-4">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground print:hidden"
        >
          <ArrowLeftIcon className="size-4" /> Clients
        </Link>
        <PageHeader
          title={client.name}
          description={client.archivedAt ? "Archived. Restore this client to bill them again." : undefined}
          actions={
            <>
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <PencilIcon /> Edit
              </Button>
              <Button variant="outline" onClick={toggleArchive}>
                {client.archivedAt ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
                {client.archivedAt ? "Restore" : "Archive"}
              </Button>
              {theirs.length === 0 ? (
                <Button variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
                  <Trash2Icon /> Delete
                </Button>
              ) : null}
              {client.archivedAt ? null : <NewInvoiceButton clientId={client.id}>New invoice</NewInvoiceButton>}
            </>
          }
        />
      </div>

      <dl className="grid gap-x-8 gap-y-5 rounded-lg border bg-card shadow-card p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Outstanding" value={formatTotals(s.outstanding, fallbackCurrency)} strong />
        <Detail
          label="Overdue"
          value={formatTotals(s.overdue, fallbackCurrency)}
          tone={s.overdueCount ? "overdue" : undefined}
        />
        <Detail label="Email" value={client.email} href={client.email ? `mailto:${client.email}` : undefined} />
        <Detail label="Phone" value={client.phone} href={client.phone ? `tel:${client.phone}` : undefined} />
        <Detail label="Billing address" value={client.address} multiline />
        <Detail label="Tax ID" value={client.taxId} />
        {client.notes ? <Detail label="Private notes" value={client.notes} multiline /> : null}
      </dl>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Invoices</h2>
        {theirs.length === 0 ? (
          <EmptyState
            icon={<FileTextIcon />}
            title={`No invoices for ${client.name} yet`}
            description="Invoices you create for this client will be listed here."
          >
            {client.archivedAt ? null : <NewInvoiceButton clientId={client.id}>Create an invoice</NewInvoiceButton>}
          </EmptyState>
        ) : (
          <InvoiceTable invoices={theirs} clients={clientMap} today={today} hideClient />
        )}
      </section>

      <ClientSheet open={editOpen} onOpenChange={setEditOpen} client={client} />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {client.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the client from this browser. It can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep client</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Delete client
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageBody>
  );
}

function Detail({
  label,
  value,
  href,
  multiline,
  strong,
  tone,
}: {
  label: string;
  value: string;
  href?: string;
  multiline?: boolean;
  strong?: boolean;
  tone?: "overdue";
}) {
  const content = value ? (
    href ? (
      <a href={href} className="underline-offset-4 hover:underline">
        {value}
      </a>
    ) : (
      value
    )
  ) : (
    <span className="text-muted-foreground">—</span>
  );
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={[
          "mt-1 break-words",
          multiline ? "whitespace-pre-line" : "",
          strong ? "text-lg font-semibold tabular-nums" : "",
          tone === "overdue" ? "text-ink-overdue tabular-nums" : "",
        ].join(" ")}
      >
        {content}
      </dd>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <PageBody className="space-y-8">
      <div className="space-y-4">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-64" />
      </div>
      <Skeleton className="h-36 w-full rounded-lg" />
      <TableSkeleton rows={3} />
    </PageBody>
  );
}
