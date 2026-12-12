'use client';

import type { ReactNode } from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { ChevronDown } from 'lucide-react';
import { VOLUME_STOPS } from '@/lib/billing/catalog';
import { cn } from '@/lib/utils';
import { formatEventCount } from '@/utils/pricing';
import { EventCountFlow } from '@/components/pricing/EventCountFlow';
import { useLocale, useTranslations } from 'next-intl';

interface PricingSliderProps {
  currentVolume: number;
  selectedRangeIndex: number;
  onSelectIndex: (index: number) => void;
  suggestedRangeIndex?: number;
  aside?: ReactNode;
  className?: string;
}

export function PricingSlider({
  currentVolume,
  selectedRangeIndex,
  onSelectIndex,
  suggestedRangeIndex,
  aside,
  className = '',
}: PricingSliderProps) {
  const t = useTranslations('pricingSlider');
  const locale = useLocale();

  const lastIndex = VOLUME_STOPS.length - 1;
  const suggestedLeft =
    suggestedRangeIndex === undefined
      ? undefined
      : `calc(0.625rem + (100% - 1.25rem) * ${suggestedRangeIndex / lastIndex})`; // This is to match the slider calculation

  return (
    <div className={className}>
      <div
        className={cn(
          'mb-3 flex',
          aside ? 'flex-wrap items-center justify-between gap-x-6 gap-y-2' : 'justify-center',
        )}
      >
        <div className='flex items-baseline gap-2'>
          <EventCountFlow className='text-2xl font-semibold tabular-nums' value={currentVolume} />
          <span className='text-muted-foreground text-sm'>{t('monthlyEvents')}</span>
        </div>
        {aside}
      </div>

      {suggestedRangeIndex !== undefined && (
        <div className='relative -mb-1.5 h-7 w-full'>
          <div
            className='text-muted-foreground absolute bottom-0 flex -translate-x-1/2 flex-col items-center text-sm leading-tight'
            style={{ left: suggestedLeft }}
          >
            <span className='whitespace-nowrap'>{t('suggested')}</span>
            <ChevronDown
              className={cn('h-3.5 w-3.5', suggestedRangeIndex === selectedRangeIndex && 'invisible')}
            />
          </div>
        </div>
      )}

      <SliderPrimitive.Root
        value={[selectedRangeIndex]}
        onValueChange={([v]) => onSelectIndex(v)}
        min={0}
        max={lastIndex}
        step={1}
        className='relative flex h-5 w-full cursor-pointer touch-none items-center select-none'
      >
        <SliderPrimitive.Track className='bg-muted relative h-2 w-full grow overflow-hidden rounded-full'>
          <SliderPrimitive.Range className='bg-primary absolute h-full' />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className='border-background bg-primary block h-5 w-5 cursor-pointer rounded-full border-[3px] shadow-[0_0_0_1px_color-mix(in_oklab,var(--primary)_25%,transparent),0_2px_6px_rgba(0,0,0,0.15)] transition-[transform,box-shadow] duration-150 ease-out hover:scale-110 focus-visible:shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_30%,transparent),0_2px_6px_rgba(0,0,0,0.15)] focus-visible:outline-none active:scale-105' />
      </SliderPrimitive.Root>

      <div className='relative mt-3 h-4 w-full'>
        {VOLUME_STOPS.map((stop, index) => {
          const isActive = stop === currentVolume;
          const label = formatEventCount(stop, locale);
          return (
            <button
              key={stop}
              type='button'
              onClick={() => onSelectIndex(index)}
              className={cn(
                'absolute -translate-x-1/2 cursor-pointer rounded text-[10px] tabular-nums transition-colors sm:text-xs',
                isActive ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground',
              )}
              style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${index / lastIndex})` }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
