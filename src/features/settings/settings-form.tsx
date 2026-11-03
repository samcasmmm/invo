"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatInvoiceNumber, saveSettings, useSettings } from "@/lib/db/settings";
import type { BusinessProfile } from "@/lib/db/types";
import { errorMessage } from "@/lib/errors";
import { CURRENCIES, CURRENCY_CODES, formatPercent, parsePercent } from "@/lib/money";

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address, or leave it blank.");

const schema = z.object({
  name: z.string().trim().max(200),
  email: optionalEmail,
  phone: z.string().trim().max(50),
  address: z.string().trim().max(1000),
  taxId: z.string().trim().max(50),
  defaultCurrency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  defaultPaymentTermsDays: z
    .string()
    .refine((v) => /^\d{1,3}$/.test(v.trim()) && Number(v) <= 365, "Use a number of days from 0 to 365."),
  defaultTaxRate: z.string().refine((v) => parsePercent(v) !== null, "Use a % between 0 and 100."),
  invoicePrefix: z.string().max(20, "Keep the prefix under 20 characters."),
  nextInvoiceNumber: z
    .string()
    .refine((v) => /^\d{1,9}$/.test(v.trim()) && Number(v) >= 1, "Use a whole number, 1 or more."),
  defaultNotes: z.string().max(5000),
  defaultTerms: z.string().max(5000),
});

type Values = z.infer<typeof schema>;

function toValues(s: BusinessProfile): Values {
  return {
    name: s.name,
    email: s.email,
    phone: s.phone,
    address: s.address,
    taxId: s.taxId,
    defaultCurrency: s.defaultCurrency,
    defaultPaymentTermsDays: String(s.defaultPaymentTermsDays),
    defaultTaxRate: formatPercent(s.defaultTaxRateBps),
    invoicePrefix: s.invoicePrefix,
    nextInvoiceNumber: String(s.nextInvoiceNumber),
    defaultNotes: s.defaultNotes,
    defaultTerms: s.defaultTerms,
  };
}

export function SettingsForm() {
  const settings = useSettings();
  if (!settings) return <SettingsSkeleton />;
  return <Form key={settings.updatedAt || "new"} settings={settings} />;
}

function Form({ settings }: { settings: BusinessProfile }) {
  const defaultValues = useMemo(() => toValues(settings), [settings]);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues, mode: "onTouched" });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await saveSettings({
        name: v.name,
        email: v.email,
        phone: v.phone,
        address: v.address,
        taxId: v.taxId,
        defaultCurrency: v.defaultCurrency,
        defaultPaymentTermsDays: Number(v.defaultPaymentTermsDays),
        defaultTaxRateBps: parsePercent(v.defaultTaxRate)!,
        invoicePrefix: v.invoicePrefix,
        nextInvoiceNumber: Number(v.nextInvoiceNumber),
        defaultNotes: v.defaultNotes,
        defaultTerms: v.defaultTerms,
      });
      toast.success("Settings saved");
    } catch (err) {
      toast.error("Couldn't save settings", { description: errorMessage(err) });
    }
  });

  const [prefix, nextRaw] = useWatch({ control, name: ["invoicePrefix", "nextInvoiceNumber"] });
  const next = Number(nextRaw) || 1;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <Card title="Your business" description="Printed at the top of every invoice.">
        <FieldGroup className="grid gap-5 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="s-name">Business or trading name</FieldLabel>
            <Input id="s-name" autoComplete="organization" {...register("name")} />
          </Field>
          <Field data-invalid={!!errors.email || undefined}>
            <FieldLabel htmlFor="s-email">Email</FieldLabel>
            <Input id="s-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
            <FieldError errors={[errors.email]} />
          </Field>
          <Field>
            <FieldLabel htmlFor="s-phone">Phone</FieldLabel>
            <Input id="s-phone" type="tel" autoComplete="tel" {...register("phone")} />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="s-address">Address</FieldLabel>
            <Textarea id="s-address" rows={3} autoComplete="street-address" {...register("address")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="s-tax">Tax ID</FieldLabel>
            <Input id="s-tax" autoComplete="off" {...register("taxId")} />
            <FieldDescription>GSTIN, PAN, VAT, or EIN.</FieldDescription>
          </Field>
        </FieldGroup>
      </Card>

      <Card title="Invoice defaults" description="Used when you create a new invoice. You can change them on each invoice.">
        <FieldGroup className="grid gap-5 sm:grid-cols-2">
          <Controller
            control={control}
            name="defaultCurrency"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="s-currency">Currency</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="s-currency" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.code} · {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <Field data-invalid={!!errors.defaultTaxRate || undefined}>
            <FieldLabel htmlFor="s-taxrate">Tax rate</FieldLabel>
            <InputGroup>
              <InputGroupInput id="s-taxrate" inputMode="decimal" aria-invalid={!!errors.defaultTaxRate} {...register("defaultTaxRate")} />
              <InputGroupAddon align="inline-end">
                <InputGroupText>%</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors.defaultTaxRate]} />
          </Field>
          <Field data-invalid={!!errors.defaultPaymentTermsDays || undefined}>
            <FieldLabel htmlFor="s-terms-days">Payment due after</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="s-terms-days"
                inputMode="numeric"
                aria-invalid={!!errors.defaultPaymentTermsDays}
                {...register("defaultPaymentTermsDays")}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>days</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
            <FieldError errors={[errors.defaultPaymentTermsDays]} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field data-invalid={!!errors.invoicePrefix || undefined}>
              <FieldLabel htmlFor="s-prefix">Number prefix</FieldLabel>
              <Input id="s-prefix" autoComplete="off" {...register("invoicePrefix")} />
              <FieldError errors={[errors.invoicePrefix]} />
            </Field>
            <Field data-invalid={!!errors.nextInvoiceNumber || undefined}>
              <FieldLabel htmlFor="s-next">Next number</FieldLabel>
              <Input id="s-next" inputMode="numeric" aria-invalid={!!errors.nextInvoiceNumber} {...register("nextInvoiceNumber")} />
              <FieldError errors={[errors.nextInvoiceNumber]} />
            </Field>
            <FieldDescription className="col-span-2">
              Next invoice: <span className="font-medium tabular-nums text-foreground">{formatInvoiceNumber(prefix, next)}</span>
            </FieldDescription>
          </div>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="s-notes">Default notes</FieldLabel>
            <Textarea id="s-notes" rows={3} placeholder="Bank: … · IFSC: … · UPI: …" {...register("defaultNotes")} />
            <FieldDescription>Payment details you put on every invoice.</FieldDescription>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="s-dterms">Default terms</FieldLabel>
            <Textarea id="s-dterms" rows={2} {...register("defaultTerms")} />
          </Field>
        </FieldGroup>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={isSubmitting || !isDirty}>
          Save settings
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
    <section className="grid gap-6 rounded-lg border bg-card p-6 shadow-card lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <Skeleton className="h-72 w-full rounded-lg" />
      <Skeleton className="h-80 w-full rounded-lg" />
    </div>
  );
}
