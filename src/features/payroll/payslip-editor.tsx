'use client';

import { use, useCallback, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeftIcon, CheckCircle2Icon, CircleAlertIcon, EyeIcon, LoaderIcon, RefreshCwIcon, SendIcon } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { NotFound } from '@/components/data-states';
import { PageBody } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useActiveBusiness } from '@/lib/db/businesses';
import { issuePayslip, PayrollError, updatePayslipDraft, useEmployees, usePayslip } from '@/lib/db/payroll';
import type { Employee, Payslip } from '@/lib/db/payroll-types';
import { TEMPLATE_IDS } from '@/lib/billing/doc-types';
import { errorMessage } from '@/lib/core/errors';
import { amountInWords, CURRENCIES, CURRENCY_CODES, formatMoney } from '@/lib/core/money';
import { computePayslip, daysInMonth, formatPeriod } from '@/lib/payroll/math';
import { TemplateCards } from '@/features/invoices/template-picker';
import { useAutosave, type SaveState } from '@/features/invoices/use-autosave';
import { ComponentRows } from './component-rows';
import { componentSchema, fromComponentValues, looseComponents, toComponentValues } from './schema';

const days = (max = 31) =>
  z.string().refine((v) => /^\d{1,2}(\.\d)?$/.test(v.trim()) && Number(v) >= 0 && Number(v) <= max, 'Use 0 to 31.');

const schema = z
  .object({
    number: z.string().trim().min(1, 'Enter a number.').max(40),
    employeeId: z.string(),
    period: z.string().regex(/^\d{4}-\d{2}$/, 'Pick a month.'),
    totalDays: days(),
    paidDays: days(),
    currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
    earnings: z.array(componentSchema).max(50),
    deductions: z.array(componentSchema).max(50),
    notes: z.string().max(2000),
    template: z.enum(TEMPLATE_IDS),
  })
  .superRefine((v, ctx) => {
    if (Number(v.totalDays) < 1) ctx.addIssue({ code: 'custom', path: ['totalDays'], message: 'At least 1 day.' });
    if (Number(v.paidDays) > Number(v.totalDays))
      ctx.addIssue({ code: 'custom', path: ['paidDays'], message: "Can't exceed total days." });
  });

type Values = z.infer<typeof schema>;

const toValues = (p: Payslip): Values => ({
  number: p.number,
  employeeId: p.employeeId,
  period: p.period,
  totalDays: String(p.totalDays),
  paidDays: String(p.paidDays),
  currency: p.currency,
  earnings: toComponentValues(p.earnings),
  deductions: toComponentValues(p.deductions),
  notes: p.notes,
  template: p.template,
});

const toPatch = (v: Values) => ({
  number: v.number.trim(),
  employeeId: v.employeeId,
  period: v.period,
  totalDays: Number(v.totalDays),
  paidDays: Number(v.paidDays),
  currency: v.currency,
  earnings: fromComponentValues(v.earnings),
  deductions: fromComponentValues(v.deductions),
  notes: v.notes,
  template: v.template,
});

export function PayslipEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const payslip = usePayslip(id);
  const employees = useEmployees();
  const business = useActiveBusiness();

  if (payslip === undefined || employees === undefined || business === undefined) return <PayslipEditorSkeleton />;
  if (payslip === null || !business)
    return (
      <PageBody>
        <NotFound what='payslip'>
          <Button asChild variant='outline'>
            <Link href='/payroll'>Back to payroll</Link>
          </Button>
        </NotFound>
      </PageBody>
    );
  if (payslip.status !== 'draft')
    return (
      <PageBody>
        <NotFound what='draft'>
          <p className='text-sm text-muted-foreground'>{payslip.number} is issued, so it&apos;s locked. Revert it to a draft to edit.</p>
          <Button asChild>
            <Link href={`/payroll/payslips/${payslip.id}`}>View {payslip.number}</Link>
          </Button>
        </NotFound>
      </PageBody>
    );
  return <Form key={payslip.id} payslip={payslip} employees={employees} />;
}

function Form({ payslip, employees }: { payslip: Payslip; employees: Employee[] }) {
  const router = useRouter();
  const defaultValues = useMemo(() => toValues(payslip), [payslip]);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues, mode: 'onTouched' });
  const { control, register, setValue, getValues, setError, subscribe, formState } = form;
  const { errors } = formState;

  const save = useCallback(
    async (values: unknown) => {
      const parsed = schema.safeParse(values);
      if (!parsed.success) return false;
      try {
        await updatePayslipDraft(payslip.id, toPatch(parsed.data));
        return true;
      } catch (err) {
        if (err instanceof PayrollError && err.field === 'number') {
          setError('number', { message: err.message });
          return false;
        }
        throw err;
      }
    },
    [payslip.id, setError],
  );
  const autosave = useAutosave(save);
  const { schedule } = autosave;
  useEffect(() => subscribe({ formState: { values: true }, callback: ({ values }) => schedule(values) }), [subscribe, schedule]);

  async function flushOrExplain() {
    let ok = await autosave.flush();
    if (!ok) ok = await save(getValues()).catch(() => false);
    if (!ok) {
      await form.trigger();
      toast.error('Fix the highlighted fields first');
    }
    return ok;
  }

  const [number, employeeId, period, currency, earnings, deductions, totalDays, paidDays] = useWatch({
    control,
    name: ['number', 'employeeId', 'period', 'currency', 'earnings', 'deductions', 'totalDays', 'paidDays'],
  });
  const t = computePayslip({
    earnings: looseComponents(earnings),
    deductions: looseComponents(deductions),
    totalDays: Number(totalDays) || 1,
    paidDays: Number(paidDays) || 0,
  });
  const employee = employees.find((e) => e.id === employeeId);
  const active = employees.filter((e) => !e.archivedAt || e.id === employeeId);

  function loadStructure(e: Employee) {
    setValue('earnings', toComponentValues(e.earnings), { shouldDirty: true });
    setValue('deductions', toComponentValues(e.deductions), { shouldDirty: true });
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate>
      <div className='border-b bg-white'>
        <div className='mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-8'>
          <Link
            href='/payroll'
            aria-label='Back to payroll'
            className='grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground'
          >
            <ArrowLeftIcon className='size-4' />
          </Link>
          <div className='min-w-0'>
            <h1 className='truncate text-base font-semibold'>
              {number || 'Payslip'}
              {employee ? <span className='font-normal text-muted-foreground'> · {employee.name}</span> : null}
            </h1>
            <SaveIndicator state={autosave.state} />
          </div>
          <div className='ml-auto flex items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              onClick={async () => (await flushOrExplain()) && router.push(`/payroll/payslips/${payslip.id}`)}
            >
              <EyeIcon /> Preview
            </Button>
            <Button
              type='button'
              onClick={async () => {
                if (!(await flushOrExplain())) return;
                try {
                  await issuePayslip(payslip.id);
                  toast.success(`${getValues('number')} issued`);
                  router.push(`/payroll/payslips/${payslip.id}`);
                } catch (err) {
                  toast.error('Not ready yet', { description: errorMessage(err) });
                }
              }}
            >
              <SendIcon /> Issue payslip
            </Button>
          </div>
        </div>
      </div>

      <PageBody className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start'>
        <div className='space-y-6'>
          <section className='rounded-lg border bg-card p-5 shadow-card'>
            <FieldGroup className='grid gap-5 sm:grid-cols-2'>
              <Controller
                control={control}
                name='employeeId'
                render={({ field }) => (
                  <Field className='sm:col-span-2'>
                    <FieldLabel htmlFor='ps-employee'>Employee</FieldLabel>
                    <div className='flex gap-2'>
                      <Select
                        value={field.value || undefined}
                        onValueChange={(v) => {
                          field.onChange(v);
                          const e = employees.find((x) => x.id === v);
                          const empty = (getValues('earnings') ?? []).every((x) => !x.amount);
                          if (e && empty) loadStructure(e);
                        }}
                      >
                        <SelectTrigger id='ps-employee' className='w-full'>
                          <SelectValue placeholder='Choose an employee' />
                        </SelectTrigger>
                        <SelectContent>
                          {active.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.name}
                              {e.designation ? <span className='text-muted-foreground'> · {e.designation}</span> : null}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {employee ? (
                        <Button type='button' variant='outline' onClick={() => loadStructure(employee)} title="Replace lines with this employee's salary structure">
                          <RefreshCwIcon /> Use their structure
                        </Button>
                      ) : null}
                    </div>
                    {active.length === 0 ? (
                      <FieldDescription>
                        <Link href='/payroll?tab=employees' className='underline'>
                          Add an employee
                        </Link>{' '}
                        first.
                      </FieldDescription>
                    ) : null}
                  </Field>
                )}
              />
              <Field data-invalid={!!errors.period || undefined}>
                <FieldLabel htmlFor='ps-period'>Pay month</FieldLabel>
                <Input
                  id='ps-period'
                  type='month'
                  aria-invalid={!!errors.period}
                  {...register('period', {
                    onChange: (e) => {
                      const v = e.target.value as string;
                      if (/^\d{4}-\d{2}$/.test(v)) {
                        const d = String(daysInMonth(v));
                        setValue('totalDays', d, { shouldDirty: true });
                        setValue('paidDays', d, { shouldDirty: true });
                      }
                    },
                  })}
                />
                <FieldDescription>{period ? formatPeriod(period) : null}</FieldDescription>
              </Field>
              <div className='grid grid-cols-2 gap-3'>
                <Field data-invalid={!!errors.totalDays || undefined}>
                  <FieldLabel htmlFor='ps-total'>Total days</FieldLabel>
                  <Input id='ps-total' inputMode='numeric' className='tabular-nums' aria-invalid={!!errors.totalDays} {...register('totalDays')} />
                  <FieldError errors={[errors.totalDays]} />
                </Field>
                <Field data-invalid={!!errors.paidDays || undefined}>
                  <FieldLabel htmlFor='ps-paid'>Paid days</FieldLabel>
                  <Input id='ps-paid' inputMode='decimal' className='tabular-nums' aria-invalid={!!errors.paidDays} {...register('paidDays')} />
                  <FieldError errors={[errors.paidDays]} />
                </Field>
              </div>
            </FieldGroup>
          </section>

          <section className='grid gap-6 rounded-lg border bg-card p-5 shadow-card md:grid-cols-2'>
            <ComponentRows
              control={control}
              register={register}
              name='earnings'
              title='Earnings'
              currency={currency}
              errors={errors.earnings as never}
              suggestions={['Basic', 'House Rent Allowance', 'Dearness Allowance', 'Conveyance', 'Special Allowance', 'Bonus', 'Overtime']}
            />
            <ComponentRows
              control={control}
              register={register}
              name='deductions'
              title='Deductions'
              currency={currency}
              errors={errors.deductions as never}
              suggestions={['Provident Fund', 'Professional Tax', 'TDS', 'ESI', 'Loan recovery']}
            />
            {t.prorated ? (
              <p className='text-xs text-muted-foreground md:col-span-2'>
                Earnings are monthly amounts, prorated for {paidDays} of {totalDays} days. Deductions are applied as entered.
              </p>
            ) : null}
          </section>

          <section className='rounded-lg border bg-card p-5 shadow-card'>
            <Field>
              <FieldLabel htmlFor='ps-notes'>Notes</FieldLabel>
              <Textarea id='ps-notes' rows={2} placeholder='Printed at the bottom of the payslip.' {...register('notes')} />
            </Field>
          </section>
        </div>

        <aside className='space-y-4 lg:sticky lg:top-20'>
          <div className='rounded-lg border bg-card p-4 shadow-card'>
            <h2 className='text-sm font-semibold'>Summary</h2>
            <dl className='mt-3 space-y-1.5 text-sm'>
              <Row label='Gross earnings' value={formatMoney(t.grossEarned, currency)} />
              <Row label='Deductions' value={`−${formatMoney(t.totalDeductions, currency)}`} />
              <div className='border-t pt-2'>
                <Row label='Net pay' value={formatMoney(t.netPay, currency)} strong />
              </div>
            </dl>
            <p className='mt-2 text-xs text-muted-foreground'>{amountInWords(t.netPay, currency)}</p>
          </div>
          <div className='rounded-lg border bg-card p-4 shadow-card'>
            <h2 className='text-sm font-semibold'>Payslip details</h2>
            <FieldGroup className='mt-3 gap-4'>
              <Field data-invalid={!!errors.number || undefined}>
                <FieldLabel htmlFor='ps-number'>Reference number</FieldLabel>
                <Input id='ps-number' autoComplete='off' aria-invalid={!!errors.number} {...register('number')} />
                <FieldError errors={[errors.number]} />
              </Field>
              <Controller
                control={control}
                name='currency'
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor='ps-currency'>Currency</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id='ps-currency' className='w-full'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            {c.code} — {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </FieldGroup>
          </div>
          <div className='rounded-lg border bg-card p-4 shadow-card'>
            <h2 className='text-sm font-semibold'>Template</h2>
            <div className='mt-3'>
              <Controller
                control={control}
                name='template'
                render={({ field }) => <TemplateCards value={field.value} onChange={field.onChange} />}
              />
            </div>
          </div>
        </aside>
      </PageBody>
    </form>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between font-semibold' : 'flex justify-between'}>
      <dt className={strong ? '' : 'text-muted-foreground'}>{label}</dt>
      <dd className='tabular-nums'>{value}</dd>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, React.ReactNode> = {
    idle: <span className='text-muted-foreground'>Draft · saves automatically</span>,
    pending: <span className='text-muted-foreground'>Unsaved changes</span>,
    saving: (
      <span className='inline-flex items-center gap-1 text-muted-foreground'>
        <LoaderIcon className='size-3 animate-spin' /> Saving
      </span>
    ),
    saved: (
      <span className='inline-flex items-center gap-1 text-muted-foreground'>
        <CheckCircle2Icon className='size-3 text-ink-paid' /> Saved
      </span>
    ),
    invalid: (
      <span className='inline-flex items-center gap-1 text-destructive'>
        <CircleAlertIcon className='size-3' /> Fix the highlighted fields to save
      </span>
    ),
    error: (
      <span className='inline-flex items-center gap-1 text-destructive'>
        <CircleAlertIcon className='size-3' /> Couldn&apos;t save. Try again.
      </span>
    ),
  };
  return (
    <p className='text-xs' aria-live='polite'>
      {map[state]}
    </p>
  );
}

export function PayslipEditorSkeleton() {
  return (
    <div aria-busy='true'>
      <div className='border-b bg-white'>
        <div className='mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8'>
          <Skeleton className='size-8' />
          <Skeleton className='h-9 w-40' />
          <Skeleton className='ml-auto h-8 w-52' />
        </div>
      </div>
      <PageBody className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]'>
        <Skeleton className='h-[520px] w-full rounded-lg' />
        <Skeleton className='h-72 w-full rounded-lg' />
      </PageBody>
    </div>
  );
}
