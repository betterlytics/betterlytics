'use client';

import { useState, useTransition } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DestructiveActionDialog } from '@/components/dialogs';
import { TokenExpiry } from '@/components/settings/TokenExpiry';
import { revokeDashboardApiKeyAction } from '@/app/actions/dashboard/dashboardApiKey.action';
import type { DashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import { useFormattedDate } from '@/hooks/use-formatted-date';

interface ApiKeyListProps {
  dashboardId: string;
  keys: DashboardApiKey[];
}

export function ApiKeyList({ dashboardId, keys }: ApiKeyListProps) {
  const t = useTranslations('dashboard.settings.apiKeys');
  const [isPending, startTransition] = useTransition();
  // kept after closing, so the dialog keeps its name while it fades out
  const [revoking, setRevoking] = useState<DashboardApiKey | null>(null);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);

  const handleRevoke = () => {
    if (!revoking) return;
    const { id, name } = revoking;
    startTransition(async () => {
      try {
        await revokeDashboardApiKeyAction(dashboardId, id);
        setIsRevokeOpen(false);
        toast.success(t('toast.revoked', { name }));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('toast.revokeError'));
      }
    });
  };

  if (keys.length === 0) {
    return <p className='text-muted-foreground px-1 py-2 text-sm'>{t('empty')}</p>;
  }

  return (
    <>
      <div className='divide-border divide-y rounded-md border'>
        {keys.map((key) => {
          const { creator } = key;
          const creatorName = !creator || creator.deletedAt ? t('deletedUser') : creator.name || creator.email;
          const lostAccess = creator !== null && creator.deletedAt === null && !creator.hasAccess;
          return (
            <div key={key.id} className='flex items-center gap-3 px-4 py-3'>
              <div className='min-w-0 flex-1'>
                <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
                  <p className='truncate text-sm font-medium' title={key.name}>
                    {key.name}
                  </p>
                  <code className='text-muted-foreground shrink-0 font-mono text-xs'>bla_…{key.lastFour}</code>
                </div>
                {lostAccess ? (
                  // Only the name part shortens, so a long name or email can't cut off the mark
                  <p className='text-muted-foreground flex text-xs whitespace-nowrap'>
                    {t.rich('creatorNoAccess', {
                      name: creatorName,
                      creator: (chunks) => <span className='truncate'>{chunks}</span>,
                    })}
                  </p>
                ) : (
                  <p className='text-muted-foreground truncate text-xs'>{t('creator', { name: creatorName })}</p>
                )}
                <ApiKeyDates apiKey={key} />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-8 shrink-0 cursor-pointer'
                    disabled={isPending}
                    aria-label={t('actions', { name: key.name })}
                  >
                    <MoreHorizontal className='size-4' />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end'>
                  <DropdownMenuItem
                    className='text-destructive focus:text-destructive cursor-pointer'
                    onClick={() => {
                      setRevoking(key);
                      setIsRevokeOpen(true);
                    }}
                  >
                    {t('revoke')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        })}
      </div>

      <DestructiveActionDialog
        open={isRevokeOpen}
        onOpenChange={setIsRevokeOpen}
        title={t('revokeDialog.title', { name: revoking?.name ?? '' })}
        description={t('revokeDialog.description')}
        cancelLabel={t('revokeDialog.cancel')}
        confirmLabel={t('revokeDialog.confirm')}
        onConfirm={handleRevoke}
        isPending={isPending}
      />
    </>
  );
}

const DATE_OPTIONS: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };

// Formats after mount, so a server in another time zone can't render a different day than the browser.
// The line keeps its height until then.
function ApiKeyDates({ apiKey }: { apiKey: DashboardApiKey }) {
  const t = useTranslations('dashboard.settings.apiKeys');
  const locale = useLocale();
  const config = { locales: locale, options: DATE_OPTIONS };
  const { formattedDate: created } = useFormattedDate(apiKey.createdAt, config);
  const { formattedDate: lastUsed } = useFormattedDate(apiKey.lastUsedAt ?? undefined, config);
  const { formattedDate: expires } = useFormattedDate(apiKey.expiresAt ?? undefined, config);
  const formatted = created !== null && lastUsed !== null && expires !== null;

  return (
    <p className='text-muted-foreground flex min-h-4 flex-wrap gap-x-3 text-xs'>
      {formatted && (
        <>
          <span>{t('created', { date: created })}</span>
          <span>{apiKey.lastUsedAt ? t('lastUsed', { date: lastUsed }) : t('neverUsed')}</span>
          <TokenExpiry expiresAt={apiKey.expiresAt} formattedDate={expires} t={t} />
        </>
      )}
    </p>
  );
}
