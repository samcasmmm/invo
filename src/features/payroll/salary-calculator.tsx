'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon, CircleAlertIcon, UserRoundCheckIcon } from 'lucide-react';
import { toast } from 'sonner';
import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { newId } from '@/lib/db/db';
import { updateEmployee, useEmployees } from '@/lib/db/payroll';
import { errorMessage } from '@/lib/core/errors';
import { formatMoney, parseMoney, parsePercent, toInputString } from '@/lib/core/money';
import { computeSalary, DEFAULT_SALARY_INPUT } from '@/lib/payroll/salary';
import { cn } from '@/lib/utils';

export function SalaryCalculator() {
  const [ctc, setCtc] = useState(toInputString(DEFAULT_SALARY_INPUT.annualCtc).replace(/\.00$/, ''));
  const [basic, setBasic] = useState('40');
  const [hra, setHra] = useState('50');
  const [pt, setPt] = useState('200');
  const [pf, setPf] = useState(true);
  const [pfCapped, setPfCapped] = useState(true);
  const [gratuity, setGratuity] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const employees = useEmployees();

  const parsed = {
    annualCtc: parseMoney(ctc),
    basicBps: parsePercent(basic),
    hraBps: parsePercent(hra),
    professionalTax: pt.trim() === '' ? 0 : parseMoney(pt),
  };
  const valid = Object.values(parsed).every((v) => v !== null && v >= 0);
  const s = useMemo(
    () =>
      valid
        ? computeSalary({
            annualCtc: parsed.annualCtc!,
            basicBps: parsed.basicBps!,
            hraBps: parsed.hraBps!,
            professionalTax: parsed.professionalTax!,
            pf,
            pfCapped,
            gratuity,
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctc, basic, hra, pt, pf, pfCapped, gratuity, valid],
  );

  async function apply() {
    if (!s || !employeeId) return;
    const e = employees?.find((x) => x.id === employeeId);
    if (!e) return;
    try {
      await updateEmployee(employeeId, {
        earnings: [
          { id: newId(), label: 'Basic', amount: s.basic },
          { id: newId(), label: 'House Rent Allowance', amount: s.hra },
          { id: newId(), label: 'Special Allowance', amount: s.special },
        ],
        deductions: [
          ...(s.employeePf ? [{ id: newId(), label: 'Provident Fund', amount: s.employeePf }] : []),
          ...(s.professionalTax ? [{ id: newId(), label: 'Professional Tax', amount: s.professionalTax }] : []),
        ],
      });
      toast.success(`Saved as ${e.name}'s salary structure`, { description: 'New payslips for them will use it.' });
    } catch (err) {
      toast.error("Couldn't save", { description: errorMessage(err) });
    }
  }

  const c = 'INR';
  const rows: { label: string; m?: number; tone?: 'muted' | 'strong' | 'minus' }[] = s
    ? [
        { label: 'Basic', m: s.basic },
        { label: 'House Rent Allowance', m: s.hra },
        { label: 'Special Allowance', m: s.special },
        { label: 'Gross salary', m: s.gross, tone: 'strong' },
        { label: 'Employee PF', m: s.employeePf, tone: 'minus' },
        { label: 'Professional tax', m: s.professionalTax, tone: 'minus' },
        { label: 'Take-home (before income tax)', m: s.takeHome, tone: 'strong' },
        { label: 'Employer PF (part of CTC)', m: s.employerPf, tone: 'muted' },
        ...(s.gratuity ? [{ label: 'Gratuity (part of CTC)', m: s.gratuity, tone: 'muted' as const }] : []),
      ]
    : [];

  return (
    <PageBody className='space-y-6'>
      <Link href='/payroll' className='inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'>
        <ArrowLeftIcon className='size-4' /> Payroll
      </Link>
      <PageHeader
        title='Salary breakup'
        description='Split an annual CTC into a monthly structure: basic, HRA, special allowance, PF and take-home.'
      />

      <div className='grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start'>
        <section className='space-y-5 rounded-lg border bg-card p-5 shadow-card'>
          <Field>
            <FieldLabel htmlFor='sc-ctc'>Annual CTC</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>₹</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput id='sc-ctc' inputMode='decimal' value={ctc} onChange={(e) => setCtc(e.target.value)} aria-invalid={parsed.annualCtc === null} />
            </InputGroup>
            <FieldDescription>{parsed.annualCtc ? `${formatMoney(Math.round(parsed.annualCtc / 12), c)} a month` : 'Enter an amount like 6,00,000.'}</FieldDescription>
          </Field>
          <div className='grid grid-cols-2 gap-3'>
            <Pct id='sc-basic' label='Basic, % of CTC' value={basic} onChange={setBasic} />
            <Pct id='sc-hra' label='HRA, % of basic' value={hra} onChange={setHra} />
          </div>
          <div className='flex gap-1.5'>
            {[
              ['50', 'Metro (50%)'],
              ['40', 'Non-metro (40%)'],
            ].map(([v, l]) => (
              <button
                key={v}
                type='button'
                onClick={() => setHra(v)}
                className={cn(
                  'rounded-md border px-2 py-0.5 text-xs font-medium',
                  hra === v ? 'border-primary/40 bg-primary/8 text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <Field>
            <FieldLabel htmlFor='sc-pt'>Professional tax, per month</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>₹</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput id='sc-pt' inputMode='decimal' value={pt} onChange={(e) => setPt(e.target.value)} />
            </InputGroup>
            <FieldDescription>₹200 in most states. Use 0 where it doesn&apos;t apply.</FieldDescription>
          </Field>
          <fieldset className='space-y-2.5'>
            <legend className='mb-1 text-sm font-medium'>Included in CTC</legend>
            <Check label='Provident Fund (12% of basic)' checked={pf} onChange={setPf} />
            <Check label='Cap PF wage at ₹15,000' checked={pfCapped} onChange={setPfCapped} disabled={!pf} />
            <Check label='Gratuity (4.81% of basic)' checked={gratuity} onChange={setGratuity} />
          </fieldset>
        </section>

        <section className='space-y-4'>
          <div className='overflow-hidden rounded-lg border bg-card shadow-card'>
            <table className='w-full text-sm'>
              <thead>
                <tr className='border-b text-left text-xs text-muted-foreground'>
                  <th scope='col' className='px-4 py-2.5 font-medium'>Component</th>
                  <th scope='col' className='px-4 py-2.5 text-right font-medium'>Monthly</th>
                  <th scope='col' className='px-4 py-2.5 text-right font-medium'>Annual</th>
                </tr>
              </thead>
              <tbody>
                {s ? (
                  rows.map((r) => (
                    <tr
                      key={r.label}
                      className={cn(
                        'border-b last:border-0',
                        r.tone === 'strong' && 'bg-muted/50 font-semibold',
                        r.tone === 'muted' && 'text-muted-foreground',
                      )}
                    >
                      <th scope='row' className={cn('px-4 py-2.5 text-left', r.tone === 'strong' ? 'font-semibold' : 'font-normal')}>
                        {r.label}
                      </th>
                      <td className='px-4 py-2.5 text-right tabular-nums'>
                        {r.tone === 'minus' ? '−' : ''}
                        {formatMoney(r.m ?? 0, c)}
                      </td>
                      <td className='px-4 py-2.5 text-right tabular-nums'>
                        {r.tone === 'minus' ? '−' : ''}
                        {formatMoney((r.m ?? 0) * 12, c)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className='px-4 py-8 text-center text-muted-foreground'>
                      Fix the highlighted inputs to see the breakup.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {s?.warning ? (
            <p className='flex items-start gap-2 rounded-md bg-destructive/8 px-3 py-2 text-sm text-destructive'>
              <CircleAlertIcon className='mt-0.5 size-4 shrink-0' /> {s.warning}
            </p>
          ) : null}
          <p className='text-xs text-muted-foreground'>
            An estimate for planning. Income tax (TDS) depends on the regime and declarations, so it isn&apos;t deducted here.
          </p>

          <div className='flex flex-wrap items-end gap-2 rounded-lg border bg-card p-4 shadow-card'>
            <Field className='min-w-56 flex-1'>
              <FieldLabel htmlFor='sc-employee'>Use as an employee&apos;s salary structure</FieldLabel>
              <Select value={employeeId || undefined} onValueChange={setEmployeeId}>
                <SelectTrigger id='sc-employee' className='w-full'>
                  <SelectValue placeholder={employees?.length ? 'Choose an employee' : 'No employees yet'} />
                </SelectTrigger>
                <SelectContent>
                  {(employees ?? [])
                    .filter((e) => !e.archivedAt)
                    .map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
            <Button onClick={apply} disabled={!s || !employeeId}>
              <UserRoundCheckIcon /> Save structure
            </Button>
          </div>
        </section>
      </div>
    </PageBody>
  );
}

function Pct({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput id={id} inputMode='decimal' value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={parsePercent(value) === null} />
        <InputGroupAddon align='inline-end'>
          <InputGroupText>%</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  );
}

function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={cn('flex items-center gap-2.5 text-sm', disabled && 'opacity-50')}>
      <input
        type='checkbox'
        className='size-4 rounded border-input'
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
