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
import { revokeDashboardApiKeyAction } from '@/app/actions/dashboard/dashboardApiKey.action';
import type { DashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import { formatLocalDateTime } from '@/utils/dateFormatters';
import { TokenExpiry } from '@/app/(app)/(protected)/dashboard/[dashboardId]/(settings)/settings/mcp/McpAccessList';

interface ApiKeyListProps {
  dashboardId: string;
  keys: DashboardApiKey[];
}

export function ApiKeyList({ dashboardId, keys }: ApiKeyListProps) {
  const t = useTranslations('dashboard.settings.apiKeys');
  const tAccess = useTranslations('mcp.access');
  const locale = useLocale();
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

  const formatDate = (date: Date) =>
    formatLocalDateTime(date, locale, { year: 'numeric', month: 'short', day: 'numeric' }) ?? '';

  if (keys.length === 0) {
    return <p className='text-muted-foreground px-1 py-2 text-sm'>{t('empty')}</p>;
  }

  return (
    <>
      <div className='divide-border divide-y rounded-md border'>
        {keys.map((key) => {
          const creator =
            !key.creator || key.creator.deletedAt ? t('deletedUser') : key.creator.name || key.creator.email;
          return (
            <div key={key.id} className='flex items-center gap-3 px-4 py-3'>
              <div className='min-w-0 flex-1'>
                <div className='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
                  <p className='truncate text-sm font-medium' title={key.name}>
                    {key.name}
                  </p>
                  <code className='text-muted-foreground shrink-0 font-mono text-xs'>bla_…{key.lastFour}</code>
                </div>
                <p className='text-muted-foreground truncate text-xs'>{t('creator', { name: creator })}</p>
                <p className='text-muted-foreground flex flex-wrap gap-x-3 text-xs'>
                  <span>{tAccess('created', { date: formatDate(key.createdAt) })}</span>
                  <span>
                    {key.lastUsedAt
                      ? tAccess('lastUsed', { date: formatDate(key.lastUsedAt) })
                      : tAccess('neverUsed')}
                  </span>
                  <TokenExpiry expiresAt={key.expiresAt} formatDate={formatDate} />
                </p>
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
