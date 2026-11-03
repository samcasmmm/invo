'use client';

import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FileTextIcon, SearchIcon } from 'lucide-react';
import { EmptyState, TableSkeleton } from '@/components/data-states';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToday } from '@/hooks/use-today';
import { useClients } from '@/lib/db/clients';
import { useInvoices } from '@/lib/db/invoices';
import { useSettings } from '@/lib/db/settings';
import type { Client, DisplayStatus } from '@/lib/db/types';
import { displayStatus, STATUS_LABEL, STATUS_ORDER } from '@/lib/invoice-status';
import { todayISO } from '@/lib/dates';
import { formatTotals, matchesQuery, sumByCurrency, summarize } from '@/lib/invoice-summary';
import { cn } from '@/lib/utils';
import { invoiceClientName, InvoiceTable } from './invoice-table';
import { NewInvoiceButton } from './new-invoice-button';

type Filter = 'all' | DisplayStatus;
const FILTERS: Filter[] = ['all', ...STATUS_ORDER];

export function InvoicesView() {
  const invoices = useInvoices();
  const clients = useClients();
  const settings = useSettings();
  const today = useToday();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const filter = (FILTERS.includes(params.get('status') as Filter) ? params.get('status') : 'all') as Filter;
  const query = params.get('q') ?? '';

  const clientMap = useMemo(() => new Map<string, Client>((clients ?? []).map((c) => [c.id, c])), [clients]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value && value !== 'all') next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  if (!invoices || !clients || !settings) return <InvoicesSkeleton />;

  if (invoices.length === 0) {
    return (
      <EmptyState
        icon={<FileTextIcon />}
        title='Create your first invoice'
        description={
          settings.name
            ? 'Add line items, set tax and a due date, then print it or save it as a PDF.'
            : 'Tip: add your business details in Settings first, so they appear on every invoice.'
        }
      >
        <NewInvoiceButton>New invoice</NewInvoiceButton>
      </EmptyState>
    );
  }

  const counts = new Map<Filter, number>([['all', invoices.length]]);
  for (const inv of invoices) {
    const s = displayStatus(inv, today);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }

  const visible = invoices.filter(
    (inv) =>
      (filter === 'all' || displayStatus(inv, today) === filter) &&
      matchesQuery([inv.number, invoiceClientName(inv, clientMap)], query),
  );

  const summary = summarize(invoices, today);
  const currency = settings.defaultCurrency;
  const monthStart = today.slice(0, 7);
  const paidRecently = invoices.filter(
    (i) => i.status === 'paid' && i.paidAt && todayISO(new Date(i.paidAt)).startsWith(monthStart),
  );
  const paidThisMonth = sumByCurrency(paidRecently);
  const paidThisMonthCount = paidRecently.length;

  return (
    <div className='space-y-5'>
      <dl className='grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border shadow-card lg:grid-cols-4'>
        <Stat
          label='Outstanding'
          value={formatTotals(summary.outstanding, currency)}
          hint={`${summary.outstandingCount} open`}
        />
        <Stat
          label='Overdue'
          value={formatTotals(summary.overdue, currency)}
          hint={summary.overdueCount ? `${summary.overdueCount} past due` : 'Nothing late'}
          tone={summary.overdueCount ? 'overdue' : undefined}
        />
        <Stat
          label='Paid this month'
          value={formatTotals(paidThisMonth, currency)}
          hint={`${paidThisMonthCount} paid`}
        />
        <Stat label='Drafts' value={String(counts.get('draft') ?? 0)} hint='Not sent yet' />
      </dl>

      <div className='flex flex-wrap items-center gap-3'>
        <Tabs value={filter} onValueChange={(v) => setParam('status', v)} className='max-w-full overflow-x-auto'>
          <TabsList>
            {FILTERS.map((f) => (
              <TabsTrigger key={f} value={f} disabled={f !== 'all' && f !== filter && !counts.get(f)}>
                {f === 'all' ? 'All' : STATUS_LABEL[f]}
                {counts.get(f) ? <span className='tabular-nums text-muted-foreground'>{counts.get(f)}</span> : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <InputGroup className='w-full sm:ml-auto sm:w-72'>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type='search'
            placeholder='Search number or client'
            aria-label='Search invoices'
            defaultValue={query}
            onChange={(e) => setParam('q', e.target.value)}
          />
        </InputGroup>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            query
              ? `No invoices match “${query}”`
              : `No ${STATUS_LABEL[filter as DisplayStatus]?.toLowerCase()} invoices`
          }
          description={query ? 'Search by invoice number or client name.' : 'Pick another status to see more.'}
        />
      ) : (
        <InvoiceTable invoices={visible} clients={clientMap} today={today} />
      )}
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: 'overdue' }) {
  return (
    <div className='bg-card p-4 sm:p-5'>
      <dt className='text-[13px] font-medium text-muted-foreground'>{label}</dt>
      <dd className={cn('mt-1.5 text-xl font-semibold tabular-nums', tone === 'overdue' && 'text-ink-overdue')}>
        {value}
      </dd>
      <dd className='mt-0.5 text-xs text-muted-foreground'>{hint}</dd>
    </div>
  );
}

export function InvoicesSkeleton() {
  return (
    <div className='space-y-5' aria-busy='true'>
      <div className='h-26 animate-pulse rounded-lg border bg-card' />
      <TableSkeleton />
    </div>
  );
}
