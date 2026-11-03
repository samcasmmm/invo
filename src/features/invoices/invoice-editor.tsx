'use client';

import { use, useCallback, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  EyeIcon,
  LoaderIcon,
  PlusIcon,
  SendIcon,
  XIcon,
} from 'lucide-react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { toast } from 'sonner';
import { NotFound } from '@/components/data-states';
import { PageBody } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { addDays, daysBetween, formatDate, isISODate } from '@/lib/core/dates';
import { useClients } from '@/lib/db/clients';
import { InvoiceError, markSent, newLineId, updateDraft, useInvoice } from '@/lib/db/invoices';
import { useActiveBusiness } from '@/lib/db/businesses';
import type { BusinessProfile, Client, Invoice } from '@/lib/db/types';
import { errorMessage } from '@/lib/core/errors';
import { computeInvoiceTotals } from '@/lib/billing/math';
import { docType, type DocTypeConfig } from '@/lib/billing/doc-types';
import { sendBlockers } from '@/lib/billing/status';
import { amountInWords, CURRENCIES, formatMoney, formatPercent } from '@/lib/core/money';
import { cn } from '@/lib/utils';
import { ClientPicker } from './client-picker';
import { TemplateCards } from './template-picker';
import { invoiceFormSchema, toFormValues, toMathInput, toPatch, type InvoiceFormValues } from './schema';
import { useAutosave, type SaveState } from './use-autosave';

type Register = UseFormRegister<InvoiceFormValues>;
type Errors = FieldErrors<InvoiceFormValues>;

export function InvoiceEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const invoice = useInvoice(id);
  const clients = useClients();
  const settings = useActiveBusiness();

  if (invoice === undefined || clients === undefined || settings === undefined) return <EditorSkeleton />;
  if (invoice === null)
    return (
      <PageBody>
        <NotFound what='invoice'>
          <Button asChild variant='outline'>
            <Link href='/billing'>Back to invoices</Link>
          </Button>
        </NotFound>
      </PageBody>
    );
  if (invoice.status !== 'draft')
    return (
      <PageBody>
        <NotFound what='draft'>
          <p className='text-sm text-muted-foreground'>
            {invoice.number} has been sent, so it&apos;s locked. Revert it to a draft to make changes.
          </p>
          <Button asChild>
            <Link href={`/billing/${invoice.id}`}>View {invoice.number}</Link>
          </Button>
        </NotFound>
      </PageBody>
    );

  // Mount once per invoice; later live-query updates (our own saves) must not reset the form.
  if (!settings) return <EditorSkeleton />;
  return <EditorForm key={invoice.id} invoice={invoice} clients={clients} settings={settings} />;
}

function EditorForm({
  invoice,
  clients,
  settings,
}: {
  invoice: Invoice;
  clients: Client[];
  settings: BusinessProfile;
}) {
  const router = useRouter();
  const cfg = docType(invoice.type);
  const defaultValues = useMemo(() => toFormValues(invoice), [invoice]);
  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues,
    mode: 'onTouched',
  });
  const { control, register, setError, getValues, subscribe, formState } = form;
  const { errors } = formState;

  const save = useCallback(
    async (values: unknown) => {
      const parsed = invoiceFormSchema.safeParse(values);
      if (!parsed.success) return false;
      try {
        await updateDraft(invoice.id, toPatch(parsed.data));
        return true;
      } catch (err) {
        if (err instanceof InvoiceError && err.field === 'number') {
          setError('number', { message: err.message });
          return false;
        }
        throw err;
      }
    },
    [invoice.id, setError],
  );
  const autosave = useAutosave(save);
  const { schedule } = autosave;

  useEffect(
    () => subscribe({ formState: { values: true }, callback: ({ values }) => schedule(values) }),
    [subscribe, schedule],
  );

  async function flushOrExplain() {
    // Save whatever is pending; if the last attempt failed, retry with the current values.
    let ok = await autosave.flush();
    if (!ok) ok = await save(getValues()).catch(() => false);
    if (!ok) {
      await form.trigger();
      toast.error('Fix the highlighted fields first');
    }
    return ok;
  }

  async function preview() {
    if (await flushOrExplain()) router.push(`/billing/${invoice.id}`);
  }

  async function send() {
    if (!(await flushOrExplain())) return;
    const values = getValues();
    const blockers = sendBlockers({
      type: invoice.type,
      clientId: values.clientId || null,
      lineItems: values.lineItems.map((l) => ({ ...l, quantity: 0, unitPrice: 0, taxRateBps: 0 })),
    });
    if (blockers.length) {
      toast.error('Not ready yet', { description: blockers.join(' ') });
      return;
    }
    try {
      await markSent(invoice.id);
      toast.success(`${values.number} ${cfg.sendVerb === 'Mark as sent' ? 'marked as sent' : 'issued'}`);
      router.push(`/billing/${invoice.id}`);
    } catch (err) {
      toast.error("That didn't work", { description: errorMessage(err) });
    }
  }

  const number = useWatch({ control, name: 'number' });

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate>
      {/* Action bar */}
      <div className='border-b bg-white'>
        <div className='mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-8'>
          <Link
            href={invoice.type === 'invoice' ? '/billing' : `/billing?type=${invoice.type}`}
            aria-label={`Back to ${cfg.plural.toLowerCase()}`}
            className='grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground'
          >
            <ArrowLeftIcon className='size-4' />
          </Link>
          <div className='min-w-0'>
            <h1 className='truncate text-base font-semibold'>{number || `Untitled ${cfg.slug}`}</h1>
            <SaveIndicator state={autosave.state} />
          </div>
          <div className='ml-auto flex items-center gap-2'>
            <Button type='button' variant='outline' onClick={preview}>
              <EyeIcon /> Preview
            </Button>
            <Button type='button' onClick={send}>
              <SendIcon /> {cfg.sendVerb}
            </Button>
          </div>
        </div>
      </div>

      <PageBody className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start'>
        <Sheet cfg={cfg} control={control} register={register} errors={errors} clients={clients} settings={settings} />
        <OptionsPanel cfg={cfg} control={control} register={register} errors={errors} />
      </PageBody>
    </form>
  );
}

/* ------------------------------ the sheet ------------------------------ */

function Sheet({
  cfg,
  control,
  register,
  errors,
  clients,
  settings,
}: {
  cfg: DocTypeConfig;
  control: Control<InvoiceFormValues>;
  register: Register;
  errors: Errors;
  clients: Client[];
  settings: BusinessProfile;
}) {
  const [issueDate, dueDate, currency] = useWatch({ control, name: ['issueDate', 'dueDate', 'currency'] });
  return (
    <div className='relative overflow-hidden rounded-lg bg-paper text-paper-foreground shadow-sheet ring-1 ring-black/4'>
      <div aria-hidden className='absolute inset-x-0 top-0 h-1 bg-primary' />
      <div className='space-y-8 px-5 py-8 sm:px-10 sm:py-10'>
        {/* From + title */}
        <div className='flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between'>
          <div className='min-w-0 text-[13px]'>
            <p className='text-base font-semibold'>{settings.name || 'Your business'}</p>
            <p className='whitespace-pre-line text-paper-muted'>
              {[settings.address, settings.email, settings.phone].filter(Boolean).join('\n') || 'Address, email, phone'}
            </p>
            <Link href='/settings' className='mt-1 inline-block text-xs font-medium text-primary hover:underline'>
              {settings.name ? 'Edit business details' : 'Add your business details'}
            </Link>
          </div>
          <div className='sm:text-right'>
            <p className='text-2xl font-semibold tracking-tight'>{cfg.label}</p>
            <p className='mt-0.5 text-[13px] text-paper-muted tabular-nums'>
              {isISODate(issueDate) ? `Issued ${formatDate(issueDate)}` : null}
              {cfg.date2 && isISODate(dueDate) ? ` · ${cfg.date2.docLabel} ${formatDate(dueDate)}` : null}
            </p>
          </div>
        </div>

        {/* Bill to */}
        <div className='max-w-sm'>
          <Controller
            control={control}
            name='clientId'
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor='invoice-client' className='text-xs font-medium text-paper-muted'>
                  {cfg.partyLabel}
                </FieldLabel>
                <ClientPicker id='invoice-client' clients={clients} value={field.value} onChange={field.onChange} />
                <BillTo client={clients.find((c) => c.id === field.value)} />
              </Field>
            )}
          />
        </div>

        <LineItems
          control={control}
          register={register}
          errors={errors}
          currency={currency}
          defaultTax={settings.defaultTaxRateBps}
        />

        <Totals control={control} label={cfg.amountLabel} />

        {/* Memo */}
        <div className='grid gap-4 sm:grid-cols-2'>
          <div className='space-y-1'>
            <label htmlFor='invoice-notes' className='text-xs font-medium text-paper-muted'>
              Notes
            </label>
            <Textarea
              id='invoice-notes'
              rows={3}
              placeholder='Thank you for your business. Bank / UPI details…'
              className='sheet-field resize-none px-2 text-[13px]'
              {...register('notes')}
            />
          </div>
          <div className='space-y-1'>
            <label htmlFor='invoice-terms' className='text-xs font-medium text-paper-muted'>
              Terms
            </label>
            <Textarea
              id='invoice-terms'
              rows={3}
              placeholder='Payment due within 14 days.'
              className='sheet-field resize-none px-2 text-[13px]'
              {...register('terms')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function BillTo({ client }: { client?: Client }) {
  if (!client)
    return <FieldDescription className='text-xs'>Pick who you&apos;re billing, or add someone new.</FieldDescription>;
  const lines = [client.address, client.email, client.taxId && `Tax ID ${client.taxId}`].filter(Boolean);
  return lines.length ? (
    <p className='px-0.5 text-[13px] whitespace-pre-line text-paper-muted'>{lines.join('\n')}</p>
  ) : (
    <FieldDescription className='text-xs'>
      No address on file.{' '}
      <Link href={`/contacts/${client.id}`} className='underline'>
        Add one
      </Link>{' '}
      so it prints on the invoice.
    </FieldDescription>
  );
}

const GRID = 'md:grid-cols-[minmax(0,1fr)_4.5rem_7.5rem_4.5rem_7rem_4.75rem]';

function LineItems({
  control,
  register,
  errors,
  currency,
  defaultTax,
}: {
  control: Control<InvoiceFormValues>;
  register: Register;
  errors: Errors;
  currency: string;
  defaultTax: number;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'lineItems', keyName: '_key' });
  const lineItems = useWatch({ control, name: 'lineItems' });
  const totals = computeInvoiceTotals(toMathInput({ lineItems, discountType: 'none', discountValue: '' }));

  return (
    <div>
      <div
        aria-hidden
        className={cn(
          'hidden gap-2 border-b border-paper-rule pb-2 text-xs font-medium text-paper-muted md:grid',
          GRID,
        )}
      >
        <span className='px-2'>Item</span>
        <span className='px-2 text-right'>Qty</span>
        <span className='px-2 text-right'>Rate</span>
        <span className='px-2 text-right'>Tax %</span>
        <span className='text-right'>Amount</span>
        <span />
      </div>
      <ol>
        {fields.map((field, i) => {
          const e = errors.lineItems?.[i];
          const message =
            e?.description?.message ?? e?.quantity?.message ?? e?.unitPrice?.message ?? e?.taxRate?.message;
          return (
            <li key={field._key} className='group border-b border-paper-rule py-2'>
              <div className={cn('grid grid-cols-3 items-center gap-2', GRID)}>
                <Input
                  aria-label={`Item ${i + 1} description`}
                  placeholder='Describe the work or product'
                  aria-invalid={!!e?.description}
                  className='sheet-field col-span-3 h-9 px-2 text-[13px] md:col-span-1'
                  {...register(`lineItems.${i}.description`)}
                />
                <LabeledCell label='Qty'>
                  <Input
                    aria-label={`Item ${i + 1} quantity`}
                    inputMode='decimal'
                    aria-invalid={!!e?.quantity}
                    className='sheet-field h-9 px-2 text-right text-[13px] tabular-nums'
                    {...register(`lineItems.${i}.quantity`)}
                  />
                </LabeledCell>
                <LabeledCell label='Rate'>
                  <Input
                    aria-label={`Item ${i + 1} rate`}
                    inputMode='decimal'
                    placeholder='0.00'
                    aria-invalid={!!e?.unitPrice}
                    className='sheet-field h-9 px-2 text-right text-[13px] tabular-nums'
                    {...register(`lineItems.${i}.unitPrice`)}
                  />
                </LabeledCell>
                <LabeledCell label='Tax %'>
                  <Input
                    aria-label={`Item ${i + 1} tax percent`}
                    inputMode='decimal'
                    placeholder='0'
                    aria-invalid={!!e?.taxRate}
                    className='sheet-field h-9 px-2 text-right text-[13px] tabular-nums'
                    {...register(`lineItems.${i}.taxRate`)}
                  />
                </LabeledCell>
                <p className='col-span-2 text-right text-[13px] font-medium tabular-nums md:col-span-1'>
                  {formatMoney(totals.lines[i]?.net ?? 0, currency)}
                </p>
                <div className='flex justify-end gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100'>
                  <IconAction label='Move up' disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUpIcon />
                  </IconAction>
                  <IconAction label='Move down' disabled={i === fields.length - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDownIcon />
                  </IconAction>
                  <IconAction label={`Remove item ${i + 1}`} disabled={fields.length === 1} onClick={() => remove(i)}>
                    <XIcon />
                  </IconAction>
                </div>
              </div>
              {message ? <p className='mt-1 px-2 text-xs text-destructive'>{message}</p> : null}
            </li>
          );
        })}
      </ol>
      <button
        type='button'
        onClick={() =>
          append({ id: newLineId(), description: '', quantity: '1', unitPrice: '', taxRate: formatPercent(defaultTax) })
        }
        className='mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-primary hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none'
      >
        <PlusIcon className='size-4' /> Add item
      </button>
    </div>
  );
}

function LabeledCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='space-y-0.5'>
      <span aria-hidden className='px-2 text-[11px] font-medium text-paper-muted md:hidden'>
        {label}
      </span>
      {children}
    </div>
  );
}

function IconAction({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type='button' variant='ghost' size='icon-xs' aria-label={label} className='text-paper-muted' {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function Totals({ control, label }: { control: Control<InvoiceFormValues>; label: string }) {
  const [lineItems, discountType, discountValue, currency] = useWatch({
    control,
    name: ['lineItems', 'discountType', 'discountValue', 'currency'],
  });
  const t = computeInvoiceTotals(toMathInput({ lineItems, discountType, discountValue }));
  return (
    <div className='flex flex-col items-end gap-3'>
      <dl className='w-full max-w-72 text-[13px]'>
        <Row label='Subtotal' value={formatMoney(t.subtotal, currency)} />
        {t.discount ? <Row label='Discount' value={`−${formatMoney(t.discount, currency)}`} /> : null}
        {t.taxes.map((tx) => (
          <Row key={tx.rateBps} label={`Tax (${formatPercent(tx.rateBps)}%)`} value={formatMoney(tx.tax, currency)} />
        ))}
        <div className='mt-1 border-t border-paper-rule pt-1'>
          <Row label={label} value={formatMoney(t.total, currency)} strong />
        </div>
      </dl>
      <p className='max-w-72 text-right text-xs text-paper-muted'>{amountInWords(t.total, currency)}</p>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-6 py-1.5', strong && 'text-[15px] font-semibold')}>
      <dt className={strong ? '' : 'text-paper-muted'}>{label}</dt>
      <dd className='tabular-nums'>{value}</dd>
    </div>
  );
}

/* ---------------------------- options panel ---------------------------- */

const PRESETS: Record<DocTypeConfig['id'], number[]> = {
  invoice: [0, 7, 14, 30],
  quotation: [7, 15, 30, 60],
  receipt: [],
  'purchase-order': [3, 7, 14, 30],
};

function presetLabel(type: DocTypeConfig['id'], d: number) {
  if (type === 'invoice') return d === 0 ? 'On receipt' : `Net ${d}`;
  return `${d} days`;
}

function OptionsPanel({
  cfg,
  control,
  register,
  errors,
}: {
  cfg: DocTypeConfig;
  control: Control<InvoiceFormValues>;
  register: Register;
  errors: Errors;
}) {
  const [issueDate, dueDate, discountType] = useWatch({ control, name: ['issueDate', 'dueDate', 'discountType'] });
  const terms =
    isISODate(issueDate) && isISODate(dueDate) && dueDate >= issueDate ? daysBetween(issueDate, dueDate) : null;
  return (
    <aside className='space-y-4 lg:sticky lg:top-20'>
      <div className='rounded-lg border bg-card p-4 shadow-card'>
        <h2 className='text-sm font-semibold'>{cfg.label} details</h2>
        <FieldGroup className='mt-4 gap-4'>
          <Field data-invalid={!!errors.number || undefined}>
            <FieldLabel htmlFor='invoice-number'>{cfg.label} number</FieldLabel>
            <Input
              id='invoice-number'
              autoComplete='off'
              aria-invalid={!!errors.number}
              className='tabular-nums'
              {...register('number')}
            />
            <FieldError errors={[errors.number]} />
          </Field>
          <Controller
            control={control}
            name='currency'
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor='invoice-currency'>Currency</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id='invoice-currency' className='w-full'>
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
          <Field data-invalid={!!errors.issueDate || undefined}>
            <FieldLabel htmlFor='invoice-issue'>{cfg.id === 'receipt' ? 'Date received' : 'Issue date'}</FieldLabel>
            <Input id='invoice-issue' type='date' aria-invalid={!!errors.issueDate} {...register('issueDate')} />
            <FieldError errors={[errors.issueDate]} />
          </Field>
          {cfg.date2 ? (
          <Controller
            control={control}
            name='dueDate'
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel htmlFor='invoice-due'>{cfg.date2?.label}</FieldLabel>
                <Input id='invoice-due' type='date' aria-invalid={fieldState.invalid} {...field} />
                <div className='flex flex-wrap gap-1'>
                  {PRESETS[cfg.id].map((d) => (
                    <button
                      key={d}
                      type='button'
                      onClick={() => isISODate(issueDate) && field.onChange(addDays(issueDate, d))}
                      className={cn(
                        'rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
                        terms === d
                          ? 'border-primary/40 bg-primary/8 text-primary'
                          : 'text-muted-foreground hover:border-input hover:text-foreground',
                      )}
                    >
                      {presetLabel(cfg.id, d)}
                    </button>
                  ))}
                </div>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          ) : null}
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

      <div className='rounded-lg border bg-card p-4 shadow-card'>
        <h2 className='text-sm font-semibold'>Discount</h2>
        <div className='mt-3 flex gap-2'>
          <Controller
            control={control}
            name='discountType'
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-label='Discount type' className='w-28 shrink-0'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='none'>None</SelectItem>
                  <SelectItem value='percent'>Percent</SelectItem>
                  <SelectItem value='fixed'>Amount</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {discountType !== 'none' ? (
            <Input
              aria-label={discountType === 'percent' ? 'Discount percent' : 'Discount amount'}
              inputMode='decimal'
              placeholder={discountType === 'percent' ? '10 %' : '0.00'}
              className='text-right tabular-nums'
              aria-invalid={!!errors.discountValue}
              {...register('discountValue')}
            />
          ) : null}
        </div>
        {errors.discountValue ? (
          <p className='mt-1.5 text-xs text-destructive'>{errors.discountValue.message}</p>
        ) : null}
        <p className='mt-2 text-xs text-muted-foreground'>Applied to the subtotal, before tax.</p>
      </div>
    </aside>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const content: Record<SaveState, React.ReactNode> = {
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
        <CircleAlertIcon className='size-3' /> Couldn&apos;t save. Keep this tab open and try again.
      </span>
    ),
  };
  return (
    <p className='text-xs' aria-live='polite'>
      {content[state]}
    </p>
  );
}

export function EditorSkeleton() {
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
        <Skeleton className='h-160 w-full rounded-lg' />
        <div className='space-y-4'>
          <Skeleton className='h-80 w-full rounded-lg' />
          <Skeleton className='h-28 w-full rounded-lg' />
        </div>
      </PageBody>
    </div>
  );
}
