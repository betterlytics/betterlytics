'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BILLING_INTERVALS, type BillingInterval } from '@/lib/billing/catalog';

interface BillingIntervalToggleProps {
  value: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}

function isBillingInterval(value: string): value is BillingInterval {
  return (BILLING_INTERVALS as readonly string[]).includes(value);
}

export function BillingIntervalToggle({ value, onChange }: BillingIntervalToggleProps) {
  const t = useTranslations('pricingCards.billingInterval');
  return (
    <Tabs value={value} onValueChange={(next) => isBillingInterval(next) && onChange(next)}>
      <TabsList aria-label={t('label')}>
        <TabsTrigger value='month' className='cursor-pointer px-3'>
          {t('month')}
        </TabsTrigger>
        <TabsTrigger value='year' className='cursor-pointer px-3'>
          {t('year')}
          <span className='bg-primary/15 text-primary dark:bg-primary/35 dark:text-primary-foreground rounded px-1.5 text-xs leading-[18px] font-medium'>
            {t('yearlySaving')}
          </span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
