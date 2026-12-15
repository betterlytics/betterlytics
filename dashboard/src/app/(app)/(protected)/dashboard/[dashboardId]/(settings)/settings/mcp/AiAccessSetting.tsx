'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { DestructiveActionDialog } from '@/components/dialogs';
import { PermissionGate } from '@/components/tooltip/PermissionGate';
import { updateDashboardSettingsAction } from '@/app/actions/dashboard/dashboardSettings.action';

interface AiAccessSettingProps {
  dashboardId: string;
  initialEnabled: boolean;
  // what loses access when it is turned off; only owners and admins, who can turn it off, get them
  access: { connections: number; tokens: number } | null;
  // some MCP tool can change dashboards, so turning it off stops changes too
  writable: boolean;
}

/** Turning it on saves at once; turning it off asks first, with what loses access. */
export function AiAccessSetting({ dashboardId, initialEnabled, access, writable }: AiAccessSettingProps) {
  const t = useTranslations('mcp.aiAccess');
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const save = (value: boolean) => {
    setEnabled(value);
    startTransition(async () => {
      try {
        await updateDashboardSettingsAction(dashboardId, { aiAccessEnabled: value });
        setIsConfirmOpen(false);
        toast.success(value ? t('toast.on') : t('toast.off'));
        // the access list says whether its connections can read the dashboard
        router.refresh();
      } catch {
        setEnabled(!value);
        toast.error(t('toast.error'));
      }
    });
  };

  return (
    <>
      <div className='flex items-center justify-between gap-4'>
        <p className='text-muted-foreground text-sm'>
          {enabled ? t('on') : writable ? 'Off: no agent or token can read or change this dashboard.' : t('off')}
        </p>
        <PermissionGate permission='canManageSettings'>
          {(disabled) => (
            <Switch
              id='ai-access'
              className='cursor-pointer'
              aria-label={t('title')}
              checked={enabled}
              disabled={isPending || disabled}
              onCheckedChange={(value) => (value ? save(true) : setIsConfirmOpen(true))}
            />
          )}
        </PermissionGate>
      </div>

      <DestructiveActionDialog
        open={isConfirmOpen}
        onOpenChange={(open) => !isPending && setIsConfirmOpen(open)}
        title={t('turnOffDialog.title')}
        description={t('turnOffDialog.description', {
          connections: access?.connections ?? 0,
          tokens: access?.tokens ?? 0,
        })}
        cancelLabel={t('turnOffDialog.cancel')}
        confirmLabel={t('turnOffDialog.confirm')}
        pendingLabel={t('turnOffDialog.pending')}
        onConfirm={() => save(false)}
        isPending={isPending}
      />
    </>
  );
}
