'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, CalendarPlusIcon, EllipsisIcon, PencilIcon, PrinterIcon, RotateCcwIcon, SendIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { NotFound } from '@/components/data-states';
import { PageBody } from '@/components/layout/page-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useActiveBusiness } from '@/lib/db/businesses';
import {
  copyToNextMonth,
  deletePayslip,
  issuePayslip,
  revertPayslip,
  setPayslipTemplate,
  useEmployee,
  usePayslip,
} from '@/lib/db/payroll';
import { errorMessage } from '@/lib/core/errors';
import { formatMoney } from '@/lib/core/money';
import { computePayslip, formatPeriod } from '@/lib/payroll/math';
import { cn } from '@/lib/utils';
import { TemplatePicker } from '@/features/invoices/template-picker';
import { PayslipDocument } from './payslip-document';

export function PayslipView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const payslip = usePayslip(id);
  const business = useActiveBusiness();
  const employee = useEmployee(payslip?.employeeId || null);
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (payslip === undefined || business === undefined || employee === undefined) return <PayslipViewSkeleton />;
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

  const n = payslip.number;
  async function run(fn: () => Promise<unknown>, ok: string, then?: () => void) {
    try {
      await fn();
      toast.success(ok);
      then?.();
    } catch (err) {
      toast.error("That didn't work", { description: errorMessage(err) });
    }
  }
  function print() {
    const title = document.title;
    const who = payslip!.employeeSnapshot?.name ?? employee?.name ?? '';
    document.title = `${n} ${who} ${payslip!.period}`.trim();
    window.addEventListener('afterprint', () => (document.title = title), { once: true });
    window.print();
  }
  const net = computePayslip(payslip).netPay;

  return (
    <PageBody className='space-y-6'>
      <div className='space-y-4 print:hidden'>
        <Link href='/payroll' className='inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'>
          <ArrowLeftIcon className='size-4' /> Payroll
        </Link>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
          <div className='min-w-0 flex-1'>
            <div className='flex flex-wrap items-center gap-3'>
              <h1 className='text-[26px] leading-tight font-semibold'>{n}</h1>
              <span
                className={cn(
                  'inline-flex h-5 items-center rounded-md bg-current/10 px-1.5 text-xs font-medium',
                  payslip.status === 'issued' ? 'text-ink-paid' : 'text-ink-draft',
                )}
              >
                {payslip.status === 'issued' ? 'Issued' : 'Draft'}
              </span>
            </div>
            <p className='mt-1 text-sm text-muted-foreground'>
              {payslip.employeeSnapshot?.name ?? employee?.name ?? 'No employee'} · {formatPeriod(payslip.period)} · Net{' '}
              <span className='tabular-nums'>{formatMoney(net, payslip.currency)}</span>
            </p>
          </div>
          <div className='flex flex-wrap items-center gap-2'>
            <Button variant='outline' onClick={print}>
              <PrinterIcon /> Print or save PDF
            </Button>
            {payslip.status === 'draft' ? (
              <>
                <Button variant='outline' asChild>
                  <Link href={`/payroll/payslips/${payslip.id}/edit`}>
                    <PencilIcon /> Edit
                  </Link>
                </Button>
                <Button onClick={() => run(() => issuePayslip(payslip.id), `${n} issued`)}>
                  <SendIcon /> Issue payslip
                </Button>
              </>
            ) : (
              <Button
                onClick={() =>
                  run(
                    async () => {
                      const next = await copyToNextMonth(payslip.id);
                      router.push(`/payroll/payslips/${next.id}/edit`);
                    },
                    'Created next month’s payslip',
                  )
                }
              >
                <CalendarPlusIcon /> Next month
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant='outline' size='icon' aria-label='More actions'>
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align='end' className='w-52'>
                {payslip.status === 'draft' ? (
                  <DropdownMenuItem
                    onSelect={() =>
                      run(
                        async () => {
                          const next = await copyToNextMonth(payslip.id);
                          router.push(`/payroll/payslips/${next.id}/edit`);
                        },
                        'Created next month’s payslip',
                      )
                    }
                  >
                    <CalendarPlusIcon /> Copy to next month
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onSelect={() =>
                      run(() => revertPayslip(payslip.id), `${n} is a draft again`, () =>
                        router.push(`/payroll/payslips/${payslip.id}/edit`),
                      )
                    }
                  >
                    <RotateCcwIcon /> Revert to draft
                  </DropdownMenuItem>
                )}
                {payslip.status === 'draft' ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant='destructive' onSelect={() => setConfirmDelete(true)}>
                      <Trash2Icon /> Delete payslip
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className='print:hidden'>
        <TemplatePicker value={payslip.template} onChange={(t) => setPayslipTemplate(payslip.id, t)} />
      </div>

      <PayslipDocument payslip={payslip} business={business} employee={employee} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {n}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the draft payslip from this browser. It can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant='destructive'
              onClick={() => run(() => deletePayslip(payslip.id), `${n} deleted`, () => router.push('/payroll'))}
            >
              Delete payslip
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageBody>
  );
}

export function PayslipViewSkeleton() {
  return (
    <PageBody className='space-y-6'>
      <div className='space-y-3' aria-busy='true'>
        <Skeleton className='h-4 w-24' />
        <Skeleton className='h-8 w-56' />
      </div>
      <Skeleton className='mx-auto aspect-[210/297] w-full max-w-[210mm] rounded-sm' />
    </PageBody>
  );
}
