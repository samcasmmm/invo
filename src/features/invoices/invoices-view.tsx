'use client';

import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SearchIcon } from 'lucide-react';
import { EmptyState, TableSkeleton } from '@/components/data-states';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToday } from '@/hooks/use-today';
import { todayISO } from '@/lib/core/dates';
import { useActiveBusiness } from '@/lib/db/businesses';
import { useClients } from '@/lib/db/clients';
import { useInvoices } from '@/lib/db/invoices';
import type { Client, DisplayStatus, Invoice } from '@/lib/db/types';
import { DOC_TYPE_IDS, docType, isDocType, statusLabel, type DocType } from '@/lib/billing/doc-types';
import { displayStatus } from '@/lib/billing/status';
import { formatTotals, matchesQuery, sumByCurrency } from '@/lib/billing/summary';
import { cn } from '@/lib/utils';
import { invoiceClientName, InvoiceTable } from './invoice-table';
import { DOC_ICONS, NewInvoiceButton } from './new-invoice-button';

type Filter = 'all' | DisplayStatus;

export function InvoicesView() {
  const params = useSearchParams();
  const rawType = params.get('type');
  const type: DocType = isDocType(rawType) ? rawType : 'invoice';
  const all = useInvoices();
  const clients = useClients();
  const business = useActiveBusiness();
  const today = useToday();
  const router = useRouter();
  const pathname = usePathname();
  const cfg = docType(type);

  const filters: Filter[] = ['all', ...cfg.filters];
  const rawStatus = params.get('status') as Filter;
  const filter: Filter = filters.includes(rawStatus) ? rawStatus : 'all';
  const query = params.get('q') ?? '';

  const clientMap = useMemo(() => new Map<string, Client>((clients ?? []).map((c) => [c.id, c])), [clients]);

  function setParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v && v !== 'all') next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const typeCounts = new Map<DocType, number>();
  for (const d of all ?? []) typeCounts.set(d.type, (typeCounts.get(d.type) ?? 0) + 1);

  const typeTabs = (
    <Tabs value={type} onValueChange={(v) => setParams({ type: v === 'invoice' ? null : v, status: null })}>
      <TabsList className='h-auto flex-wrap bg-transparent p-0'>
        {DOC_TYPE_IDS.map((t) => {
          const Icon = DOC_ICONS[t];
          return (
            <TabsTrigger
              key={t}
              value={t}
              className='h-9 rounded-md border border-transparent px-3 data-[state=active]:border-border data-[state=active]:bg-card data-[state=active]:shadow-card'
            >
              <Icon />
              {docType(t).plural}
              {typeCounts.get(t) ? (
                <span className='text-muted-foreground tabular-nums'>{typeCounts.get(t)}</span>
              ) : null}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );

  if (!all || !clients || !business) return <InvoicesSkeleton />;

  const docs = all.filter((d) => d.type === type);

  if (docs.length === 0) {
    const Icon = DOC_ICONS[type];
    return (
      <div className='space-y-5'>
        {typeTabs}
        <EmptyState
          icon={<Icon />}
          title={`Create your first ${cfg.slug}`}
          description={
            business.name
              ? EMPTY_COPY[type]
              : 'Tip: add your business details in Settings first, so they appear on every document.'
          }
        >
          <NewInvoiceButton type={type} />
        </EmptyState>
      </div>
    );
  }

  const counts = new Map<Filter, number>([['all', docs.length]]);
  for (const d of docs) {
    const s = displayStatus(d, today);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }

  const visible = docs.filter(
    (d) =>
      (filter === 'all' || displayStatus(d, today) === filter) &&
      matchesQuery([d.number, invoiceClientName(d, clientMap)], query),
  );

  return (
    <div className='space-y-5'>
      {typeTabs}
      <StatsStrip type={type} docs={docs} today={today} currency={business.defaultCurrency} />

      <div className='flex flex-wrap items-center gap-3'>
        <Tabs value={filter} onValueChange={(v) => setParams({ status: v })} className='max-w-full overflow-x-auto'>
          <TabsList>
            {filters.map((f) => (
              <TabsTrigger key={f} value={f} disabled={f !== 'all' && f !== filter && !counts.get(f)}>
                {f === 'all' ? 'All' : statusLabel(type, f)}
                {counts.get(f) ? <span className='text-muted-foreground tabular-nums'>{counts.get(f)}</span> : null}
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
            placeholder={`Search number or ${cfg.partyLabel === 'Vendor' ? 'vendor' : 'client'}`}
            aria-label={`Search ${cfg.plural.toLowerCase()}`}
            defaultValue={query}
            onChange={(e) => setParams({ q: e.target.value })}
          />
        </InputGroup>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            query
              ? `No ${cfg.plural.toLowerCase()} match “${query}”`
              : `No ${statusLabel(type, filter as DisplayStatus).toLowerCase()} ${cfg.plural.toLowerCase()}`
          }
          description={query ? 'Search by number or name.' : 'Pick another status to see more.'}
        />
      ) : (
        <InvoiceTable invoices={visible} clients={clientMap} today={today} type={type} />
      )}
    </div>
  );
}

const EMPTY_COPY: Record<DocType, string> = {
  invoice: 'Add line items, set tax and a due date, then print it or save it as a PDF.',
  quotation: 'Quote a price with a validity date. When the client agrees, turn it into an invoice in one click.',
  receipt: 'Give a customer proof of a payment you received.',
  'purchase-order': 'Order goods or services from a vendor, with quantities, rates, and a delivery date.',
};

function inMonth(ts: string | undefined, today: string) {
  return Boolean(ts && today && todayISO(new Date(ts)).startsWith(today.slice(0, 7)));
}

function StatsStrip({
  type,
  docs,
  today,
  currency,
}: {
  type: DocType;
  docs: Invoice[];
  today: string;
  currency: string;
}) {
  const by = (pred: (d: Invoice) => boolean) => docs.filter(pred);
  const status = (d: Invoice) => displayStatus(d, today);
  const drafts = by((d) => d.status === 'draft').length;

  let tiles: { label: string; value: string; hint: string; tone?: 'overdue' }[];
  if (type === 'invoice') {
    const open = by((d) => d.status === 'sent');
    const overdue = open.filter((d) => status(d) === 'overdue');
    const paid = by((d) => d.status === 'paid' && inMonth(d.paidAt, today));
    tiles = [
      { label: 'Outstanding', value: formatTotals(sumByCurrency(open), currency), hint: `${open.length} open` },
      {
        label: 'Overdue',
        value: formatTotals(sumByCurrency(overdue), currency),
        hint: overdue.length ? `${overdue.length} past due` : 'Nothing late',
        tone: overdue.length ? 'overdue' : undefined,
      },
      { label: 'Paid this month', value: formatTotals(sumByCurrency(paid), currency), hint: `${paid.length} paid` },
      { label: 'Drafts', value: String(drafts), hint: 'Not sent yet' },
    ];
  } else if (type === 'quotation') {
    const open = by((d) => status(d) === 'sent');
    const accepted = by((d) => d.status === 'accepted');
    const expired = by((d) => status(d) === 'overdue');
    tiles = [
      { label: 'Awaiting reply', value: formatTotals(sumByCurrency(open), currency), hint: `${open.length} sent` },
      { label: 'Accepted', value: formatTotals(sumByCurrency(accepted), currency), hint: `${accepted.length} won` },
      { label: 'Expired', value: String(expired.length), hint: 'Past their validity date' },
      { label: 'Drafts', value: String(drafts), hint: 'Not sent yet' },
    ];
  } else if (type === 'receipt') {
    const issued = by((d) => d.status === 'sent');
    const month = issued.filter((d) => inMonth(d.sentAt, today));
    tiles = [
      {
        label: 'Received this month',
        value: formatTotals(sumByCurrency(month), currency),
        hint: `${month.length} receipts`,
      },
      { label: 'All receipts', value: formatTotals(sumByCurrency(issued), currency), hint: `${issued.length} issued` },
      { label: 'Drafts', value: String(drafts), hint: 'Not issued yet' },
    ];
  } else {
    const open = by((d) => d.status === 'sent');
    const fulfilled = by((d) => d.status === 'paid' && inMonth(d.paidAt, today));
    tiles = [
      { label: 'Open orders', value: formatTotals(sumByCurrency(open), currency), hint: `${open.length} issued` },
      {
        label: 'Fulfilled this month',
        value: formatTotals(sumByCurrency(fulfilled), currency),
        hint: `${fulfilled.length} orders`,
      },
      { label: 'Drafts', value: String(drafts), hint: 'Not issued yet' },
    ];
  }

  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border shadow-card',
        tiles.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3',
      )}
    >
      {tiles.map((t) => (
        <div key={t.label} className='bg-card p-4 sm:p-5'>
          <dt className='text-[13px] font-medium text-muted-foreground'>{t.label}</dt>
          <dd className={cn('mt-1.5 text-xl font-semibold tabular-nums', t.tone === 'overdue' && 'text-ink-overdue')}>
            {t.value}
          </dd>
          <dd className='mt-0.5 text-xs text-muted-foreground'>{t.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InvoicesSkeleton() {
  return (
    <div className='space-y-5' aria-busy='true'>
      <div className='h-9 w-120 max-w-full animate-pulse rounded-md bg-muted' />
      <div className='h-26 animate-pulse rounded-lg border bg-card' />
      <TableSkeleton />
    </div>
  );
}
