'use client';

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DatabaseIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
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
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/core/errors';
import { getDb } from '@/lib/db/db';
import { deleteSampleData, seedSampleData } from '@/lib/db/seed';
import { Card } from './settings-form';

/** Load a realistic demo (two sample businesses) and remove it again without touching real data. */
export function SampleDataPanel() {
  const samples = useLiveQuery(async () => (await getDb().businesses.toArray()).filter((b) => b.seed), []);
  const [busy, setBusy] = useState<'seed' | 'delete' | null>(null);
  const [confirm, setConfirm] = useState(false);
  const loaded = Boolean(samples?.length);

  async function load() {
    setBusy('seed');
    try {
      const r = await seedSampleData();
      toast.success('Sample data loaded', {
        description: `${r.businesses} businesses, ${r.documents} documents, ${r.contacts} contacts, ${r.employees} employees. Switched to Northwind Design Studio.`,
      });
    } catch (err) {
      toast.error("Couldn't load sample data", { description: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy('delete');
    try {
      const { removed } = await deleteSampleData();
      toast.success('Sample data deleted', {
        description: `Removed ${removed} sample business${removed === 1 ? '' : 'es'} and everything in them.`,
      });
    } catch (err) {
      toast.error("Couldn't delete sample data", { description: errorMessage(err) });
    } finally {
      setBusy(null);
      setConfirm(false);
    }
  }

  return (
    <Card
      title='Sample data'
      description='Try Invo with realistic data: two sample businesses with contacts, invoices, quotations, receipts, purchase orders, employees, and payslips.'
    >
      {samples === undefined ? (
        <Skeleton className='h-16 w-full' />
      ) : (
        <div className='space-y-4'>
          <p className='text-sm text-muted-foreground'>
            {loaded ? (
              <>
                Loaded in <span className='font-medium text-foreground'>{samples.map((b) => b.name).join(' and ')}</span>.
                Your own businesses are separate and won&apos;t be changed.
              </>
            ) : (
              'Sample data goes into its own businesses, so it never mixes with yours. Delete it any time.'
            )}
          </p>
          <div className='flex flex-wrap gap-2'>
            <Button onClick={load} disabled={loaded || busy !== null}>
              <DatabaseIcon /> {busy === 'seed' ? 'Loading…' : loaded ? 'Sample data loaded' : 'Load sample data'}
            </Button>
            <Button variant='destructive' onClick={() => setConfirm(true)} disabled={!loaded || busy !== null}>
              <Trash2Icon /> {busy === 'delete' ? 'Deleting…' : 'Delete sample data'}
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete sample data?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes {samples?.map((b) => b.name).join(' and ') || 'the sample businesses'} and every contact,
              document, employee, and payslip inside them, including anything you added to them. Your own businesses
              aren&apos;t affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant='destructive' onClick={remove}>
              Delete sample data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
