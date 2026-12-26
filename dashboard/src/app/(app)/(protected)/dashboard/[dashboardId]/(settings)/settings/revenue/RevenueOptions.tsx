'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { updateDashboardSettingsAction } from '@/app/actions/dashboard/dashboardSettings.action';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { DashboardSettingsUpdate } from '@/entities/dashboard/dashboardSettings.entities';
import type { RevenueSettingsView } from '@/entities/payments/paymentSettings.entities';
import { useDashboardId } from '@/hooks/use-dashboard-id';

export function RevenueOptions({ view }: { view: RevenueSettingsView }) {
  const t = useTranslations('revenue.settings.options');
  const locale = useLocale();
  const router = useRouter();
  const dashboardId = useDashboardId();
  const [isPending, startTransition] = useTransition();
  // What was picked, until the page has it
  const [picked, setPicked] = useState<DashboardSettingsUpdate>({});

  const currency = picked.revenueCurrency ?? view.currency;
  const visibleToMembers = picked.revenueVisibleToMembers ?? view.visibleToMembers;
  const nameOfCurrency = useMemo(() => new Intl.DisplayNames(locale, { type: 'currency' }), [locale]);

  const save = (update: DashboardSettingsUpdate) => {
    setPicked({ ...picked, ...update });
    startTransition(async () => {
      try {
        await updateDashboardSettingsAction(dashboardId, update);
        toast.success(t('saved'));
        router.refresh();
      } catch {
        setPicked({});
        toast.error(t('error'));
      }
    });
  };

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap'>
        <div className='max-w-md'>
          <p id='revenue-currency' className='text-sm font-medium'>
            {t('currency')}
          </p>
          <p className='text-muted-foreground text-xs'>{t('currencyHint')}</p>
        </div>
        <Select
          value={currency ?? undefined}
          disabled={isPending || currency === null}
          onValueChange={(value) => save({ revenueCurrency: value })}
        >
          <SelectTrigger className='w-56 shrink-0 cursor-pointer' aria-labelledby='revenue-currency'>
            <SelectValue placeholder={t('currencyPending')} />
          </SelectTrigger>
          <SelectContent>
            {view.currencies.map((code) => (
              <SelectItem key={code} value={code} className='cursor-pointer'>
                {code} · {nameOfCurrency.of(code)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className='flex items-center justify-between gap-4'>
        <div className='max-w-md'>
          <p id='revenue-members' className='text-sm font-medium'>
            {t('members')}
          </p>
          <p className='text-muted-foreground text-xs'>{t(visibleToMembers ? 'membersOn' : 'membersOff')}</p>
        </div>
        <Switch
          className='cursor-pointer'
          aria-labelledby='revenue-members'
          checked={visibleToMembers}
          disabled={isPending}
          onCheckedChange={(value) => save({ revenueVisibleToMembers: value })}
        />
      </div>
    </div>
  );
}
