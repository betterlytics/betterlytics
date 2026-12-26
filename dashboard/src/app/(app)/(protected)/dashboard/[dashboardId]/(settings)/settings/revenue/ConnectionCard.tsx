'use client';

import { CreditCard, MoreVertical, Plus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { importStateOf } from '@/entities/payments/paymentConnection.entities';
import type { ConnectionMatching, PaymentConnectionView } from '@/entities/payments/paymentSettings.entities';
import { cn } from '@/lib/utils';
import { formatLocalDateTime } from '@/utils/dateFormatters';
import { formatPercentage, formatTimeFromNow } from '@/utils/formatters';

type ConnectionCardProps = {
  connection: PaymentConnectionView;
  name: string;
  /** The plan no longer includes revenue. */
  isPaused: boolean;
  matching?: ConnectionMatching;
  onReplaceKey: () => void;
  onChooseProducts: () => void;
  onDisconnect: () => void;
};

export function ConnectionCard({
  connection,
  name,
  isPaused,
  matching,
  onReplaceKey,
  onChooseProducts,
  onDisconnect,
}: ConnectionCardProps) {
  const t = useTranslations('revenue.settings');
  const isBroken = connection.status === 'needs_attention';

  return (
    <div className='space-y-3 py-3 first:pt-0 last:pb-0'>
      <div className='flex items-start gap-3'>
        <CreditCard className='text-muted-foreground mt-0.5 size-5 shrink-0' aria-hidden />
        <div className='min-w-0 flex-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='text-sm font-semibold'>{name}</span>
            <StatusBadge status={isPaused ? 'paused' : isBroken ? 'needsAttention' : 'connected'} />
            {connection.mode === 'test' && <StatusBadge status='test' />}
          </div>
          <ConnectionStatus connection={connection} name={name} isPaused={isPaused} />
          {isBroken && !isPaused && (
            <Button size='sm' className='mt-2 cursor-pointer' onClick={onReplaceKey}>
              {t('actions.replaceKey')}
            </Button>
          )}
          {connection.productIds.length > 0 && (
            <p className='text-muted-foreground text-xs'>
              {t('products.some', { count: connection.productIds.length })}
            </p>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant='ghost'
              size='icon'
              className='size-8 shrink-0 cursor-pointer'
              aria-label={t('actions.more', { name })}
            >
              <MoreVertical className='size-4' />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {!isPaused && (
              <>
                <DropdownMenuItem className='cursor-pointer' onClick={onReplaceKey}>
                  {t('actions.replaceKey')}
                </DropdownMenuItem>
                <DropdownMenuItem className='cursor-pointer' onClick={onChooseProducts}>
                  {t('actions.chooseProducts')}
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem
              className='text-destructive focus:text-destructive cursor-pointer'
              onClick={onDisconnect}
            >
              {t('actions.disconnect')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {matching && !isPaused && <Matching matching={matching} />}
    </div>
  );
}

const STATUS_COLORS = {
  connected:
    'border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-400',
  needsAttention:
    'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400',
  test: 'text-muted-foreground',
  paused: 'text-muted-foreground',
};

function StatusBadge({ status }: { status: keyof typeof STATUS_COLORS }) {
  const t = useTranslations('revenue.settings.status');
  return (
    <Badge variant='outline' className={cn('rounded-full px-2 py-0 text-[10px]', STATUS_COLORS[status])}>
      {t(status)}
    </Badge>
  );
}

function ConnectionStatus({
  connection,
  name,
  isPaused,
}: Pick<ConnectionCardProps, 'connection' | 'name' | 'isPaused'>) {
  const t = useTranslations('revenue.settings');
  const locale = useLocale();
  const { problem, missingPermissions, importedUntil } = connection;
  const importState = importStateOf(connection);
  const importedUntilDate = (options: Intl.DateTimeFormatOptions) =>
    formatLocalDateTime(importedUntil, locale, options) ?? '';

  if (isPaused) return <p className='text-muted-foreground text-xs'>{t('paused')}</p>;
  if (importState === 'needs_attention') {
    return (
      <p className='text-xs text-amber-700 dark:text-amber-400'>
        {problem === 'missing_permission' && missingPermissions.length > 0
          ? t('problems.missing_permission', { permissions: missingPermissions.join(', '), name })
          : t('problems.key_stopped', { name })}
      </p>
    );
  }
  if (importState === 'delayed') {
    return (
      <p className='text-xs text-amber-700 dark:text-amber-400' suppressHydrationWarning>
        {t('delayed', { date: importedUntilDate({ dateStyle: 'medium', timeStyle: 'short' }) })}
      </p>
    );
  }
  return (
    // The time of rendering differs between server and browser
    <p className='text-muted-foreground text-xs' suppressHydrationWarning>
      {importState === 'importing'
        ? t('importing', { date: importedUntilDate({ dateStyle: 'medium' }) })
        : t('updated', { time: formatTimeFromNow(importedUntil, locale) })}
    </p>
  );
}

/** How well the checkout code works, and what to do about the rest. */
function Matching({ matching }: { matching: ConnectionMatching }) {
  const t = useTranslations('revenue.settings.matching');
  const locale = useLocale();
  const { matched, no_reference, unknown_reference, before_setup } = matching;
  const total = matched + no_reference + unknown_reference;
  const reasons = [
    ...(no_reference > 0 ? [t('noReference', { count: no_reference })] : []),
    ...(unknown_reference > 0 ? [t('unknownReference', { count: unknown_reference })] : []),
    ...(before_setup > 0 ? [t('beforeSetup', { count: before_setup })] : []),
  ];

  return (
    <div className='bg-muted/40 ml-8 space-y-2 rounded-md p-3 text-xs'>
      <p className='text-muted-foreground'>{t('period')}</p>
      {total > 0 && (
        <>
          <p className='font-medium'>
            {t('share', { matched, total, share: formatPercentage(Math.floor((100 * matched) / total), locale) })}
          </p>
          <Progress value={(100 * matched) / total} color='var(--primary)' className='h-1.5' aria-hidden />
        </>
      )}
      <ul className='text-muted-foreground space-y-1'>
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </div>
  );
}

type AvailableProviderProps = {
  name: string;
  /** Connected with a test key so far. */
  isTesting: boolean;
  onConnect: () => void;
};

export function AvailableProvider({ name, isTesting, onConnect }: AvailableProviderProps) {
  const t = useTranslations('revenue.settings');
  return (
    <div className='flex items-center gap-3 py-3 first:pt-0 last:pb-0'>
      <CreditCard className='text-muted-foreground size-5 shrink-0' aria-hidden />
      <div className='min-w-0 flex-1'>
        <span className='text-sm font-semibold'>{name}</span>
        {isTesting && <p className='text-muted-foreground text-xs'>{t('goLive')}</p>}
      </div>
      <Button
        size='sm'
        className='cursor-pointer'
        aria-label={t('keyDialog.connectTitle', { name })}
        onClick={onConnect}
      >
        <Plus className='size-3.5' />
        {t('actions.connect')}
      </Button>
    </div>
  );
}
