'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/status';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate } from '@/lib/core/dates';
import type { Client, Invoice } from '@/lib/db/types';
import { docType, type DocType } from '@/lib/billing/doc-types';
import { displayStatus } from '@/lib/billing/status';
import { invoiceTotal } from '@/lib/billing/summary';
import { formatMoney } from '@/lib/core/money';
import { cn } from '@/lib/utils';

export function invoiceClientName(invoice: Invoice, clients: Map<string, Client>): string {
  return invoice.clientSnapshot?.name || (invoice.clientId && clients.get(invoice.clientId)?.name) || '';
}

/** A table of billing documents. Pass `type` when all rows share one; otherwise a Type column is shown. */
export function InvoiceTable({
  invoices,
  clients,
  today,
  type,
  hideClient,
}: {
  invoices: Invoice[];
  clients: Map<string, Client>;
  today: string;
  type?: DocType;
  hideClient?: boolean;
}) {
  const router = useRouter();
  const cfg = type ? docType(type) : null;
  const date2Label = cfg ? cfg.date2?.label.replace(' date', '') : 'Due';
  const partyLabel = cfg?.partyLabel === 'Vendor' ? 'Vendor' : 'Client';
  return (
    <div className='overflow-hidden rounded-lg border bg-card shadow-card'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className='pl-4'>Number</TableHead>
            {type ? null : <TableHead>Type</TableHead>}
            {hideClient ? null : <TableHead>{partyLabel}</TableHead>}
            <TableHead className='hidden sm:table-cell'>Issued</TableHead>
            {date2Label ? <TableHead className='hidden sm:table-cell'>{date2Label}</TableHead> : null}
            <TableHead>Status</TableHead>
            <TableHead className='pr-4 text-right'>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((inv) => {
            const status = displayStatus(inv, today);
            const href = `/billing/${inv.id}`;
            const clientName = invoiceClientName(inv, clients);
            const rowCfg = docType(inv.type);
            return (
              <TableRow key={inv.id} className='cursor-pointer' onClick={() => router.push(href)}>
                <TableCell className='pl-4 font-medium'>
                  <Link href={href} className='hover:underline' onClick={(e) => e.stopPropagation()}>
                    {inv.number}
                  </Link>
                </TableCell>
                {type ? null : <TableCell className='text-muted-foreground'>{rowCfg.label}</TableCell>}
                {hideClient ? null : (
                  <TableCell className={cn('max-w-56 truncate', !clientName && 'text-muted-foreground')}>
                    {clientName || '—'}
                  </TableCell>
                )}
                <TableCell className='hidden text-muted-foreground tabular-nums sm:table-cell'>
                  {formatDate(inv.issueDate)}
                </TableCell>
                {date2Label ? (
                  <TableCell
                    className={cn(
                      'hidden tabular-nums sm:table-cell',
                      status === 'overdue' ? 'text-ink-overdue' : 'text-muted-foreground',
                    )}
                  >
                    {rowCfg.date2 ? formatDate(inv.dueDate) : '—'}
                  </TableCell>
                ) : null}
                <TableCell>
                  <StatusBadge status={status} type={inv.type} />
                </TableCell>
                <TableCell
                  className={cn(
                    'pr-4 text-right font-medium tabular-nums',
                    status === 'void' && 'text-muted-foreground line-through',
                  )}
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
