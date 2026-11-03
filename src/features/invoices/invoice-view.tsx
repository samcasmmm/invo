"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  BanIcon,
  CheckIcon,
  CopyIcon,
  EllipsisIcon,
  PencilIcon,
  PrinterIcon,
  RotateCcwIcon,
  SendIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { NotFound } from "@/components/data-states";
import { PageBody } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/hooks/use-today";
import { useClient } from "@/lib/db/clients";
import {
  deleteInvoice,
  duplicateInvoice,
  markPaid,
  markSent,
  markUnpaid,
  revertToDraft,
  useInvoice,
  voidInvoice,
} from "@/lib/db/invoices";
import { useSettings } from "@/lib/db/settings";
import type { DisplayStatus, Invoice } from "@/lib/db/types";
import { errorMessage } from "@/lib/errors";
import { displayStatus } from "@/lib/invoice-status";
import { invoiceTotal } from "@/lib/invoice-summary";
import { formatMoney } from "@/lib/money";
import { InvoiceDocument } from "./invoice-document";

type Confirm = "void" | "delete" | "revert" | null;

export function InvoiceView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const invoice = useInvoice(id);
  const settings = useSettings();
  const client = useClient(invoice?.clientId);
  const today = useToday();
  const status = invoice ? displayStatus(invoice, today) : undefined;


  if (invoice === undefined || settings === undefined || client === undefined) return <ViewSkeleton />;
  if (invoice === null)
    return (
      <PageBody>
        <NotFound what="invoice">
          <Button asChild variant="outline">
            <Link href="/invoices">Back to invoices</Link>
          </Button>
        </NotFound>
      </PageBody>
    );

  return (
    <PageBody className="space-y-6">
      <div className="space-y-4 print:hidden">
        <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" /> Invoices
          </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[26px] leading-tight font-semibold tabular-nums">{invoice.number}</h1>
              <StatusBadge status={status!} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {(invoice.clientSnapshot ?? client)?.name ?? "No client"} ·{" "}
              <span className="tabular-nums">{formatMoney(invoiceTotal(invoice), invoice.currency)}</span>
            </p>
          </div>
          <InvoiceActions invoice={invoice} status={status!} />
        </div>
      </div>

      <InvoiceDocument invoice={invoice} business={settings} client={client} status={status!} />
    </PageBody>
  );
}

function InvoiceActions({ invoice, status }: { invoice: Invoice; status: DisplayStatus }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, success: string, then?: () => void) {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      then?.();
    } catch (err) {
      toast.error("That didn't work", { description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  function print() {
    const title = document.title;
    document.title = invoice.number; // becomes the suggested PDF file name
    window.addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }

  const n = invoice.number;
  const duplicate = () =>
    run(
      async () => {
        const copy = await duplicateInvoice(invoice.id);
        router.push(`/invoices/${copy.id}/edit`);
      },
      `Duplicated ${n}`,
    );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" onClick={print}>
        <PrinterIcon /> Print or save PDF
      </Button>

      {invoice.status === "draft" ? (
        <>
          <Button variant="outline" asChild>
            <Link href={`/invoices/${invoice.id}/edit`}>
              <PencilIcon /> Edit
            </Link>
          </Button>
          <Button disabled={busy} onClick={() => run(() => markSent(invoice.id), `${n} marked as sent`)}>
            <SendIcon /> Mark as sent
          </Button>
        </>
      ) : null}
      {invoice.status === "sent" ? (
        <Button disabled={busy} onClick={() => run(() => markPaid(invoice.id), `${n} marked as paid`)}>
          <CheckIcon /> Mark as paid
        </Button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="More actions">
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={duplicate}>
            <CopyIcon /> Duplicate
          </DropdownMenuItem>
          {invoice.status === "paid" ? (
            <DropdownMenuItem onSelect={() => run(() => markUnpaid(invoice.id), `${n} marked as unpaid`)}>
              <Undo2Icon /> Mark as unpaid
            </DropdownMenuItem>
          ) : null}
          {invoice.status === "sent" || invoice.status === "void" ? (
            <DropdownMenuItem onSelect={() => setConfirm("revert")}>
              <RotateCcwIcon /> Revert to draft
            </DropdownMenuItem>
          ) : null}
          {invoice.status === "sent" ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("void")}>
                <BanIcon /> Void invoice
              </DropdownMenuItem>
            </>
          ) : null}
          {invoice.status === "draft" || invoice.status === "void" ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}>
                <Trash2Icon /> Delete invoice
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          {confirm === "void" ? (
            <ConfirmBody
              title={`Void ${n}?`}
              description="Use this when an invoice was sent by mistake or replaced. It stays in your records, marked void, and no longer counts as outstanding."
              cancel="Keep it"
              action="Void invoice"
              destructive
              onConfirm={() => run(() => voidInvoice(invoice.id), `${n} voided`)}
            />
          ) : confirm === "delete" ? (
            <ConfirmBody
              title={`Delete ${n}?`}
              description="This removes the invoice from this browser. It can't be undone."
              cancel="Keep it"
              action="Delete invoice"
              destructive
              onConfirm={() => run(() => deleteInvoice(invoice.id), `${n} deleted`, () => router.push("/invoices"))}
            />
          ) : confirm === "revert" ? (
            <ConfirmBody
              title={`Revert ${n} to a draft?`}
              description={
                status === "void"
                  ? "The invoice becomes editable again and stops being marked void."
                  : "Do this only if you need to fix something. If the client already has the invoice, send them the corrected version."
              }
              cancel="Cancel"
              action="Revert to draft"
              onConfirm={() =>
                run(() => revertToDraft(invoice.id), `${n} is a draft again`, () => router.push(`/invoices/${invoice.id}/edit`))
              }
            />
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ConfirmBody({
  title,
  description,
  cancel,
  action,
  destructive,
  onConfirm,
}: {
  title: string;
  description: string;
  cancel: string;
  action: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{cancel}</AlertDialogCancel>
        <AlertDialogAction variant={destructive ? "destructive" : "default"} onClick={onConfirm}>
          {action}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

export function ViewSkeleton() {
  return (
    <PageBody className="space-y-6">
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-56" />
      </div>
      <Skeleton className="mx-auto aspect-[210/297] w-full max-w-[210mm] rounded-sm" />
    </PageBody>
  );
}
