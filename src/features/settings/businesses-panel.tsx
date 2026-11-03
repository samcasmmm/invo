'use client';

import { useState } from 'react';
import { ArchiveIcon, ArchiveRestoreIcon, CheckIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { AddBusinessDialog, BusinessAvatar } from '@/components/layout/business-switcher';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { setActiveBusiness, setBusinessArchived, useActiveBusiness, useBusinesses } from '@/lib/db/businesses';
import { errorMessage } from '@/lib/core/errors';
import { Card } from './settings-form';

export function BusinessesPanel() {
  const businesses = useBusinesses();
  const active = useActiveBusiness();
  const [adding, setAdding] = useState(false);

  async function act(fn: () => Promise<unknown>, success: string) {
    try {
      await fn();
      toast.success(success);
    } catch (err) {
      toast.error("That didn't work", { description: errorMessage(err) });
    }
  }

  return (
    <Card
      title='Your businesses'
      description='Each business is a separate workspace with its own contacts, numbering, and documents.'
    >
      {!businesses || active === undefined ? (
        <Skeleton className='h-24 w-full' />
      ) : (
        <div className='space-y-4'>
          <ul className='divide-y rounded-md border'>
            {businesses.map((b) => {
              const isActive = b.id === active?.id;
              return (
                <li key={b.id} className='flex flex-wrap items-center gap-3 px-3 py-2.5'>
                  <BusinessAvatar name={b.name || 'Business'} />
                  <div className='min-w-0 flex-1'>
                    <p className={b.archivedAt ? 'truncate text-muted-foreground line-through' : 'truncate font-medium'}>
                      {b.name || 'Untitled business'}
                      {b.seed ? <span className='ml-1.5 rounded bg-amber-100 px-1 py-px text-[10px] font-semibold text-amber-800'>Sample</span> : null}
                    </p>
                    {isActive ? <p className='text-xs text-primary'>Active, editing below</p> : null}
                  </div>
                  {isActive ? (
                    <CheckIcon className='size-4 text-primary' aria-label='Active' />
                  ) : b.archivedAt ? (
                    <Button
                      variant='ghost'
                      size='sm'
                      onClick={() => act(() => setBusinessArchived(b.id, false), `Restored ${b.name}`)}
                    >
                      <ArchiveRestoreIcon /> Restore
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant='outline'
                        size='sm'
                        onClick={() => act(() => setActiveBusiness(b.id), `Switched to ${b.name || 'business'}`)}
                      >
                        Switch to
                      </Button>
                      <Button
                        variant='ghost'
                        size='sm'
                        className='text-muted-foreground'
                        onClick={() => act(() => setBusinessArchived(b.id, true), `Archived ${b.name}`)}
                      >
                        <ArchiveIcon /> Archive
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <Button variant='outline' onClick={() => setAdding(true)}>
            <PlusIcon /> Add a business
          </Button>
        </div>
      )}
      <AddBusinessDialog open={adding} onOpenChange={setAdding} />
    </Card>
  );
}
