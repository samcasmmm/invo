'use client';

import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { newId } from '@/lib/db/db';
import { createEmployee, emptyEmployee, updateEmployee } from '@/lib/db/payroll';
import type { Employee } from '@/lib/db/payroll-types';
import { errorMessage } from '@/lib/core/errors';
import { ComponentRows } from './component-rows';
import {
  employeeFormSchema,
  fromComponentValues,
  STARTER_DEDUCTIONS,
  STARTER_EARNINGS,
  toComponentValues,
  type EmployeeFormValues,
} from './schema';

function toValues(e?: Employee | null): EmployeeFormValues {
  const src = e ?? { ...emptyEmployee };
  return {
    name: src.name,
    code: src.code,
    designation: src.designation,
    department: src.department,
    dateOfJoining: src.dateOfJoining,
    location: src.location,
    email: src.email,
    pan: src.pan,
    uan: src.uan,
    bankName: src.bankName,
    accountNumber: src.accountNumber,
    ifsc: src.ifsc,
    earnings: e
      ? toComponentValues(e.earnings)
      : STARTER_EARNINGS.map((label) => ({ id: newId(), label, amount: '' })),
    deductions: e
      ? toComponentValues(e.deductions)
      : STARTER_DEDUCTIONS.map((label) => ({ id: newId(), label, amount: '' })),
  };
}

export function EmployeeSheet({
  open,
  onOpenChange,
  employee,
  currency,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
  currency: string;
  onSaved?: (e: Employee) => void;
}) {
  const editing = Boolean(employee);
  const {
    register,
    control,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({ resolver: zodResolver(employeeFormSchema), defaultValues: toValues(employee), mode: 'onTouched' });

  useEffect(() => {
    if (open) reset(toValues(employee));
  }, [open, employee, reset]);

  const onSubmit = handleSubmit(async (v) => {
    try {
      const input = { ...v, earnings: fromComponentValues(v.earnings), deductions: fromComponentValues(v.deductions) };
      if (employee) {
        await updateEmployee(employee.id, input);
        toast.success('Employee saved');
        onSaved?.({ ...employee, ...input });
      } else {
        const created = await createEmployee(input);
        toast.success(`Added ${created.name}`);
        onSaved?.(created);
      }
      onOpenChange(false);
    } catch (err) {
      toast.error("Couldn't save the employee", { description: errorMessage(err) });
    }
  });

  const text = (id: keyof EmployeeFormValues, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field data-invalid={!!errors[id] || undefined}>
      <FieldLabel htmlFor={`emp-${id}`}>{label}</FieldLabel>
      <Input id={`emp-${id}`} aria-invalid={!!errors[id]} {...props} {...register(id)} />
      <FieldError errors={[errors[id] as { message?: string } | undefined]} />
    </Field>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className='flex w-full flex-col gap-0 sm:max-w-xl'>
        <SheetHeader className='border-b'>
          <SheetTitle>{editing ? 'Edit employee' : 'Add employee'}</SheetTitle>
          <SheetDescription>Details print on their payslips. Only the name is required.</SheetDescription>
        </SheetHeader>
        <form id='employee-form' onSubmit={onSubmit} noValidate className='flex-1 space-y-8 overflow-y-auto p-4'>
          <FieldGroup className='grid gap-4 sm:grid-cols-2'>
            <div className='sm:col-span-2'>{text('name', 'Full name', { autoComplete: 'name' })}</div>
            {text('code', 'Employee ID')}
            {text('designation', 'Designation')}
            {text('department', 'Department')}
            {text('dateOfJoining', 'Date of joining', { type: 'date' })}
            {text('location', 'Location')}
            {text('email', 'Email', { type: 'email', autoComplete: 'email' })}
          </FieldGroup>

          <section className='space-y-4'>
            <h3 className='text-sm font-semibold'>Statutory and bank</h3>
            <FieldGroup className='grid gap-4 sm:grid-cols-2'>
              {text('pan', 'PAN', { autoComplete: 'off', className: 'uppercase' })}
              {text('uan', 'UAN (PF)', { inputMode: 'numeric', autoComplete: 'off' })}
              {text('bankName', 'Bank name')}
              {text('accountNumber', 'Account number', { inputMode: 'numeric', autoComplete: 'off' })}
              {text('ifsc', 'IFSC', { autoComplete: 'off', className: 'uppercase' })}
            </FieldGroup>
          </section>

          <section className='space-y-4'>
            <div>
              <h3 className='text-sm font-semibold'>Monthly salary structure</h3>
              <p className='text-sm text-muted-foreground'>Copied into each new payslip. You can adjust any month.</p>
            </div>
            <ComponentRows
              control={control}
              register={register}
              name='earnings'
              title='Earnings'
              currency={currency}
              errors={errors.earnings as never}
              suggestions={['Basic', 'House Rent Allowance', 'Dearness Allowance', 'Conveyance', 'Special Allowance', 'Bonus']}
            />
            <ComponentRows
              control={control}
              register={register}
              name='deductions'
              title='Deductions'
              currency={currency}
              errors={errors.deductions as never}
              suggestions={['Provident Fund', 'Professional Tax', 'TDS', 'ESI']}
            />
          </section>
        </form>
        <SheetFooter className='flex-row justify-end border-t'>
          <Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type='submit' form='employee-form' disabled={isSubmitting}>
            {editing ? 'Save employee' : 'Add employee'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
