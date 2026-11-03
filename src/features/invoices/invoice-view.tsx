'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftIcon,
  ArrowRightLeftIcon,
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
  XIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { NotFound } from '@/components/data-states';
import { PageBody } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/status';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useToday } from '@/hooks/use-today';
import { useActiveBusiness } from '@/lib/db/businesses';
import { useClient } from '@/lib/db/clients';
import {
  convertToInvoice,
  deleteInvoice,
  duplicateInvoice,
  markAccepted,
  markDeclined,
  markPaid,
  markSent,
  markUnpaid,
  revertToDraft,
  setTemplate,
  undoDecision,
  useInvoice,
  voidInvoice,
} from '@/lib/db/invoices';
import type { DisplayStatus, Invoice } from '@/lib/db/types';
import { docType } from '@/lib/billing/doc-types';
import { errorMessage } from '@/lib/core/errors';
import { displayStatus } from '@/lib/billing/status';
import { invoiceTotal } from '@/lib/billing/summary';
import { formatMoney } from '@/lib/core/money';
import { InvoiceDocument } from './invoice-document';
import { TemplatePicker } from './template-picker';

type Confirm = 'void' | 'delete' | 'revert' | null;

export function InvoiceView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const invoice = useInvoice(id);
  const business = useActiveBusiness();
  const client = useClient(invoice?.clientId);
  const today = useToday();
  const status = invoice ? displayStatus(invoice, today) : undefined;

  if (invoice === undefined || business === undefined || client === undefined) return <ViewSkeleton />;
  if (invoice === null || !business)
    return (
      <PageBody>
        <NotFound what='document'>
          <Button asChild variant='outline'>
            <Link href='/billing'>Back to billing</Link>
          </Button>
        </NotFound>
      </PageBody>
    );

  const cfg = docType(invoice.type);
  const listHref = invoice.type === 'invoice' ? '/billing' : `/billing?type=${invoice.type}`;

  return (
    <PageBody className='space-y-6'>
      <div className='space-y-4 print:hidden'>
        <Link
          href={listHref}
          className='inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'
        >
          <ArrowLeftIcon className='size-4' /> {cfg.plural}
        </Link>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
          <div className='min-w-0 flex-1'>
            <div className='flex flex-wrap items-center gap-3'>
              <h1 className='text-[26px] leading-tight font-semibold'>{invoice.number}</h1>
              <StatusBadge status={status!} type={invoice.type} />
            </div>
            <p className='mt-1 text-sm text-muted-foreground'>
              {cfg.label} · {(invoice.clientSnapshot ?? client)?.name ?? `No ${cfg.partyLabel.toLowerCase()}`} ·{' '}
              <span className='tabular-nums'>{formatMoney(invoiceTotal(invoice), invoice.currency)}</span>
              {invoice.sourceId ? (
                <>
                  {' · '}
                  <Link href={`/billing/${invoice.sourceId}`} className='underline'>
                    From quotation
                  </Link>
                </>
              ) : null}
              {invoice.convertedToId ? (
                <>
                  {' · '}
                  <Link href={`/billing/${invoice.convertedToId}`} className='underline'>
                    View invoice
                  </Link>
                </>
              ) : null}
            </p>
          </div>
          <InvoiceActions invoice={invoice} status={status!} />
        </div>
      </div>

      <div className='flex flex-wrap items-center justify-between gap-3 print:hidden'>
        <TemplatePicker
          value={invoice.template}
          onChange={async (t) => {
            await setTemplate(invoice.id, t);
          }}
        />
      </div>

      <InvoiceDocument invoice={invoice} business={business} client={client} status={status!} />
    </PageBody>
  );
}

function InvoiceActions({ invoice, status }: { invoice: Invoice; status: DisplayStatus }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const cfg = docType(invoice.type);
  const noun = cfg.slug;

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
    window.addEventListener('afterprint', () => (document.title = title), { once: true });
    window.print();
  }

  const n = invoice.number;
  const s = invoice.status;
  const duplicate = () =>
    run(async () => {
      const copy = await duplicateInvoice(invoice.id);
      router.push(`/billing/${copy.id}/edit`);
    }, `Duplicated ${n}`);
  const convert = () =>
    run(async () => {
      const inv = await convertToInvoice(invoice.id);
      router.push(`/billing/${inv.id}/edit`);
    }, `Created an invoice from ${n}`);

  const primary: React.ReactNode[] = [];
  if (s === 'draft') {
    primary.push(
      <Button key='edit' variant='outline' asChild>
        <Link href={`/billing/${invoice.id}/edit`}>
          <PencilIcon /> Edit
        </Link>
      </Button>,
      <Button
        key='send'
        disabled={busy}
        onClick={() =>
          run(
            () => markSent(invoice.id),
            `${n} ${invoice.type === 'invoice' || invoice.type === 'quotation' ? 'marked as sent' : 'issued'}`,
          )
        }
      >
        <SendIcon /> {cfg.sendVerb}
      </Button>,
    );
  }
  if (s === 'sent' && invoice.type === 'invoice')
    primary.push(
      <Button key='paid' disabled={busy} onClick={() => run(() => markPaid(invoice.id), `${n} marked as paid`)}>
        <CheckIcon /> Mark as paid
      </Button>,
    );
  if (s === 'sent' && invoice.type === 'purchase-order')
    primary.push(
      <Button key='fulfil' disabled={busy} onClick={() => run(() => markPaid(invoice.id), `${n} marked as fulfilled`)}>
        <CheckIcon /> Mark as fulfilled
      </Button>,
    );
  if (s === 'sent' && invoice.type === 'quotation')
    primary.push(
      <Button
        key='decline'
        variant='outline'
        disabled={busy}
        onClick={() => run(() => markDeclined(invoice.id), `${n} marked as declined`)}
      >
        <XIcon /> Declined
      </Button>,
      <Button
        key='accept'
        disabled={busy}
        onClick={() => run(() => markAccepted(invoice.id), `${n} marked as accepted`)}
      >
        <CheckIcon /> Accepted
      </Button>,
    );
  if (invoice.type === 'quotation' && s === 'accepted' && !invoice.convertedToId)
    primary.push(
      <Button key='convert' disabled={busy} onClick={convert}>
        <ArrowRightLeftIcon /> Convert to invoice
      </Button>,
    );

  const canRevert = s === 'sent' || s === 'void' || s === 'accepted' || s === 'declined';
  const canVoid = s === 'sent';
  const canDelete = s === 'draft' || s === 'void' || s === 'declined';

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Button variant='outline' onClick={print}>
        <PrinterIcon /> Print or save PDF
      </Button>
      {primary}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant='outline' size='icon' aria-label='More actions'>
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-56'>
          <DropdownMenuItem onSelect={duplicate}>
            <CopyIcon /> Duplicate
          </DropdownMenuItem>
          {invoice.type === 'quotation' && !invoice.convertedToId && s !== 'accepted' && s !== 'draft' ? (
            <DropdownMenuItem onSelect={convert}>
              <ArrowRightLeftIcon /> Convert to invoice
            </DropdownMenuItem>
          ) : null}
          {s === 'paid' ? (
            <DropdownMenuItem
              onSelect={() =>
                run(
                  () => markUnpaid(invoice.id),
                  invoice.type === 'invoice' ? `${n} marked as unpaid` : `${n} reopened`,
                )
              }
            >
              <Undo2Icon /> {invoice.type === 'invoice' ? 'Mark as unpaid' : 'Reopen order'}
            </DropdownMenuItem>
          ) : null}
          {s === 'accepted' || s === 'declined' ? (
            <DropdownMenuItem onSelect={() => run(() => undoDecision(invoice.id), `${n} is awaiting a reply again`)}>
              <Undo2Icon /> Undo {s === 'accepted' ? 'accepted' : 'declined'}
            </DropdownMenuItem>
          ) : null}
          {canRevert ? (
            <DropdownMenuItem onSelect={() => setConfirm('revert')}>
              <RotateCcwIcon /> Revert to draft
            </DropdownMenuItem>
          ) : null}
          {canVoid ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant='destructive' onSelect={() => setConfirm('void')}>
                <BanIcon /> {invoice.type === 'purchase-order' ? 'Cancel order' : `Void ${noun}`}
              </DropdownMenuItem>
            </>
          ) : null}
          {canDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant='destructive' onSelect={() => setConfirm('delete')}>
                <Trash2Icon /> Delete {noun}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          {confirm === 'void' ? (
            <ConfirmBody
              title={invoice.type === 'purchase-order' ? `Cancel ${n}?` : `Void ${n}?`}
              description={`Use this when a ${noun} was issued by mistake or replaced. It stays in your records, marked ${
                invoice.type === 'purchase-order' ? 'cancelled' : 'void'
              }.`}
              cancel='Keep it'
              action={invoice.type === 'purchase-order' ? 'Cancel order' : `Void ${noun}`}
              destructive
              onConfirm={() =>
                run(() => voidInvoice(invoice.id), `${n} ${invoice.type === 'purchase-order' ? 'cancelled' : 'voided'}`)
              }
            />
          ) : confirm === 'delete' ? (
            <ConfirmBody
              title={`Delete ${n}?`}
              description={`This removes the ${noun} from this browser. It can't be undone.`}
              cancel='Keep it'
              action={`Delete ${noun}`}
              destructive
              onConfirm={() =>
                run(
                  () => deleteInvoice(invoice.id),
                  `${n} deleted`,
                  () => router.push(invoice.type === 'invoice' ? '/billing' : `/billing?type=${invoice.type}`),
                )
              }
            />
          ) : confirm === 'revert' ? (
            <ConfirmBody
              title={`Revert ${n} to a draft?`}
              description={
                status === 'void'
                  ? `The ${noun} becomes editable again.`
                  : `Do this only if you need to fix something. If it was already shared, send the corrected version.`
              }
              cancel='Cancel'
              action='Revert to draft'
              onConfirm={() =>
                run(
                  () => revertToDraft(invoice.id),
                  `${n} is a draft again`,
                  () => router.push(`/billing/${invoice.id}/edit`),
                )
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
        <AlertDialogAction variant={destructive ? 'destructive' : 'default'} onClick={onConfirm}>
          {action}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

export function ViewSkeleton() {
  return (
    <PageBody className='space-y-6'>
      <div className='space-y-3' aria-busy='true'>
        <Skeleton className='h-4 w-24' />
        <Skeleton className='h-8 w-56' />
      </div>
      <Skeleton className='mx-auto aspect-210/297 w-full max-w-[210mm] rounded-sm' />
    </PageBody>
  );
}
