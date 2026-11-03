import Link from 'next/link';
import { formatDate, todayISO } from '@/lib/core/dates';
import type { Business, BusinessSnapshot, Client, ClientSnapshot, DisplayStatus, Invoice } from '@/lib/db/types';
import { docType, type DocTypeConfig } from '@/lib/billing/doc-types';
import { computeInvoiceTotals } from '@/lib/billing/math';
import { amountInWords, formatAmount, formatMoney, formatPercent } from '@/lib/core/money';
import { cn } from '@/lib/utils';

/**
 * A billing document as a printable A4 sheet, in one of three visual templates.
 * Templates are presentation only (ADR 0004). Plain text everywhere: user content is never injected as HTML.
 */

interface DocModel {
  cfg: DocTypeConfig;
  number: string;
  from: BusinessSnapshot;
  hasBusinessName: boolean;
  party: ClientSnapshot | null;
  dates: { label: string; value: string }[];
  lines: { id: string; n: number; description: string; qty: string; rate: string; tax: string; amount: string }[];
  anyTax: boolean;
  totals: { label: string; value: string; strong?: boolean; rule?: boolean }[];
  total: string;
  status: { text: string; tone: string };
  words: string;
  notes: string;
  terms: string;
}

function buildModel(invoice: Invoice, business: Business, client: Client | null, status: DisplayStatus): DocModel {
  const cfg = docType(invoice.type);
  const t = computeInvoiceTotals(invoice);
  const c = invoice.currency;
  const from = invoice.businessSnapshot ?? business;
  const localDate = (ts?: string) => (ts ? formatDate(todayISO(new Date(ts))) : '');
  const due = formatDate(invoice.dueDate);
  const draft = status === 'draft' ? ' · Draft' : '';

  let line: DocModel['status'];
  switch (invoice.type) {
    case 'quotation':
      line =
        status === 'accepted'
          ? { text: 'Accepted', tone: 'text-ink-paid' }
          : status === 'declined'
            ? { text: 'Declined', tone: 'text-ink-void' }
            : status === 'overdue'
              ? { text: `Expired on ${due}`, tone: 'text-ink-overdue' }
              : { text: `Valid until ${due}${draft}`, tone: 'text-paper-muted' };
      break;
    case 'receipt':
      line =
        status === 'void'
          ? { text: 'Void', tone: 'text-ink-void' }
          : {
              text: `Received on ${formatDate(invoice.issueDate)}${draft}`,
              tone: status === 'draft' ? 'text-paper-muted' : 'text-ink-paid',
            };
      break;
    case 'purchase-order':
      line =
        status === 'paid'
          ? { text: `Fulfilled${invoice.paidAt ? ` on ${localDate(invoice.paidAt)}` : ''}`, tone: 'text-ink-paid' }
          : status === 'void'
            ? { text: 'Cancelled', tone: 'text-ink-void' }
            : { text: `Deliver by ${due}${draft}`, tone: 'text-paper-muted' };
      break;
    default:
      line =
        status === 'paid'
          ? { text: `Paid${invoice.paidAt ? ` on ${localDate(invoice.paidAt)}` : ''}`, tone: 'text-ink-paid' }
          : status === 'void'
            ? { text: 'Void. Nothing is due.', tone: 'text-ink-void' }
            : status === 'overdue'
              ? { text: `Overdue. Was due ${due}`, tone: 'text-ink-overdue' }
              : { text: `Due ${due}${draft}`, tone: 'text-paper-muted' };
  }

  const lines = invoice.lineItems
    .map((l, i) => ({ l, lt: t.lines[i] }))
    .filter(({ l }) => l.description.trim() || l.unitPrice)
    .map(({ l, lt }, i) => ({
      id: l.id,
      n: i + 1,
      description: l.description || '—',
      qty: String(l.quantity),
      rate: formatAmount(l.unitPrice, c),
      tax: `${formatPercent(l.taxRateBps)}%`,
      amount: formatMoney(lt?.net ?? 0, c),
    }));

  const totals: DocModel['totals'] = [{ label: 'Subtotal', value: formatMoney(t.subtotal, c) }];
  if (t.discount) totals.push({ label: 'Discount', value: `−${formatMoney(t.discount, c)}` });
  for (const tx of t.taxes)
    totals.push({ label: `Tax (${formatPercent(tx.rateBps)}%)`, value: formatMoney(tx.tax, c) });
  totals.push({ label: 'Total', value: formatMoney(t.total, c), strong: true, rule: true });
  if (invoice.type === 'invoice' && status !== 'void') {
    if (status === 'paid') {
      totals.push({ label: 'Amount paid', value: formatMoney(t.total, c) });
      totals.push({ label: 'Amount due', value: formatMoney(0, c), strong: true });
    } else totals.push({ label: 'Amount due', value: formatMoney(t.total, c), strong: true });
  }
  if (invoice.type === 'receipt' && status !== 'void')
    totals.push({ label: 'Amount received', value: formatMoney(t.total, c), strong: true });

  const dates = [
    { label: invoice.type === 'receipt' ? 'Date received' : 'Date of issue', value: formatDate(invoice.issueDate) },
  ];
  if (cfg.date2) dates.push({ label: cfg.date2.docLabel, value: due });

  return {
    cfg,
    number: invoice.number,
    from,
    hasBusinessName: Boolean(from.name),
    party: invoice.clientSnapshot ?? client,
    dates,
    lines,
    anyTax: lines.some((l) => l.tax !== '0%'),
    totals,
    total: formatMoney(t.total, c),
    status: line,
    words: amountInWords(t.total, c),
    notes: invoice.notes,
    terms: invoice.terms,
  };
}

export function InvoiceDocument({
  invoice,
  business,
  client,
  status,
}: {
  invoice: Invoice;
  business: Business;
  client: Client | null;
  status: DisplayStatus;
}) {
  const m = buildModel(invoice, business, client, status);
  const Layout = invoice.template === 'classic' ? Classic : invoice.template === 'minimal' ? Minimal : Modern;
  return (
    <article
      aria-label={`${m.cfg.label} ${m.number}`}
      className='print-sheet relative mx-auto w-full max-w-[210mm] overflow-hidden rounded-lg bg-paper text-[13px] leading-relaxed text-paper-foreground shadow-sheet ring-1 ring-black/4'
    >
      <Layout m={m} />
    </article>
  );
}

/* ------------------------------ shared bits ------------------------------ */

function FromBlock({ m, strongClass = 'text-base font-semibold' }: { m: DocModel; strongClass?: string }) {
  return (
    <div className='min-w-0 space-y-0.5'>
      {m.hasBusinessName ? (
        <p className={strongClass}>{m.from.name}</p>
      ) : (
        <p className={cn(strongClass, 'text-paper-muted')}>
          Your business name{' '}
          <Link href='/settings' className='text-xs font-normal text-primary underline print:hidden'>
            Add in Settings
          </Link>
        </p>
      )}
      {m.from.address ? <p className='whitespace-pre-line text-paper-muted'>{m.from.address}</p> : null}
      {m.from.email ? <p className='text-paper-muted'>{m.from.email}</p> : null}
      {m.from.phone ? <p className='text-paper-muted'>{m.from.phone}</p> : null}
      {m.from.taxId ? <p className='text-paper-muted'>Tax ID {m.from.taxId}</p> : null}
    </div>
  );
}

function PartyBlock({ m }: { m: DocModel }) {
  return (
    <div>
      <h2 className='text-xs font-medium text-paper-muted'>{m.cfg.partyLabel}</h2>
      {m.party ? (
        <div className='mt-1 space-y-0.5'>
          <p className='font-semibold'>{m.party.name}</p>
          {m.party.address ? <p className='whitespace-pre-line'>{m.party.address}</p> : null}
          {m.party.email ? <p className='text-paper-muted'>{m.party.email}</p> : null}
          {m.party.taxId ? <p className='text-paper-muted'>Tax ID {m.party.taxId}</p> : null}
        </div>
      ) : (
        <p className='mt-1 text-paper-muted'>Not chosen yet.</p>
      )}
    </div>
  );
}

function NotesAndSignature({ m, gridClass }: { m: DocModel; gridClass?: string }) {
  return (
    <div
      className={cn('grid gap-8 sm:grid-cols-[minmax(0,1fr)_13rem] print:grid-cols-[minmax(0,1fr)_13rem]', gridClass)}
    >
      <div className='space-y-4'>
        {m.notes ? (
          <div>
            <h2 className='text-xs font-medium text-paper-muted'>Notes</h2>
            <p className='mt-0.5 wrap-break-word whitespace-pre-line'>{m.notes}</p>
          </div>
        ) : null}
        {m.terms ? (
          <div>
            <h2 className='text-xs font-medium text-paper-muted'>Terms</h2>
            <p className='mt-0.5 wrap-break-word whitespace-pre-line'>{m.terms}</p>
          </div>
        ) : null}
      </div>
      <div className='self-end text-right'>
        <p className='text-paper-muted'>For {m.from.name || 'your business'}</p>
        <div className='mt-12 border-t border-paper-rule pt-1.5 text-xs text-paper-muted'>Authorised signatory</div>
      </div>
    </div>
  );
}

function TotalsList({ m, className }: { m: DocModel; className?: string }) {
  return (
    <dl className={cn('w-full max-w-72', className)}>
      {m.totals.map((r) => (
        <div
          key={r.label}
          className={cn(
            'flex items-baseline justify-between gap-6 py-1.5',
            r.rule && 'mt-1 border-t border-paper-rule pt-2.5',
            r.strong && 'font-semibold',
          )}
        >
          <dt className={r.strong ? '' : 'text-paper-muted'}>{r.label}</dt>
          <dd className='tabular-nums'>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------- Modern -------------------------------- */

function Modern({ m }: { m: DocModel }) {
  return (
    <div className='sheet-body px-6 pt-9 pb-8 sm:px-[14mm] sm:pt-[14mm] sm:pb-[12mm]'>
      <div aria-hidden className='sheet-band absolute inset-x-0 top-0 h-1 bg-primary' />
      <header className='flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between'>
        <FromBlock m={m} />
        <div className='sm:text-right'>
          <p className='text-2xl font-semibold tracking-tight'>{m.cfg.label}</p>
          <p className='mt-0.5 font-medium text-paper-muted'>{m.number}</p>
        </div>
      </header>

      <section className='mt-10'>
        <p className='text-[28px] leading-none font-semibold tracking-tight tabular-nums'>{m.total}</p>
        <p className={cn('mt-2 text-sm font-medium', m.status.tone)}>{m.status.text}</p>
      </section>

      <section className='mt-8 grid gap-6 border-y border-paper-rule py-5 sm:grid-cols-3'>
        <dl className='space-y-2'>
          <div>
            <dt className='text-xs font-medium text-paper-muted'>{m.cfg.label} number</dt>
            <dd>{m.number}</dd>
          </div>
          {m.dates.map((d) => (
            <div key={d.label}>
              <dt className='text-xs font-medium text-paper-muted'>{d.label}</dt>
              <dd className='tabular-nums'>{d.value}</dd>
            </div>
          ))}
        </dl>
        <div className='sm:col-span-2'>
          <PartyBlock m={m} />
        </div>
      </section>

      <table className='mt-6 w-full border-collapse'>
        <thead>
          <tr className='border-b border-paper-rule text-left text-xs text-paper-muted'>
            <th scope='col' className='pr-4 pb-2 font-medium'>
              Description
            </th>
            <th scope='col' className='pr-4 pb-2 text-right font-medium'>
              Qty
            </th>
            <th scope='col' className='pr-4 pb-2 text-right font-medium'>
              Unit price
            </th>
            {m.anyTax ? (
              <th scope='col' className='hidden pr-4 pb-2 text-right font-medium sm:table-cell print:table-cell'>
                Tax
              </th>
            ) : null}
            <th scope='col' className='pb-2 text-right font-medium'>
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {m.lines.length === 0 ? (
            <tr>
              <td colSpan={5} className='py-6 text-center text-paper-muted'>
                No line items yet.
              </td>
            </tr>
          ) : (
            m.lines.map((l) => (
              <tr key={l.id} className='border-b border-paper-rule align-top'>
                <td className='py-3 pr-4 wrap-break-word whitespace-pre-line'>{l.description}</td>
                <td className='py-3 pr-4 text-right tabular-nums'>{l.qty}</td>
                <td className='py-3 pr-4 text-right tabular-nums'>{l.rate}</td>
                {m.anyTax ? (
                  <td className='hidden py-3 pr-4 text-right tabular-nums sm:table-cell print:table-cell'>{l.tax}</td>
                ) : null}
                <td className='py-3 text-right tabular-nums'>{l.amount}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className='mt-4 flex justify-end'>
        <TotalsList m={m} />
      </div>

      <p className='mt-6 rounded-md bg-[#f6f8fa] px-3 py-2'>
        <span className='text-paper-muted'>Amount in words: </span>
        {m.words}
      </p>

      <NotesAndSignature m={m} gridClass='sheet-footer pt-8' />
    </div>
  );
}

/* -------------------------------- Classic -------------------------------- */

const cell = 'border border-paper-foreground/70 px-2 py-1.5';

function Classic({ m }: { m: DocModel }) {
  return (
    <div className='sheet-body p-6 sm:p-[12mm]'>
      <div className='flex flex-1 flex-col border-2 border-paper-foreground/80'>
        <div className='grid border-b border-paper-foreground/70 sm:grid-cols-[minmax(0,1fr)_auto]'>
          <div className='p-3'>
            <FromBlock m={m} strongClass='text-lg font-bold' />
          </div>
          <div className='flex flex-col justify-center border-t border-paper-foreground/70 p-3 sm:border-t-0 sm:border-l sm:text-right'>
            <p className='text-xl font-bold tracking-wide'>{m.cfg.label}</p>
            <p className='font-medium'>{m.number}</p>
          </div>
        </div>

        <div className='grid border-b border-paper-foreground/70 sm:grid-cols-2'>
          <div className='p-3'>
            <PartyBlock m={m} />
          </div>
          <dl className='grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1 border-t border-paper-foreground/70 p-3 sm:border-t-0 sm:border-l'>
            <dt className='text-paper-muted'>Number</dt>
            <dd className='font-medium'>{m.number}</dd>
            {m.dates.map((d) => (
              <FragmentRow key={d.label} label={d.label} value={d.value} />
            ))}
            <dt className='text-paper-muted'>Status</dt>
            <dd className={cn('font-medium', m.status.tone)}>{m.status.text}</dd>
          </dl>
        </div>

        <table className='w-full border-collapse'>
          <thead>
            <tr className='bg-[#f1f3f7] text-left'>
              <th scope='col' className={cn(cell, 'w-10 border-l-0 text-center font-semibold')}>
                #
              </th>
              <th scope='col' className={cn(cell, 'font-semibold')}>
                Description
              </th>
              <th scope='col' className={cn(cell, 'text-right font-semibold')}>
                Qty
              </th>
              <th scope='col' className={cn(cell, 'text-right font-semibold')}>
                Rate
              </th>
              {m.anyTax ? (
                <th scope='col' className={cn(cell, 'text-right font-semibold')}>
                  Tax
                </th>
              ) : null}
              <th scope='col' className={cn(cell, 'border-r-0 text-right font-semibold')}>
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {(m.lines.length ? m.lines : [null]).map((l, i) =>
              l ? (
                <tr key={l.id} className='align-top'>
                  <td className={cn(cell, 'border-l-0 text-center tabular-nums')}>{l.n}</td>
                  <td className={cn(cell, 'wrap-break-word whitespace-pre-line')}>{l.description}</td>
                  <td className={cn(cell, 'text-right tabular-nums')}>{l.qty}</td>
                  <td className={cn(cell, 'text-right tabular-nums')}>{l.rate}</td>
                  {m.anyTax ? <td className={cn(cell, 'text-right tabular-nums')}>{l.tax}</td> : null}
                  <td className={cn(cell, 'border-r-0 text-right tabular-nums')}>{l.amount}</td>
                </tr>
              ) : (
                <tr key={i}>
                  <td colSpan={6} className={cn(cell, 'border-x-0 py-6 text-center text-paper-muted')}>
                    No line items yet.
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>

        <div className='flex justify-end border-t border-paper-foreground/70'>
          <dl className='w-full sm:w-80 sm:border-l sm:border-paper-foreground/70'>
            {m.totals.map((r) => (
              <div
                key={r.label}
                className={cn(
                  'flex justify-between gap-6 border-b border-paper-foreground/30 px-3 py-1.5 last:border-b-0',
                  r.strong && 'bg-[#f1f3f7] font-bold',
                )}
              >
                <dt>{r.label}</dt>
                <dd className='tabular-nums'>{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className='border-t border-paper-foreground/70 px-3 py-2'>
          <span className='font-semibold'>Amount in words: </span>
          {m.words}
        </p>

        <div className='sheet-footer border-t border-paper-foreground/70 p-3'>
          <NotesAndSignature m={m} />
        </div>
      </div>
    </div>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className='text-paper-muted'>{label}</dt>
      <dd className='tabular-nums'>{value}</dd>
    </>
  );
}

/* -------------------------------- Minimal -------------------------------- */

function Minimal({ m }: { m: DocModel }) {
  return (
    <div className='sheet-body px-6 py-10 sm:px-[18mm] sm:py-[18mm]'>
      <header className='flex flex-col gap-8 sm:flex-row sm:justify-between'>
        <div>
          <p className='text-sm text-paper-muted'>{m.cfg.label}</p>
          <p className='mt-1 text-lg font-medium'>{m.number}</p>
        </div>
        <div className='sm:text-right'>
          <FromBlock m={m} strongClass='text-sm font-medium' />
        </div>
      </header>

      <div className='mt-14 grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto]'>
        <PartyBlock m={m} />
        <dl className='space-y-1 sm:text-right'>
          {m.dates.map((d) => (
            <div key={d.label} className='flex gap-4 sm:justify-end'>
              <dt className='text-paper-muted'>{d.label}</dt>
              <dd className='tabular-nums'>{d.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <table className='mt-14 w-full border-collapse'>
        <thead>
          <tr className='text-left text-xs text-paper-muted'>
            <th scope='col' className='pr-4 pb-3 font-normal'>
              Item
            </th>
            <th scope='col' className='pr-4 pb-3 text-right font-normal'>
              Qty
            </th>
            <th scope='col' className='pr-4 pb-3 text-right font-normal'>
              Rate
            </th>
            {m.anyTax ? (
              <th scope='col' className='pr-4 pb-3 text-right font-normal'>
                Tax
              </th>
            ) : null}
            <th scope='col' className='pb-3 text-right font-normal'>
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {m.lines.length === 0 ? (
            <tr>
              <td colSpan={5} className='py-6 text-paper-muted'>
                No line items yet.
              </td>
            </tr>
          ) : (
            m.lines.map((l) => (
              <tr key={l.id} className='border-t border-paper-rule/70 align-top'>
                <td className='py-3.5 pr-4 wrap-break-word whitespace-pre-line'>{l.description}</td>
                <td className='py-3.5 pr-4 text-right tabular-nums'>{l.qty}</td>
                <td className='py-3.5 pr-4 text-right tabular-nums'>{l.rate}</td>
                {m.anyTax ? <td className='py-3.5 pr-4 text-right tabular-nums'>{l.tax}</td> : null}
                <td className='py-3.5 text-right tabular-nums'>{l.amount}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className='mt-6 flex justify-end border-t border-paper-foreground pt-4'>
        <TotalsList m={m} />
      </div>
      <div className='mt-2 text-right'>
        <p className={cn('text-sm', m.status.tone === 'text-paper-muted' ? 'text-paper-muted' : m.status.tone)}>
          {m.status.text}
        </p>
        <p className='mt-1 text-xs text-paper-muted'>{m.words}</p>
      </div>

      <NotesAndSignature m={m} gridClass='sheet-footer pt-16' />
    </div>
  );
}
