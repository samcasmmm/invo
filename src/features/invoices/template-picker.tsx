'use client';

import { TEMPLATE_IDS, TEMPLATES, type TemplateId } from '@/lib/billing/doc-types';
import { cn } from '@/lib/utils';

/** Segmented control for the visual template. Presentation only, so it works in any status. */
export function TemplatePicker({
  value,
  onChange,
  className,
}: {
  value: TemplateId;
  onChange: (t: TemplateId) => void;
  className?: string;
}) {
  return (
    <div role='radiogroup' aria-label='Template' className={cn('inline-flex items-center gap-2', className)}>
      <span className='text-sm text-muted-foreground'>Template</span>
      <div className='inline-flex rounded-md border bg-card p-0.5 shadow-card'>
        {TEMPLATE_IDS.map((t) => (
          <button
            key={t}
            type='button'
            role='radio'
            aria-checked={value === t}
            title={TEMPLATES[t].description}
            onClick={() => onChange(t)}
            className={cn(
              'rounded-[5px] px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30',
              value === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {TEMPLATES[t].label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Tiny wireframe previews used in the editor's options panel. */
export function TemplateCards({ value, onChange }: { value: TemplateId; onChange: (t: TemplateId) => void }) {
  return (
    <div role='radiogroup' aria-label='Template' className='grid grid-cols-3 gap-2'>
      {TEMPLATE_IDS.map((t) => (
        <button
          key={t}
          type='button'
          role='radio'
          aria-checked={value === t}
          onClick={() => onChange(t)}
          className={cn(
            'rounded-md border p-1.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30',
            value === t ? 'border-primary ring-1 ring-primary' : 'hover:border-input',
          )}
        >
          <Thumb t={t} />
          <span className={cn('mt-1.5 block text-xs font-medium', value === t ? 'text-primary' : 'text-muted-foreground')}>
            {TEMPLATES[t].label}
          </span>
        </button>
      ))}
    </div>
  );
}

function Thumb({ t }: { t: TemplateId }) {
  const bar = 'h-1 rounded-full bg-foreground/15';
  return (
    <div aria-hidden className='relative aspect-[3/4] overflow-hidden rounded-sm border bg-white p-1.5'>
      {t === 'modern' ? <div className='absolute inset-x-0 top-0 h-0.5 bg-primary' /> : null}
      {t === 'classic' ? (
        <div className='grid h-full grid-rows-[auto_auto_1fr] border border-foreground/40'>
          <div className='border-b border-foreground/40 p-1'>
            <div className={cn(bar, 'w-2/3')} />
          </div>
          <div className='grid grid-cols-2 border-b border-foreground/40'>
            <div className='border-r border-foreground/40 p-1'>
              <div className={cn(bar, 'w-3/4')} />
            </div>
            <div className='p-1' />
          </div>
          <div className='grid grid-cols-3'>
            <div className='border-r border-foreground/30' />
            <div className='border-r border-foreground/30' />
          </div>
        </div>
      ) : (
        <div className='space-y-1.5'>
          <div className='flex justify-between'>
            <div className={cn(bar, 'w-1/3')} />
            <div className={cn(bar, 'w-1/4', t === 'modern' && 'bg-foreground/30')} />
          </div>
          {t === 'modern' ? <div className='h-2 w-1/2 rounded-sm bg-foreground/25' /> : <div className='h-3' />}
          <div className={cn(bar, 'w-full')} />
          <div className={cn(bar, 'w-full')} />
          <div className={cn(bar, 'w-5/6')} />
          <div className='ml-auto h-1.5 w-1/3 rounded-full bg-foreground/30' />
        </div>
      )}
    </div>
  );
}
