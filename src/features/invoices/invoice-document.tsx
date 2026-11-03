import Link from 'next/link';
import { formatDate, todayISO } from '@/lib/dates';
import type { BusinessProfile, Client, ClientSnapshot, DisplayStatus, Invoice } from '@/lib/db/types';
import { computeInvoiceTotals } from '@/lib/invoice-math';
import { amountInWords, formatAmount, formatMoney, formatPercent } from '@/lib/money';
import { cn } from '@/lib/utils';

/**
 * The invoice as a printable A4 sheet. Plain text everywhere — user content is never injected as HTML.
 */
export function InvoiceDocument({
  invoice,
  business,
  client,
  status,
}: {
  invoice: Invoice;
  business: BusinessProfile;
  client: Client | null;
  status: DisplayStatus;
}) {
  const billTo: ClientSnapshot | null = invoice.clientSnapshot ?? client;
  const t = computeInvoiceTotals(invoice);
  const lines = invoice.lineItems.filter((l) => l.description.trim() || l.unitPrice);
  const anyTax = lines.some((l) => l.taxRateBps > 0);
  const c = invoice.currency;
  const paidOn = invoice.paidAt ? formatDate(todayISO(new Date(invoice.paidAt))) : '';

  const subline =
    status === 'paid'
      ? { text: `Paid${paidOn ? ` on ${paidOn}` : ''}`, tone: 'text-ink-paid' }
      : status === 'void'
        ? { text: 'Void. Nothing is due.', tone: 'text-ink-void' }
        : status === 'overdue'
          ? { text: `Overdue. Was due ${formatDate(invoice.dueDate)}`, tone: 'text-ink-overdue' }
          : {
              text: `Due ${formatDate(invoice.dueDate)}${status === 'draft' ? ' · Draft' : ''}`,
              tone: 'text-paper-muted',
            };

  return (
    <article
      aria-label={`Invoice ${invoice.number}`}
      className='print-sheet relative mx-auto w-full max-w-[210mm] overflow-hidden rounded-lg bg-paper px-6 pt-9 pb-8 text-[13px] leading-relaxed text-paper-foreground shadow-sheet ring-1 ring-black/4 sm:px-[14mm] sm:pt-[14mm] sm:pb-[12mm]'
    >
      <div aria-hidden className='absolute inset-x-0 top-0 h-1 bg-primary' />

      {/* From + title */}
      <header className='flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between'>
        <div className='min-w-0 space-y-0.5'>
          {business.name ? (
            <p className='text-base font-semibold'>{business.name}</p>
          ) : (
            <p className='text-base font-semibold text-paper-muted'>
              Your business name{' '}
              <Link href='/settings' className='text-xs font-normal text-primary underline print:hidden'>
                Add in Settings
              </Link>
            </p>
          )}
          {business.address ? <p className='whitespace-pre-line text-paper-muted'>{business.address}</p> : null}
          {business.email ? <p className='text-paper-muted'>{business.email}</p> : null}
          {business.phone ? <p className='text-paper-muted'>{business.phone}</p> : null}
          {business.taxId ? <p className='text-paper-muted'>Tax ID {business.taxId}</p> : null}
        </div>
        <div className='sm:text-right'>
          <p className='text-2xl font-semibold tracking-tight'>Invoice</p>
          <p className='mt-0.5 font-medium tabular-nums text-paper-muted'>{invoice.number}</p>
        </div>
      </header>

      {/* Amount due */}
      <section className='mt-10'>
        <p className='text-[28px] leading-none font-semibold tracking-tight tabular-nums'>{formatMoney(t.total, c)}</p>
        <p className={cn('mt-2 text-sm font-medium', subline.tone)}>{subline.text}</p>
      </section>

      {/* Meta */}
      <section className='mt-8 grid gap-6 border-y border-paper-rule py-5 sm:grid-cols-3'>
        <dl className='space-y-2'>
          <Meta label='Invoice number' value={invoice.number} />
          <Meta label='Date of issue' value={formatDate(invoice.issueDate)} />
          <Meta label='Date due' value={formatDate(invoice.dueDate)} />
        </dl>
        <div className='sm:col-span-2'>
          <h2 className='text-xs font-medium text-paper-muted'>Bill to</h2>
          {billTo ? (
            <div className='mt-1 space-y-0.5'>
              <p className='font-semibold'>{billTo.name}</p>
              {billTo.address ? <p className='whitespace-pre-line'>{billTo.address}</p> : null}
              {billTo.email ? <p className='text-paper-muted'>{billTo.email}</p> : null}
              {billTo.taxId ? <p className='text-paper-muted'>Tax ID {billTo.taxId}</p> : null}
            </div>
          ) : (
            <p className='mt-1 text-paper-muted'>No client chosen yet.</p>
          )}
        </div>
      </section>

      {/* Items */}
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
            {anyTax ? (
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
          {lines.length === 0 ? (
            <tr>
              <td colSpan={5} className='py-6 text-center text-paper-muted'>
                No line items yet.
              </td>
            </tr>
          ) : (
            lines.map((l) => {
              const lt = t.lines[invoice.lineItems.indexOf(l)];
              return (
                <tr key={l.id} className='border-b border-paper-rule align-top'>
                  <td className='py-3 pr-4 wrap-break-word whitespace-pre-line'>{l.description || '—'}</td>
                  <td className='py-3 pr-4 text-right tabular-nums'>{l.quantity}</td>
                  <td className='py-3 pr-4 text-right tabular-nums'>{formatAmount(l.unitPrice, c)}</td>
                  {anyTax ? (
                    <td className='hidden py-3 pr-4 text-right tabular-nums sm:table-cell print:table-cell'>
                      {formatPercent(l.taxRateBps)}%
                    </td>
                  ) : null}
                  <td className='py-3 text-right tabular-nums'>{formatMoney(lt?.net ?? 0, c)}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Totals */}
      <div className='mt-4 flex justify-end'>
        <dl className='w-full max-w-72'>
          <TotalRow label='Subtotal' value={formatMoney(t.subtotal, c)} />
          {t.discount ? <TotalRow label='Discount' value={`−${formatMoney(t.discount, c)}`} /> : null}
          {t.taxes.map((tx) => (
            <TotalRow key={tx.rateBps} label={`Tax (${formatPercent(tx.rateBps)}%)`} value={formatMoney(tx.tax, c)} />
          ))}
          <TotalRow label='Total' value={formatMoney(t.total, c)} strong rule />
          {invoice.status === 'paid' ? (
            <>
              <TotalRow label='Amount paid' value={formatMoney(t.total, c)} />
              <TotalRow label='Amount due' value={formatMoney(0, c)} strong />
            </>
          ) : invoice.status === 'void' ? null : (
            <TotalRow label='Amount due' value={formatMoney(t.total, c)} strong />
          )}
        </dl>
      </div>

      <p className='mt-6 rounded-md bg-[#f6f8fa] px-3 py-2'>
        <span className='text-paper-muted'>Amount in words: </span>
        {amountInWords(t.total, c)}
      </p>

      {/* Notes, terms, signature */}
      <footer className='mt-8 grid gap-8 sm:grid-cols-[minmax(0,1fr)_13rem] print:grid-cols-[minmax(0,1fr)_13rem]'>
        <div className='space-y-4'>
          {invoice.notes ? (
            <div>
              <h2 className='text-xs font-medium text-paper-muted'>Notes</h2>
              <p className='mt-0.5 wrap-break-word whitespace-pre-line'>{invoice.notes}</p>
            </div>
          ) : null}
          {invoice.terms ? (
            <div>
              <h2 className='text-xs font-medium text-paper-muted'>Terms</h2>
              <p className='mt-0.5 wrap-break-word whitespace-pre-line'>{invoice.terms}</p>
            </div>
          ) : null}
        </div>
        <div className='self-end text-right'>
          <p className='text-paper-muted'>For {business.name || 'your business'}</p>
          <div className='mt-12 border-t border-paper-rule pt-1.5 text-xs text-paper-muted'>Authorised signatory</div>
        </div>
      </footer>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className='text-xs font-medium text-paper-muted'>{label}</dt>
      <dd className='tabular-nums'>{value}</dd>
    </div>
  );
}

function TotalRow({ label, value, strong, rule }: { label: string; value: string; strong?: boolean; rule?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-6 py-1.5',
        rule && 'mt-1 border-t border-paper-rule pt-2.5',
        strong && 'font-semibold',
      )}
    >
      <dt className={strong ? '' : 'text-paper-muted'}>{label}</dt>
      <dd className='tabular-nums'>{value}</dd>
    </div>
  );
}
