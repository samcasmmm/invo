'use client';

import { PlusIcon, XIcon } from 'lucide-react';
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldArrayPath,
  type FieldValues,
  type Path,
  type UseFormRegister,
} from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { newId } from '@/lib/db/db';
import { formatMoney } from '@/lib/core/money';
import { cn } from '@/lib/utils';
import { looseComponents, type ComponentValues } from './schema';

type WithComponents = FieldValues & { earnings: ComponentValues[]; deductions: ComponentValues[] };

/** Editable list of pay components (label + monthly amount) for earnings or deductions. */
export function ComponentRows<T extends WithComponents>({
  control,
  register,
  name,
  title,
  currency,
  errors,
  suggestions = [],
  className,
}: {
  control: Control<T>;
  register: UseFormRegister<T>;
  name: 'earnings' | 'deductions';
  title: string;
  currency: string;
  errors?: { label?: { message?: string }; amount?: { message?: string } }[];
  suggestions?: string[];
  className?: string;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: name as FieldArrayPath<T>, keyName: '_key' });
  const values = useWatch({ control, name: name as Path<T> }) as Partial<ComponentValues>[] | undefined;
  const total = looseComponents(values).reduce((a, c) => a + c.amount, 0);
  const used = new Set((values ?? []).map((v) => v.label?.trim().toLowerCase()));
  const unusedSuggestions = suggestions.filter((s) => !used.has(s.toLowerCase()));

  return (
    <div className={cn('space-y-2', className)}>
      <div className='flex items-baseline justify-between'>
        <h3 className='text-sm font-semibold'>{title}</h3>
        <span className='text-sm font-medium tabular-nums'>{formatMoney(total, currency)}</span>
      </div>
      {fields.length === 0 ? <p className='text-sm text-muted-foreground'>None yet.</p> : null}
      <ul className='space-y-2'>
        {fields.map((f, i) => {
          const e = errors?.[i];
          return (
            <li key={f._key}>
              <div className='flex gap-2'>
                <Input
                  aria-label={`${title} ${i + 1} name`}
                  placeholder='e.g. Basic'
                  aria-invalid={!!e?.label}
                  className='min-w-0 flex-1'
                  {...register(`${name}.${i}.label` as Path<T>)}
                />
                <Input
                  aria-label={`${title} ${i + 1} amount`}
                  inputMode='decimal'
                  placeholder='0.00'
                  aria-invalid={!!e?.amount}
                  className='w-32 text-right tabular-nums'
                  {...register(`${name}.${i}.amount` as Path<T>)}
                />
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  aria-label={`Remove ${title.toLowerCase()} ${i + 1}`}
                  className='text-muted-foreground'
                  onClick={() => remove(i)}
                >
                  <XIcon />
                </Button>
              </div>
              {e?.label || e?.amount ? (
                <p className='mt-1 text-xs text-destructive'>{e.label?.message ?? e.amount?.message}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className='flex flex-wrap gap-1.5'>
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() => append({ id: newId(), label: '', amount: '' } as never)}
        >
          <PlusIcon /> Add line
        </Button>
        {unusedSuggestions.slice(0, 4).map((s) => (
          <button
            key={s}
            type='button'
            onClick={() => append({ id: newId(), label: s, amount: '' } as never)}
            className='rounded-md border border-dashed px-2 py-1 text-xs text-muted-foreground hover:border-input hover:text-foreground'
          >
            + {s}
          </button>
        ))}
      </div>
    </div>
  );
}
