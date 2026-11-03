'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArchiveIcon, ArchiveRestoreIcon, CalculatorIcon, PencilIcon, PlusIcon, UserRoundIcon, WalletIcon } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState, TableSkeleton } from '@/components/data-states';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useActiveBusiness } from '@/lib/db/businesses';
import { createPayslip, setEmployeeArchived, useEmployees, usePayslips } from '@/lib/db/payroll';
import type { Employee } from '@/lib/db/payroll-types';
import { errorMessage } from '@/lib/core/errors';
import { formatMoney } from '@/lib/core/money';
import { computePayslip, formatPeriod } from '@/lib/payroll/math';
import { cn } from '@/lib/utils';
import { EmployeeSheet } from './employee-sheet';

export function NewPayslipButton({ employeeId, children = 'New payslip', variant }: {
  employeeId?: string;
  children?: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>['variant'];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending}
      onClick={() =>
        start(async () => {
          try {
            const p = await createPayslip({ employeeId });
            router.push(`/payroll/payslips/${p.id}/edit`);
          } catch (err) {
            toast.error("Couldn't create the payslip", { description: errorMessage(err) });
          }
        })
      }
    >
      <PlusIcon /> {children}
    </Button>
  );
}

export function PayrollView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get('tab') === 'employees' ? 'employees' : 'payslips';
  const payslips = usePayslips();
  const employees = useEmployees();
  const business = useActiveBusiness();
  const [sheet, setSheet] = useState<{ open: boolean; employee: Employee | null }>({ open: false, employee: null });

  const employeeMap = useMemo(() => new Map((employees ?? []).map((e) => [e.id, e])), [employees]);
  const currency = business?.defaultCurrency ?? 'INR';

  const tabs = (
    <div className='flex flex-wrap items-center gap-3'>
      <Tabs value={tab} onValueChange={(v) => router.replace(v === 'employees' ? `${pathname}?tab=employees` : pathname, { scroll: false })}>
        <TabsList>
          <TabsTrigger value='payslips'>
            Payslips{payslips?.length ? <span className='text-muted-foreground tabular-nums'>{payslips.length}</span> : null}
          </TabsTrigger>
          <TabsTrigger value='employees'>
            Employees
            {employees?.length ? (
              <span className='text-muted-foreground tabular-nums'>{employees.filter((e) => !e.archivedAt).length}</span>
            ) : null}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <div className='ml-auto flex gap-2'>
        <Button variant='outline' asChild>
          <Link href='/payroll/salary-calculator'>
            <CalculatorIcon /> Salary breakup
          </Link>
        </Button>
        {tab === 'employees' ? (
          <Button onClick={() => setSheet({ open: true, employee: null })}>
            <PlusIcon /> Add employee
          </Button>
        ) : employees?.length ? (
          <NewPayslipButton />
        ) : null}
      </div>
    </div>
  );

  if (!payslips || !employees || !business) return <TableSkeleton />;

  return (
    <div className='space-y-5'>
      {tabs}
      {tab === 'payslips' ? (
        payslips.length === 0 ? (
          <EmptyState
            icon={<WalletIcon />}
            title={employees.length ? 'Create your first payslip' : 'Add an employee to get started'}
            description={
              employees.length
                ? "Pick an employee and month. Their salary structure fills in; adjust days or amounts, then print."
                : 'Payslips are made per employee. Add their details and monthly salary structure once.'
            }
          >
            {employees.length ? (
              <NewPayslipButton />
            ) : (
              <Button onClick={() => setSheet({ open: true, employee: null })}>
                <PlusIcon /> Add employee
              </Button>
            )}
          </EmptyState>
        ) : (
          <div className='overflow-hidden rounded-lg border bg-card shadow-card'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='pl-4'>Number</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Month</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className='pr-4 text-right'>Net pay</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.map((p) => {
                  const name = p.employeeSnapshot?.name ?? employeeMap.get(p.employeeId)?.name ?? '';
                  const t = computePayslip(p);
                  const href = `/payroll/payslips/${p.id}`;
                  return (
                    <TableRow key={p.id} className='cursor-pointer' onClick={() => router.push(href)}>
                      <TableCell className='pl-4 font-medium'>
                        <Link href={href} className='hover:underline' onClick={(e) => e.stopPropagation()}>
                          {p.number}
                        </Link>
                      </TableCell>
                      <TableCell className={cn(!name && 'text-muted-foreground')}>{name || 'No employee'}</TableCell>
                      <TableCell className='text-muted-foreground'>{formatPeriod(p.period)}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            'inline-flex h-5 items-center rounded-md bg-current/10 px-1.5 text-xs font-medium',
                            p.status === 'issued' ? 'text-ink-paid' : 'text-ink-draft',
                          )}
                        >
                          {p.status === 'issued' ? 'Issued' : 'Draft'}
                        </span>
                      </TableCell>
                      <TableCell className='pr-4 text-right font-medium tabular-nums'>
                        {formatMoney(t.netPay, p.currency)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )
      ) : employees.length === 0 ? (
        <EmptyState
          icon={<UserRoundIcon />}
          title='No employees yet'
          description='Add name, designation, bank and PAN details, plus their monthly salary structure.'
        >
          <Button onClick={() => setSheet({ open: true, employee: null })}>
            <PlusIcon /> Add your first employee
          </Button>
        </EmptyState>
      ) : (
        <div className='overflow-hidden rounded-lg border bg-card shadow-card'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='pl-4'>Name</TableHead>
                <TableHead className='hidden sm:table-cell'>Designation</TableHead>
                <TableHead className='text-right'>Monthly gross</TableHead>
                <TableHead className='pr-4 text-right'>
                  <span className='sr-only'>Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map((e) => {
                const gross = e.earnings.reduce((a, c) => a + c.amount, 0);
                return (
                  <TableRow key={e.id}>
                    <TableCell className='pl-4'>
                      <p className={cn('font-medium', e.archivedAt && 'text-muted-foreground line-through')}>{e.name}</p>
                      {e.code ? <p className='text-xs text-muted-foreground'>{e.code}</p> : null}
                    </TableCell>
                    <TableCell className='hidden text-muted-foreground sm:table-cell'>{e.designation || '—'}</TableCell>
                    <TableCell className='text-right tabular-nums'>{formatMoney(gross, currency)}</TableCell>
                    <TableCell className='pr-4'>
                      <div className='flex justify-end gap-1'>
                        {e.archivedAt ? null : <NewPayslipButton employeeId={e.id} variant='outline'>Payslip</NewPayslipButton>}
                        <Button variant='ghost' size='icon' aria-label={`Edit ${e.name}`} onClick={() => setSheet({ open: true, employee: e })}>
                          <PencilIcon />
                        </Button>
                        <Button
                          variant='ghost'
                          size='icon'
                          aria-label={e.archivedAt ? `Restore ${e.name}` : `Archive ${e.name}`}
                          onClick={async () => {
                            await setEmployeeArchived(e.id, !e.archivedAt);
                            toast.success(e.archivedAt ? `Restored ${e.name}` : `Archived ${e.name}`);
                          }}
                        >
                          {e.archivedAt ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <EmployeeSheet
        open={sheet.open}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        employee={sheet.employee}
        currency={currency}
      />
    </div>
  );
}
