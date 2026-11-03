import Link from 'next/link';
import { formatDate } from '@/lib/core/dates';
import type { Employee, EmployeeSnapshot, Payslip } from '@/lib/db/payroll-types';
import type { Business, BusinessSnapshot } from '@/lib/db/types';
import { amountInWords, formatAmount, formatMoney } from '@/lib/core/money';
import { computePayslip, formatPeriod } from '@/lib/payroll/math';
import { cn } from '@/lib/utils';

/** A payslip as a printable A4 sheet in one of three templates. Plain text only. */

interface Model {
  from: BusinessSnapshot;
  number: string;
  period: string;
  emp: EmployeeSnapshot | null;
  details: { label: string; value: string }[];
  days: { total: number; paid: number };
  earnings: { label: string; amount: string }[];
  deductions: { label: string; amount: string }[];
  gross: string;
  totalDeductions: string;
  net: string;
  netPlain: string;
  words: string;
  notes: string;
  draft: boolean;
}

function build(p: Payslip, business: Business, employee: Employee | null): Model {
  const t = computePayslip(p);
  const c = p.currency;
  const emp = p.employeeSnapshot ?? employee;
  const details = emp
    ? [
        { label: 'Employee name', value: emp.name },
        { label: 'Employee ID', value: emp.code },
        { label: 'Designation', value: emp.designation },
        { label: 'Department', value: emp.department },
        { label: 'Date of joining', value: emp.dateOfJoining ? formatDate(emp.dateOfJoining) : '' },
        { label: 'Location', value: emp.location },
        { label: 'PAN', value: emp.pan },
        { label: 'UAN', value: emp.uan },
        { label: 'Bank', value: emp.bankName },
        { label: 'Account no.', value: emp.accountNumber },
      ].filter((d) => d.value)
    : [];
  return {
    from: p.businessSnapshot ?? business,
    number: p.number,
    period: formatPeriod(p.period),
    emp,
    details,
    days: { total: p.totalDays, paid: p.paidDays },
    earnings: t.earnings.map((e) => ({ label: e.label || '—', amount: formatAmount(e.earned, c) })),
    deductions: t.deductions.map((d) => ({ label: d.label || '—', amount: formatAmount(d.amount, c) })),
    gross: formatAmount(t.grossEarned, c),
    totalDeductions: formatAmount(t.totalDeductions, c),
    net: formatMoney(t.netPay, c),
    netPlain: formatAmount(t.netPay, c),
    words: amountInWords(t.netPay, c),
    notes: p.notes,
    draft: p.status === 'draft',
  };
}

export function PayslipDocument({
  payslip,
  business,
  employee,
}: {
  payslip: Payslip;
  business: Business;
  employee: Employee | null;
}) {
  const m = build(payslip, business, employee);
  const Layout = payslip.template === 'classic' ? Classic : payslip.template === 'minimal' ? Minimal : Modern;
  return (
    <article
      aria-label={`Payslip ${m.number}`}
      className='print-sheet relative mx-auto w-full max-w-[210mm] overflow-hidden rounded-lg bg-paper text-[13px] leading-relaxed text-paper-foreground shadow-sheet ring-1 ring-black/[0.04]'
    >
      <Layout m={m} />
    </article>
  );
}

function BusinessName({ m, className }: { m: Model; className?: string }) {
  return m.from.name ? (
    <p className={className}>{m.from.name}</p>
  ) : (
    <p className={cn(className, 'text-paper-muted')}>
      Your business name{' '}
      <Link href='/settings' className='text-xs font-normal text-primary underline print:hidden'>
        Add in Settings
      </Link>
    </p>
  );
}

function Signature({ m }: { m: Model }) {
  return (
    <div className='text-right'>
      <p className='text-paper-muted'>For {m.from.name || 'your business'}</p>
      <div className='mt-12 ml-auto w-52 border-t border-paper-rule pt-1.5 text-xs text-paper-muted'>Authorised signatory</div>
    </div>
  );
}

/* -------------------------------- Classic -------------------------------- */

const b = 'border-paper-foreground/70';

function Classic({ m }: { m: Model }) {
  const rows = Math.max(m.earnings.length, m.deductions.length, 1);
  return (
    <div className='sheet-body p-6 sm:p-[12mm]'>
      <div className={cn('flex flex-1 flex-col border-2', b)}>
        <div className={cn('border-b px-3 py-2.5 text-center', b)}>
          <BusinessName m={m} className='text-lg font-bold' />
          {m.from.address ? <p className='whitespace-pre-line text-paper-muted'>{m.from.address.replace(/\n/g, ', ')}</p> : null}
        </div>
        <p className={cn('border-b px-3 py-1.5 text-center font-semibold', b)}>
          Pay slip for the month of {m.period}
          {m.draft ? <span className='font-normal text-paper-muted'> (draft)</span> : null}
        </p>
        <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-1 border-b px-3 py-2.5 sm:grid-cols-2', b)}>
          <Pair label='Ref no.' value={m.number} />
          {m.details.map((d) => (
            <Pair key={d.label} label={d.label} value={d.value} />
          ))}
          {m.emp ? null : <p className='text-paper-muted'>No employee chosen yet.</p>}
        </dl>
        <div className={cn('grid grid-cols-2 border-b px-3 py-1.5', b)}>
          <Pair label='Total days' value={String(m.days.total)} />
          <Pair label='Paid days' value={String(m.days.paid)} />
        </div>
        <table className='w-full border-collapse'>
          <thead>
            <tr className='bg-[#f1f3f7]'>
              {['Earnings', 'Amount', 'Deductions', 'Amount'].map((h, i) => (
                <th
                  key={i}
                  scope='col'
                  className={cn('border-b px-3 py-1.5 font-semibold', b, i % 2 ? 'text-right' : 'text-left', i > 0 && 'border-l')}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, i) => (
              <tr key={i}>
                <td className='px-3 py-1'>{m.earnings[i]?.label ?? ''}</td>
                <td className={cn('border-l px-3 py-1 text-right tabular-nums', b)}>{m.earnings[i]?.amount ?? ''}</td>
                <td className={cn('border-l px-3 py-1', b)}>{m.deductions[i]?.label ?? ''}</td>
                <td className={cn('border-l px-3 py-1 text-right tabular-nums', b)}>{m.deductions[i]?.amount ?? ''}</td>
              </tr>
            ))}
            <tr className='font-semibold'>
              <td className={cn('border-t px-3 py-1.5', b)}>Total</td>
              <td className={cn('border-t border-l px-3 py-1.5 text-right tabular-nums', b)}>{m.gross}</td>
              <td className={cn('border-t border-l px-3 py-1.5', b)}>Total</td>
              <td className={cn('border-t border-l px-3 py-1.5 text-right tabular-nums', b)}>{m.totalDeductions}</td>
            </tr>
          </tbody>
        </table>
        {/* Net pay sits right under the totals; only the signature is pushed to the bottom of the page. */}
        <div className={cn('space-y-1 border-t px-3 py-3', b)}>
          <p>
            <span className='font-semibold'>Net pay </span>
            <span className='font-semibold tabular-nums'>{m.netPlain}</span>
          </p>
          <p>
            <span className='text-paper-muted'>In words: </span>
            {m.words}
          </p>
          {m.notes ? <p className='pt-2 whitespace-pre-line text-paper-muted'>{m.notes}</p> : null}
        </div>
        <div className={cn('sheet-footer border-t px-3 py-3', b)}>
          <Signature m={m} />
        </div>
      </div>
    </div>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <div className='grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2'>
      <dt className='text-paper-muted'>{label}</dt>
      <dd className='break-words'>{value}</dd>
    </div>
  );
}

/* -------------------------------- Modern -------------------------------- */

function Modern({ m }: { m: Model }) {
  return (
    <div className='sheet-body px-6 pt-9 pb-8 sm:px-[14mm] sm:pt-[14mm] sm:pb-[12mm]'>
      <div aria-hidden className='sheet-band absolute inset-x-0 top-0 h-1 bg-primary' />
      <header className='flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between'>
        <div className='space-y-0.5'>
          <BusinessName m={m} className='text-base font-semibold' />
          {m.from.address ? <p className='whitespace-pre-line text-paper-muted'>{m.from.address}</p> : null}
        </div>
        <div className='sm:text-right'>
          <p className='text-2xl font-semibold tracking-tight'>Payslip</p>
          <p className='mt-0.5 font-medium text-paper-muted'>
            {m.period} · {m.number}
          </p>
        </div>
      </header>

      <section className='mt-10'>
        <p className='text-xs font-medium text-paper-muted'>Net pay</p>
        <p className='mt-1 text-[28px] leading-none font-semibold tracking-tight tabular-nums'>{m.net}</p>
        <p className='mt-2 text-sm text-paper-muted'>
          {m.days.paid} of {m.days.total} days paid{m.draft ? ' · Draft' : ''}
        </p>
      </section>

      <section className='mt-8 border-y border-paper-rule py-5'>
        {m.emp ? (
          <dl className='grid gap-x-8 gap-y-3 sm:grid-cols-3'>
            {m.details.map((d) => (
              <div key={d.label}>
                <dt className='text-xs font-medium text-paper-muted'>{d.label}</dt>
                <dd className='break-words'>{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className='text-paper-muted'>No employee chosen yet.</p>
        )}
      </section>

      <div className='mt-6 grid gap-8 sm:grid-cols-2 print:grid-cols-2'>
        <Column title='Earnings' rows={m.earnings} total={m.gross} totalLabel='Gross earnings' />
        <Column title='Deductions' rows={m.deductions} total={m.totalDeductions} totalLabel='Total deductions' />
      </div>

      <p className='mt-8 rounded-md bg-[#f6f8fa] px-3 py-2'>
        <span className='text-paper-muted'>Net pay in words: </span>
        {m.words}
      </p>

      <div className='sheet-footer grid gap-8 pt-8 sm:grid-cols-[minmax(0,1fr)_14rem]'>
        <p className='whitespace-pre-line text-paper-muted'>{m.notes}</p>
        <Signature m={m} />
      </div>
    </div>
  );
}

function Column({
  title,
  rows,
  total,
  totalLabel,
}: {
  title: string;
  rows: { label: string; amount: string }[];
  total: string;
  totalLabel: string;
}) {
  return (
    <div>
      <h2 className='border-b border-paper-rule pb-2 text-xs font-medium text-paper-muted'>{title}</h2>
      <dl>
        {rows.length === 0 ? <p className='py-2 text-paper-muted'>None</p> : null}
        {rows.map((r, i) => (
          <div key={i} className='flex justify-between gap-4 border-b border-paper-rule/70 py-2'>
            <dt>{r.label}</dt>
            <dd className='tabular-nums'>{r.amount}</dd>
          </div>
        ))}
        <div className='flex justify-between gap-4 py-2 font-semibold'>
          <dt>{totalLabel}</dt>
          <dd className='tabular-nums'>{total}</dd>
        </div>
      </dl>
    </div>
  );
}

/* -------------------------------- Minimal -------------------------------- */

function Minimal({ m }: { m: Model }) {
  return (
    <div className='sheet-body px-6 py-10 sm:px-[18mm] sm:py-[18mm]'>
      <header className='flex flex-col gap-6 sm:flex-row sm:justify-between'>
        <div>
          <p className='text-sm text-paper-muted'>Payslip · {m.period}</p>
          <p className='mt-1 text-lg font-medium'>{m.emp?.name ?? 'No employee'}</p>
          {m.emp?.designation ? <p className='text-paper-muted'>{m.emp.designation}</p> : null}
        </div>
        <div className='sm:text-right'>
          <BusinessName m={m} className='text-sm font-medium' />
          <p className='text-paper-muted'>{m.number}</p>
        </div>
      </header>
      <div className='mt-14 grid gap-10 sm:grid-cols-2 print:grid-cols-2'>
        <Column title='Earnings' rows={m.earnings} total={m.gross} totalLabel='Gross' />
        <Column title='Deductions' rows={m.deductions} total={m.totalDeductions} totalLabel='Deductions' />
      </div>
      <div className='mt-10 flex items-baseline justify-between border-t border-paper-foreground pt-4'>
        <p>Net pay</p>
        <p className='text-xl font-semibold tabular-nums'>{m.net}</p>
      </div>
      <p className='mt-1 text-right text-xs text-paper-muted'>{m.words}</p>
      <p className='mt-1 text-right text-xs text-paper-muted'>
        {m.days.paid} of {m.days.total} days paid{m.draft ? ' · Draft' : ''}
      </p>
      <div className='sheet-footer pt-16'>
        <Signature m={m} />
      </div>
    </div>
  );
}
