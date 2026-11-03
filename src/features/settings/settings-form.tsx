'use client';

import { useMemo } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatDocNumber, updateBusiness, useActiveBusiness } from '@/lib/db/businesses';
import type { Business } from '@/lib/db/types';
import { KIND_LABEL, NUMBERED_KINDS, TEMPLATE_IDS, TEMPLATES, type NumberedKind } from '@/lib/billing/doc-types';
import { errorMessage } from '@/lib/core/errors';
import { CURRENCIES, CURRENCY_CODES, formatPercent, parsePercent } from '@/lib/core/money';

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email address, or leave it blank.');

const numberingRow = z.object({
  prefix: z.string().max(20, 'Keep the prefix under 20 characters.'),
  next: z.string().refine((v) => /^\d{1,9}$/.test(v.trim()) && Number(v) >= 1, 'Use a whole number, 1 or more.'),
  template: z.enum(TEMPLATE_IDS),
});

const schema = z.object({
  name: z.string().trim().min(1, 'Enter the business name.').max(200),
  email: optionalEmail,
  phone: z.string().trim().max(50),
  address: z.string().trim().max(1000),
  taxId: z.string().trim().max(50),
  defaultCurrency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  defaultPaymentTermsDays: z
    .string()
    .refine((v) => /^\d{1,3}$/.test(v.trim()) && Number(v) <= 365, 'Use a number of days from 0 to 365.'),
  defaultTaxRate: z.string().refine((v) => parsePercent(v) !== null, 'Use a % between 0 and 100.'),
  defaultNotes: z.string().max(5000),
  defaultTerms: z.string().max(5000),
  docs: z.object(
    Object.fromEntries(NUMBERED_KINDS.map((t) => [t, numberingRow])) as Record<NumberedKind, typeof numberingRow>,
  ),
});

type Values = z.infer<typeof schema>;

function toValues(b: Business): Values {
  return {
    name: b.name,
    email: b.email,
    phone: b.phone,
    address: b.address,
    taxId: b.taxId,
    defaultCurrency: b.defaultCurrency,
    defaultPaymentTermsDays: String(b.defaultPaymentTermsDays),
    defaultTaxRate: formatPercent(b.defaultTaxRateBps),
    defaultNotes: b.defaultNotes,
    defaultTerms: b.defaultTerms,
    docs: Object.fromEntries(
      NUMBERED_KINDS.map((t) => [
        t,
        { prefix: b.numbering[t].prefix, next: String(b.numbering[t].next), template: b.templates[t] },
      ]),
    ) as Values['docs'],
  };
}

export function SettingsForm() {
  const business = useActiveBusiness();
  if (!business) return <SettingsSkeleton />;
  // Remount when switching business or after a save elsewhere.
  return <Form key={`${business.id}:${business.updatedAt}`} business={business} />;
}

function Form({ business }: { business: Business }) {
  const defaultValues = useMemo(() => toValues(business), [business]);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues, mode: 'onTouched' });
  const docs = useWatch({ control, name: 'docs' });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await updateBusiness(business.id, {
        name: v.name,
        email: v.email,
        phone: v.phone,
        address: v.address,
        taxId: v.taxId,
        defaultCurrency: v.defaultCurrency,
        defaultPaymentTermsDays: Number(v.defaultPaymentTermsDays),
        defaultTaxRateBps: parsePercent(v.defaultTaxRate)!,
        defaultNotes: v.defaultNotes,
        defaultTerms: v.defaultTerms,
        numbering: Object.fromEntries(
          NUMBERED_KINDS.map((t) => [t, { prefix: v.docs[t].prefix, next: Number(v.docs[t].next) }]),
        ) as Business['numbering'],
        templates: Object.fromEntries(NUMBERED_KINDS.map((t) => [t, v.docs[t].template])) as Business['templates'],
      });
      toast.success('Business saved');
    } catch (err) {
      toast.error("Couldn't save", { description: errorMessage(err) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className='space-y-6'>
      <Card title='Business details' description='Printed at the top of every document from this business.'>
        <FieldGroup className='grid gap-5 sm:grid-cols-2'>
          <Field className='sm:col-span-2' data-invalid={!!errors.name || undefined}>
            <FieldLabel htmlFor='s-name'>Business or trading name</FieldLabel>
            <Input id='s-name' autoComplete='organization' aria-invalid={!!errors.name} {...register('name')} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Field data-invalid={!!errors.email || undefined}>
            <FieldLabel htmlFor='s-email'>Email</FieldLabel>
            <Input
              id='s-email'
              type='email'
              autoComplete='email'
              aria-invalid={!!errors.email}
              {...register('email')}
            />
            <FieldError errors={[errors.email]} />
          </Field>
          <Field>
            <FieldLabel htmlFor='s-phone'>Phone</FieldLabel>
            <Input id='s-phone' type='tel' autoComplete='tel' {...register('phone')} />
          </Field>
          <Field className='sm:col-span-2'>
            <FieldLabel htmlFor='s-address'>Address</FieldLabel>
            <Textarea id='s-address' rows={3} autoComplete='street-address' {...register('address')} />
          </Field>
          <Field>
            <FieldLabel htmlFor='s-tax'>Tax ID</FieldLabel>
            <Input id='s-tax' autoComplete='off' {...register('taxId')} />
            <FieldDescription>GSTIN, PAN, VAT, or EIN.</FieldDescription>
          </Field>
        </FieldGroup>
      </Card>

      <Card title='Defaults' description='Used when you create a new document. You can change them on each one.'>
        <FieldGroup className='grid gap-5 sm:grid-cols-2'>
          <Controller
            control={control}
            name='defaultCurrency'
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor='s-currency'>Currency</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id='s-currency' className='w-full'>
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
          <Field data-invalid={!!errors.defaultTaxRate || undefined}>
            <FieldLabel htmlFor='s-taxrate'>Tax rate</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id='s-taxrate'
                inputMode='decimal'
                aria-invalid={!!errors.defaultTaxRate}
                {...register('defaultTaxRate')}
              />
              <InputGroupAddon align='inline-end'>
                <InputGroupText>%</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors.defaultTaxRate]} />
          </Field>
          <Field data-invalid={!!errors.defaultPaymentTermsDays || undefined}>
            <FieldLabel htmlFor='s-terms-days'>Invoice payment due after</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id='s-terms-days'
                inputMode='numeric'
                aria-invalid={!!errors.defaultPaymentTermsDays}
                {...register('defaultPaymentTermsDays')}
              />
              <InputGroupAddon align='inline-end'>
                <InputGroupText>days</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors.defaultPaymentTermsDays]} />
          </Field>
          <div />
          <Field className='sm:col-span-2'>
            <FieldLabel htmlFor='s-notes'>Default notes</FieldLabel>
            <Textarea id='s-notes' rows={3} placeholder='Bank: … · IFSC: … · UPI: …' {...register('defaultNotes')} />
            <FieldDescription>Payment details you put on every document.</FieldDescription>
          </Field>
          <Field className='sm:col-span-2'>
            <FieldLabel htmlFor='s-dterms'>Default terms</FieldLabel>
            <Textarea id='s-dterms' rows={2} {...register('defaultTerms')} />
          </Field>
        </FieldGroup>
      </Card>

      <Card
        title='Numbering and templates'
        description='Each document type has its own number series and default look.'
      >
        <div className='overflow-x-auto'>
          <table className='w-full min-w-136 text-sm'>
            <thead>
              <tr className='text-left text-xs text-muted-foreground'>
                <th scope='col' className='pb-2 font-medium'>
                  Document
                </th>
                <th scope='col' className='pb-2 font-medium'>
                  Prefix
                </th>
                <th scope='col' className='pb-2 font-medium'>
                  Next number
                </th>
                <th scope='col' className='pb-2 font-medium'>
                  Template
                </th>
                <th scope='col' className='pb-2 text-right font-medium'>
                  Next
                </th>
              </tr>
            </thead>
            <tbody>
              {NUMBERED_KINDS.map((t) => {
                const e = errors.docs?.[t];
                return (
                  <tr key={t} className='border-t align-top'>
                    <th scope='row' className='py-2.5 pr-3 font-medium'>
                      {KIND_LABEL[t]}
                    </th>
                    <td className='py-2 pr-3'>
                      <Input
                        aria-label={`${KIND_LABEL[t]} prefix`}
                        className='w-24'
                        aria-invalid={!!e?.prefix}
                        {...register(`docs.${t}.prefix`)}
                      />
                    </td>
                    <td className='py-2 pr-3'>
                      <Input
                        aria-label={`${KIND_LABEL[t]} next number`}
                        inputMode='numeric'
                        className='w-24 tabular-nums'
                        aria-invalid={!!e?.next}
                        {...register(`docs.${t}.next`)}
                      />
                      {e?.next ? <p className='mt-1 text-xs text-destructive'>{e.next.message}</p> : null}
                    </td>
                    <td className='py-2 pr-3'>
                      <Controller
                        control={control}
                        name={`docs.${t}.template`}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger aria-label={`${KIND_LABEL[t]} template`} className='w-32'>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TEMPLATE_IDS.map((id) => (
                                <SelectItem key={id} value={id}>
                                  {TEMPLATES[id].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </td>
                    <td className='py-2.5 text-right font-medium whitespace-nowrap'>
                      {formatDocNumber(docs?.[t]?.prefix ?? '', Number(docs?.[t]?.next) || 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className='flex flex-wrap items-center justify-end gap-3'>
        <p className='mr-auto text-sm text-muted-foreground' aria-live='polite'>
          {isDirty ? 'You have unsaved changes.' : null}
        </p>
        <Button type='button' variant='outline' disabled={isSubmitting || !isDirty} onClick={() => reset(defaultValues)}>
          Discard
        </Button>
        <Button type='submit' disabled={isSubmitting || !isDirty}>
          {isSubmitting ? 'Saving…' : 'Save business'}
        </Button>
      </div>
    </form>
  );
}

export function Card({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className='grid gap-6 rounded-lg border bg-card p-6 shadow-card lg:grid-cols-[15rem_minmax(0,1fr)]'>
      <div>
        <h2 className='text-base font-semibold'>{title}</h2>
        {description ? <p className='mt-1 text-sm text-muted-foreground'>{description}</p> : null}
      </div>
      <div className='min-w-0'>{children}</div>
    </section>
  );
}

function SettingsSkeleton() {
  return (
    <div className='space-y-6' aria-busy='true'>
      <Skeleton className='h-72 w-full rounded-lg' />
      <Skeleton className='h-80 w-full rounded-lg' />
    </div>
  );
}
