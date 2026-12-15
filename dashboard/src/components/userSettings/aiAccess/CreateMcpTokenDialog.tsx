'use client';

import { useId, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ChevronDown, ShieldAlert } from 'lucide-react';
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
import { Checkbox } from '@/components/ui-extended/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CopyButton } from '@/components/CopyButton';
import ExternalLink from '@/components/ExternalLink';
import DashboardGrantPickerList from '@/components/userSettings/aiAccess/DashboardGrantPickerList';
import { createPersonalMcpTokenAction } from '@/app/actions/account/mcpTokens.action';
import { useDashboardGrantPicker } from '@/hooks/use-dashboard-grant-picker';
import { usePublicEnvironmentVariablesContext } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import {
  DEFAULT_MCP_TOKEN_LIFETIME,
  McpTokenLifetime,
  McpTokenLifetimeSchema,
} from '@/entities/dashboard/mcpToken.entities';
import type { PersonalMcpTokensOverview } from '@/services/dashboard/mcpToken.service';
import {
  groupWriteScopes,
  MCP_WRITE_SCOPE_DEFINITIONS,
  MCP_WRITE_SCOPE_GROUPS,
  type McpWriteScope,
  type McpWriteScopeGroup,
} from '@/mcp/auth/scopes';
import { MCP_SETUP_DOCS_URL } from '@/constants/mcp';
import { cn } from '@/lib/utils';

const MAX_TOKEN_NAME_LENGTH = 100;
const COPY_BUTTON_CLASSES =
  'text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 flex-none cursor-pointer items-center justify-center rounded-md transition-colors';

interface CreateMcpTokenDialogProps {
  dashboards: PersonalMcpTokensOverview['dashboards'];
  offeredWriteScopes: PersonalMcpTokensOverview['offeredWriteScopes'];
  onCreated: () => Promise<unknown>;
  onClose: () => void;
  onCloseDialog: () => void;
}

export default function CreateMcpTokenDialog({
  dashboards,
  offeredWriteScopes,
  onCreated,
  onClose,
  onCloseDialog,
}: CreateMcpTokenDialogProps) {
  const t = useTranslations('components.userSettings.aiAccess.tokens.createDialog');
  const tAccess = useTranslations('components.userSettings.aiAccess');
  const tToast = useTranslations('components.userSettings.aiAccess.tokens.toast');
  const tDialog = useTranslations('components.userSettings.dialog');
  const { PUBLIC_BASE_URL } = usePublicEnvironmentVariablesContext();
  const id = useId();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<McpWriteScope[]>([]);
  const [lifetime, setLifetime] = useState<McpTokenLifetime>(DEFAULT_MCP_TOKEN_LIFETIME);
  const [plainToken, setPlainToken] = useState<string | null>(null);
  const picker = useDashboardGrantPicker(dashboards, { allDashboards: false, dashboardIds: [] });

  const endpointUrl = `${PUBLIC_BASE_URL}/api/mcp`;
  const canCreate = name.trim().length > 0 && picker.picked.size > 0;
  // the translated copy says read-only, which holds until some tool writes; the English below is translated later
  const writable = offeredWriteScopes.length > 0;

  const toggleScopes = (toggled: McpWriteScope[], on: boolean) =>
    setScopes((current) => [...current.filter((picked) => !toggled.includes(picked)), ...(on ? toggled : [])]);

  const handleCreate = () => {
    if (!canCreate) return;
    startTransition(async () => {
      const result = await createPersonalMcpTokenAction(name.trim(), [...picker.picked], scopes, lifetime);
      if (result.success) {
        setPlainToken(result.data.plainToken);
        await onCreated();
        toast.success(tToast('created', { name: result.data.name }));
      } else {
        toast.error(result.error.message || tDialog('toast.error'));
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
        {plainToken ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('createdTitle')}</DialogTitle>
              <DialogDescription>{t('createdNotice')}</DialogDescription>
            </DialogHeader>

            <div className='space-y-4'>
              <div className='flex items-center gap-2'>
                <code className='bg-muted min-w-0 flex-1 rounded-md px-3 py-2 font-mono text-xs break-all select-all'>
                  {plainToken}
                </code>
                <CopyButton
                  text={plainToken}
                  ariaLabel={t('copyToken')}
                  copiedLabel={t('tokenCopied')}
                  className={COPY_BUTTON_CLASSES}
                  iconClassName='size-4'
                />
              </div>

              <div className='space-y-1.5'>
                <Label className='text-muted-foreground'>{t('endpointLabel')}</Label>
                <div className='flex items-center gap-2'>
                  <p className='bg-background min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-xs break-all select-all'>
                    {endpointUrl}
                  </p>
                  <CopyButton
                    text={endpointUrl}
                    ariaLabel={t('copyEndpoint')}
                    copiedLabel={t('endpointCopied')}
                    className={COPY_BUTTON_CLASSES}
                    iconClassName='size-4'
                  />
                </div>
              </div>

              <p className='text-muted-foreground text-xs'>
                {t.rich('endpointHint', {
                  link: (chunks) => (
                    <ExternalLink
                      href={MCP_SETUP_DOCS_URL}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-primary underline underline-offset-2'
                    >
                      {chunks}
                    </ExternalLink>
                  ),
                })}
              </p>
            </div>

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
              <DialogDescription>
                {writable ? 'Pick the dashboards the token can use. You can change them later.' : t('description')}
              </DialogDescription>
            </DialogHeader>

            <fieldset className='min-w-0 space-y-4' disabled={isPending}>
              <div className='space-y-1.5'>
                <Label htmlFor={`${id}-name`}>{t('nameLabel')}</Label>
                <Input
                  id={`${id}-name`}
                  value={name}
                  maxLength={MAX_TOKEN_NAME_LENGTH}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('namePlaceholder')}
                  autoComplete='off'
                />
              </div>

              <div className='space-y-1.5'>
                <p className='text-sm font-medium'>{t('dashboardsLabel')}</p>
                <DashboardGrantPickerList picker={picker} onCloseDialog={onCloseDialog} />
              </div>

              {writable && (
                <div className='space-y-1.5'>
                  <p className='text-sm font-medium'>{tAccess('details.permissions')}</p>
                  <div className='rounded-md border py-1'>
                    <label className='flex items-start gap-3 px-3 py-2 text-sm'>
                      <Checkbox className='mt-0.5' checked disabled />
                      <span className='min-w-0 flex-1'>
                        <span className='block'>{tAccess('scopes.readAnalytics')}</span>
                        <span className='text-muted-foreground block text-xs'>
                          Traffic, events, funnels and errors on the dashboards you pick.
                        </span>
                      </span>
                    </label>
                    {groupWriteScopes(offeredWriteScopes).map((entry) =>
                      entry.kind === 'scope' ? (
                        <ScopeRow
                          key={entry.scope}
                          scope={entry.scope}
                          ticked={scopes.includes(entry.scope)}
                          onTick={(on) => toggleScopes([entry.scope], on)}
                        />
                      ) : (
                        <ScopeGroup
                          key={entry.group}
                          group={entry.group}
                          scopes={entry.scopes}
                          ticked={scopes}
                          onTick={toggleScopes}
                        />
                      ),
                    )}
                  </div>
                </div>
              )}

              <div className='space-y-1.5'>
                <Label htmlFor={`${id}-lifetime`}>{t('expirationLabel')}</Label>
                <Select value={lifetime} onValueChange={(value) => setLifetime(value as McpTokenLifetime)}>
                  <SelectTrigger id={`${id}-lifetime`} className='w-full cursor-pointer sm:w-48'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {McpTokenLifetimeSchema.options.map((option) => (
                      <SelectItem key={option} value={option} className='cursor-pointer'>
                        {t(`lifetime.${option}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className='flex gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm'>
                <ShieldAlert className='mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-500' />
                <div className='space-y-1'>
                  <p>
                    {writable
                      ? "This token acts as you, with your role on each picked dashboard, for as long as you're a member. Don't share it."
                      : t('actsAsYou')}
                  </p>
                  {!writable && <p className='text-muted-foreground'>{t('readOnly')}</p>}
                </div>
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

function ScopeRow({
  scope,
  ticked,
  onTick,
}: {
  scope: McpWriteScope;
  ticked: boolean;
  onTick: (on: boolean) => void;
}) {
  return (
    <label className='hover:bg-accent/50 flex cursor-pointer items-start gap-3 px-3 py-2 text-sm'>
      <Checkbox className='mt-0.5' checked={ticked} onCheckedChange={(on) => onTick(on === true)} />
      <span className='min-w-0 flex-1'>
        <span className='block'>{MCP_WRITE_SCOPE_DEFINITIONS[scope].label}</span>
        <span className='text-muted-foreground block text-xs'>
          {MCP_WRITE_SCOPE_DEFINITIONS[scope].description}
        </span>
      </span>
    </label>
  );
}

function ScopeGroup({
  group,
  scopes,
  ticked,
  onTick,
}: {
  group: McpWriteScopeGroup;
  scopes: McpWriteScope[];
  ticked: McpWriteScope[];
  onTick: (scopes: McpWriteScope[], on: boolean) => void;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const { label, description } = MCP_WRITE_SCOPE_GROUPS[group];
  const count = scopes.filter((scope) => ticked.includes(scope)).length;

  return (
    <>
      <div className='hover:bg-accent/50 flex items-start gap-3 px-3 py-2 text-sm'>
        <Checkbox
          className='mt-0.5'
          checked={count === 0 ? false : count === scopes.length ? true : 'indeterminate'}
          onCheckedChange={(on) => onTick(scopes, on === true)}
          aria-label={label}
        />
        <button
          type='button'
          className='focus-visible:ring-ring/50 -my-2 -mr-3 flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-3 text-left outline-none focus-visible:ring-[3px]'
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
        >
          <span className='min-w-0 flex-1'>
            <span className='block'>{label}</span>
            <span className='text-muted-foreground block text-xs'>{description}</span>
          </span>
          {count > 0 && (
            <span className='text-muted-foreground text-xs whitespace-nowrap tabular-nums'>
              {count} of {scopes.length}
            </span>
          )}
          <ChevronDown
            aria-hidden
            className={cn('text-muted-foreground size-4 shrink-0 transition-transform', open && 'rotate-180')}
          />
        </button>
      </div>
      <div id={listId} className='pl-7' hidden={!open}>
        {scopes.map((scope) => (
          <ScopeRow
            key={scope}
            scope={scope}
            ticked={ticked.includes(scope)}
            onTick={(on) => onTick([scope], on)}
          />
        ))}
      </div>
    </>
  );
}
