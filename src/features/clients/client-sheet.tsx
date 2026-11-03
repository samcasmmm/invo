"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { createClient, updateClient } from "@/lib/db/clients";
import type { Client } from "@/lib/db/types";
import { errorMessage } from "@/lib/core/errors";
import { clientFormSchema, emptyClientValues, type ClientFormValues } from "./schema";

export function ClientSheet({
  open,
  onOpenChange,
  client,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this client; omit to create a new one. */
  client?: Client | null;
  onSaved?: (client: Client) => void;
}) {
  const editing = Boolean(client);
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: emptyClientValues,
    mode: "onTouched",
  });
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => {
    if (open) reset(client ? pick(client) : emptyClientValues);
  }, [open, client, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (client) {
        await updateClient(client.id, values);
        toast.success("Client saved");
        onSaved?.({ ...client, ...values });
      } else {
        const created = await createClient(values);
        toast.success(`Added ${created.name}`);
        onSaved?.(created);
      }
      onOpenChange(false);
    } catch (err) {
      toast.error("Couldn't save the client", { description: errorMessage(err) });
    }
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{editing ? "Edit contact" : "Add contact"}</SheetTitle>
          <SheetDescription>
            {editing
              ? "Changes apply to drafts. Sent invoices keep the details they were sent with."
              : "Who you bill. Only the name is required."}
          </SheetDescription>
        </SheetHeader>
        <form id="client-form" onSubmit={onSubmit} noValidate className="flex-1 overflow-y-auto p-4">
          <FieldGroup>
            <Field data-invalid={!!errors.name || undefined}>
              <FieldLabel htmlFor="client-name">Name</FieldLabel>
              <Input id="client-name" autoComplete="organization" aria-invalid={!!errors.name} {...register("name")} />
              <FieldError errors={[errors.name]} />
            </Field>
            <Field data-invalid={!!errors.email || undefined}>
              <FieldLabel htmlFor="client-email">Email</FieldLabel>
              <Input
                id="client-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                {...register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="client-phone">Phone</FieldLabel>
              <Input id="client-phone" type="tel" autoComplete="tel" {...register("phone")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="client-address">Billing address</FieldLabel>
              <Textarea id="client-address" rows={3} autoComplete="street-address" {...register("address")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="client-tax">Tax ID</FieldLabel>
              <Input id="client-tax" autoComplete="off" {...register("taxId")} />
              <FieldDescription>GSTIN, VAT, or EIN. Printed on the invoice.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="client-notes">Private notes</FieldLabel>
              <Textarea id="client-notes" rows={3} {...register("notes")} />
              <FieldDescription>Only you see these. They never appear on an invoice.</FieldDescription>
            </Field>
          </FieldGroup>
        </form>
        <SheetFooter className="flex-row justify-end border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="client-form" disabled={isSubmitting}>
            {editing ? "Save contact" : "Add contact"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function pick(c: Client): ClientFormValues {
  return { name: c.name, email: c.email, phone: c.phone, address: c.address, taxId: c.taxId, notes: c.notes };
}
