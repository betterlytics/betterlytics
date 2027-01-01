'use client';

import { useId, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CopyButton } from '@/components/CopyButton';
import { StatsApiEndpoint } from './StatsApiEndpoint';
import { createDashboardApiKeyAction } from '@/app/actions/dashboard/dashboardApiKey.action';
import {
  DEFAULT_MCP_TOKEN_LIFETIME,
  McpTokenLifetime,
  McpTokenLifetimeSchema,
} from '@/entities/dashboard/mcpToken.entities';

const MAX_KEY_NAME_LENGTH = 100;

interface CreateApiKeyDialogProps {
  dashboardId: string;
  endpointUrl: string;
  onClose: () => void;
}

export function CreateApiKeyDialog({ dashboardId, endpointUrl, onClose }: CreateApiKeyDialogProps) {
  const t = useTranslations('dashboard.settings.apiKeys.createDialog');
  const tToast = useTranslations('dashboard.settings.apiKeys.toast');
  const tLifetime = useTranslations('components.userSettings.aiAccess.tokens.createDialog.lifetime');
  const id = useId();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [lifetime, setLifetime] = useState<McpTokenLifetime>(DEFAULT_MCP_TOKEN_LIFETIME);
  const [plainKey, setPlainKey] = useState<string | null>(null);

  const canCreate = name.trim().length > 0;

  const handleCreate = () => {
    if (!canCreate) return;
    startTransition(async () => {
      try {
        const created = await createDashboardApiKeyAction(dashboardId, name.trim(), lifetime);
        setPlainKey(created.plainKey);
        toast.success(tToast('created'));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : tToast('createError'));
      }
    });
  };

  return (
    // The key is shown only once, so Esc, a click outside or the X can't close it; only Done does
    <Dialog open onOpenChange={(open) => !open && !isPending && !plainKey && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg' hideCloseButton={plainKey !== null}>
        {plainKey ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('createdTitle')}</DialogTitle>
              <DialogDescription>{t('createdNotice')}</DialogDescription>
            </DialogHeader>

            <div className='flex items-center gap-2'>
              <code className='bg-muted min-w-0 flex-1 rounded-md px-3 py-2 font-mono text-xs break-all select-all'>
                {plainKey}
              </code>
              <CopyButton
                text={plainKey}
                ariaLabel={t('copyKey')}
                copiedLabel={t('keyCopied')}
                className='text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 flex-none cursor-pointer items-center justify-center rounded-md transition-colors'
                iconClassName='size-4'
              />
            </div>

            <StatsApiEndpoint endpointUrl={endpointUrl} />

            <DialogFooter>
              <Button className='cursor-pointer' onClick={onClose}>
                {t('done')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
              <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>

            <fieldset className='min-w-0 space-y-4' disabled={isPending}>
              <div className='space-y-1.5'>
                <Label htmlFor={`${id}-name`}>{t('nameLabel')}</Label>
                <Input
                  id={`${id}-name`}
                  value={name}
                  maxLength={MAX_KEY_NAME_LENGTH}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && handleCreate()}
                  placeholder={t('namePlaceholder')}
                  autoComplete='off'
                />
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor={`${id}-lifetime`}>{t('expirationLabel')}</Label>
                <Select value={lifetime} onValueChange={(value) => setLifetime(value as McpTokenLifetime)}>
                  <SelectTrigger id={`${id}-lifetime`} className='w-full cursor-pointer sm:w-48'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {McpTokenLifetimeSchema.options.map((option) => (
                      <SelectItem key={option} value={option} className='cursor-pointer'>
                        {tLifetime(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </fieldset>

            <DialogFooter>
              <Button variant='outline' className='cursor-pointer' onClick={onClose} disabled={isPending}>
                {t('cancel')}
              </Button>
              <Button className='cursor-pointer' onClick={handleCreate} disabled={isPending || !canCreate}>
                {isPending ? t('creating') : t('create')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
