'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { trpc } from '@/trpc/client';
import { useBAQueryParams } from '@/trpc/hooks';
import { useDashboardId } from '@/hooks/use-dashboard-id';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { SettingToggle } from '@/components/inputs/SettingToggle';
import ExternalLink from '@/components/ExternalLink';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createHeatmapCaptureLinkAction } from '@/app/actions/analytics/heatmapCaptures.actions';
import { HEATMAP_CAPTURE_LINK_TTL_MS } from '@/entities/analytics/heatmapCaptures.entities';
import type { HeatmapDevice } from '@/entities/analytics/clickHeatmap.entities';
import { isUrlOnDomain } from '@/utils/domainValidation';
import {
  captureUrl,
  captureWindowFeatures,
  resolveCaptureAddress,
  wildcardIndex,
  type CaptureAddressError,
} from './captureTarget';

const POLL_MS = 3000;
const DOCS_URL = 'https://betterlytics.io/docs/dashboard/heatmaps';

/**
 * The address and origin the dialog suggests. The panel runs it and hands it to the dialog, so the
 * address is filled in when the dialog opens, also right after a new period. A capture of any page
 * sharing the wildcards can change it, so capturing and deleting invalidate it on every page.
 */
export function useCaptureOrigin(pagePath: string, enabled: boolean) {
  const { input, options } = useBAQueryParams();
  return trpc.clickHeatmap.captureOrigin.useQuery({ ...input, url: pagePath }, { ...options, enabled });
}

// A wildcard left in the address is selected, so typing or pasting its value replaces it
function selectWildcard(field: HTMLInputElement) {
  const index = wildcardIndex(field.value);
  if (index === -1) field.setSelectionRange(field.value.length, field.value.length);
  else field.setSelectionRange(index, index + 1);
}

type CaptureDialogProps = {
  onClose: () => void;
  pagePath: string;
  device: HeatmapDevice;
  originQuery: ReturnType<typeof useCaptureOrigin>;
  onCaptured: (captureId: string) => void;
};

/** Mounted while open, so every capture starts from fresh inputs */
export function CaptureDialog({ onClose, pagePath, device, originQuery, onCaptured }: CaptureDialogProps) {
  const t = useTranslations('components.heatmaps.capture');
  const tDevices = useTranslations('components.heatmaps.devices');
  const dashboardId = useDashboardId();
  const utils = trpc.useUtils();
  const addressRef = useRef<HTMLInputElement>(null);

  // Null until edited, so the suggested address can still arrive after the dialog opens
  const [editedAddress, setEditedAddress] = useState<string | null>(null);
  const [hideText, setHideText] = useState(false);
  const [error, setError] = useState<CaptureAddressError | null>(null);
  // When the link was made: the history can be stale or hold another editor's newer capture
  const [waitingSince, setWaitingSince] = useState<number | null>(null);
  // The address the window opened, capture link included, to open again while the link lasts
  const [openedUrl, setOpenedUrl] = useState<string | null>(null);

  const focusAddress = (event: Event) => {
    const field = addressRef.current;
    if (!field) return;
    event.preventDefault();
    field.focus();
    selectWildcard(field);
  };

  const origin = originQuery.data?.origin;
  const suggestedAddress = originQuery.data?.address ?? null;
  const loadingAddress = editedAddress === null && suggestedAddress === null && originQuery.isPending;
  const address = editedAddress ?? suggestedAddress ?? (loadingAddress ? '' : pagePath);
  const target = resolveCaptureAddress(address, origin);

  // The suggested address can arrive after the dialog opened
  useEffect(() => {
    const field = addressRef.current;
    if (field && editedAddress === null && document.activeElement === field) selectWildcard(field);
  }, [suggestedAddress, editedAddress]);

  // The capture arrives from the other window; the list is polled until it shows up
  const capturesQuery = trpc.heatmapCaptures.list.useQuery(
    { dashboardId, path: pagePath },
    { enabled: waitingSince !== null, refetchInterval: POLL_MS },
  );
  const arrived = useMemo(
    () =>
      waitingSince === null
        ? undefined
        : capturesQuery.data?.find(
            (capture) => capture.device === device && new Date(capture.createdAt).getTime() >= waitingSince,
          ),
    [capturesQuery.data, waitingSince, device],
  );

  useEffect(() => {
    if (!arrived) return;
    toast.success(t('captured'));
    void utils.clickHeatmap.captureOrigin.invalidate();
    void utils.heatmapCaptures.capturedPages.invalidate();
    onCaptured(arrived.id);
    onClose();
  }, [arrived, onCaptured, onClose, t, utils]);

  useEffect(() => {
    if (waitingSince === null) return;
    const timer = setTimeout(() => setWaitingSince(null), HEATMAP_CAPTURE_LINK_TTL_MS);
    return () => clearTimeout(timer);
  }, [waitingSince]);

  // Closing ends the wait, so while a capture is under way only the buttons close the dialog
  const keepOpenWhileWaiting = (event: Event) => {
    if (waitingSince !== null) event.preventDefault();
  };

  const createLink = useMutation({
    mutationFn: () => createHeatmapCaptureLinkAction(dashboardId, { path: pagePath, device }),
  });

  // Inside the click, so pop-up blockers allow it; the address is filled in after
  const openWindow = (name: string) => {
    const opened = window.open('', name, captureWindowFeatures(device, window.screen));
    if (!opened) {
      toast.error(t('popupBlocked'));
      return null;
    }
    opened.opener = null;
    return opened;
  };

  const handleOpen = () => {
    if (loadingAddress || createLink.isPending || waitingSince !== null) return;
    if ('error' in target) {
      setError(target.error);
      const field = addressRef.current;
      if (field) {
        field.focus();
        if (target.error === 'wildcard') selectWildcard(field);
      }
      return;
    }
    setError(null);

    const opened = openWindow(`betterlytics-capture-${device}`);
    if (!opened) return;
    createLink.mutate(undefined, {
      onSuccess: ({ token, expiresAt }) => {
        const url = captureUrl(target.url, token, pagePath, hideText);
        opened.location.href = url;
        setOpenedUrl(url);
        setWaitingSince(new Date(expiresAt).getTime() - HEATMAP_CAPTURE_LINK_TTL_MS);
        void utils.heatmapCaptures.capturedPages.invalidate();
      },
      onError: (mutationError) => {
        opened.close();
        toast.error(mutationError instanceof Error ? mutationError.message : t('linkFailed'));
      },
    });
  };

  // A reload, such as a cookie banner's, ends the capture there and leaves the link unused. A
  // window can't be navigated from here once the site is in it, so a new one opens.
  const handleOpenAgain = () => {
    if (!openedUrl) return;
    const opened = openWindow('_blank');
    if (opened) opened.location.href = openedUrl;
  };

  const waiting = waitingSince !== null;
  const alert = error
    ? t(`errors.${error}`)
    : originQuery.isError && address.trim().startsWith('/')
      ? t('errors.originFailed')
      : null;
  // The page gets a live capture link, so a host off the domain could upload a made-up capture
  const domain = originQuery.data?.domain;
  const offDomain = domain && 'url' in target && !isUrlOnDomain(target.url, domain) ? domain : null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className='sm:max-w-md'
        onOpenAutoFocus={focusAddress}
        onInteractOutside={keepOpenWhileWaiting}
        onEscapeKeyDown={keepOpenWhileWaiting}
        {...(waiting ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader>
          <DialogTitle>{t('title', { device: tDevices(device) })}</DialogTitle>
          {waiting && <DialogDescription>{t('waitingHint')}</DialogDescription>}
        </DialogHeader>

        {waiting ? (
          <div className='flex flex-col items-center gap-3 py-6 text-center'>
            <Spinner size='sm' />
            <p className='text-sm font-medium'>{t('waiting')}</p>
            <ExternalLink
              href={`${DOCS_URL}#troubleshooting`}
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary text-xs hover:underline'
            >
              {t('troubleshooting')}
            </ExternalLink>
          </div>
        ) : (
          <div className='space-y-6 py-2'>
            <div className='space-y-2'>
              <Label htmlFor='capture-address'>{t('pageLabel')}</Label>
              <Input
                ref={addressRef}
                id='capture-address'
                type='url'
                value={address}
                placeholder={t('pagePlaceholder')}
                spellCheck={false}
                autoComplete='off'
                aria-invalid={alert ? true : undefined}
                aria-describedby={alert ? 'capture-address-note' : undefined}
                className='font-mono text-sm'
                onChange={(event) => {
                  setEditedAddress(event.target.value);
                  setError(null);
                }}
                onFocus={(event) => {
                  // Also when coming back to the field, where Tab selects it all and a click places the caret
                  const field = event.currentTarget;
                  if (wildcardIndex(field.value) !== -1) requestAnimationFrame(() => selectWildcard(field));
                }}
                onPaste={(event) => {
                  // A full address replaces the field, also when only its wildcard is selected
                  const pasted = event.clipboardData.getData('text').trim();
                  if (!/^https?:\/\//i.test(pasted)) return;
                  event.preventDefault();
                  setEditedAddress(pasted);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleOpen();
                }}
              />
              {alert && (
                <p id='capture-address-note' role='alert' className='text-destructive text-xs'>
                  {alert}
                </p>
              )}
              {offDomain && (
                <div className='flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400'>
                  <TriangleAlert className='mt-0.5 size-4 shrink-0' />
                  <span>{t('offDomainWarning', { domain: offDomain })}</span>
                </div>
              )}
            </div>
            <SettingToggle
              id='capture-hide-text'
              label={t('hideText')}
              checked={hideText}
              onCheckedChange={setHideText}
            />
          </div>
        )}

        <DialogFooter className='sm:items-center'>
          {!waiting && (
            <ExternalLink
              href={`${DOCS_URL}#capturing-pages`}
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary text-center text-sm hover:underline sm:mr-auto sm:text-left'
            >
              {t('learnMore')}
            </ExternalLink>
          )}
          <Button variant='outline' className='cursor-pointer' onClick={onClose}>
            {waiting ? t('close') : t('cancel')}
          </Button>
          {waiting ? (
            <Button variant='outline' className='cursor-pointer' onClick={handleOpenAgain}>
              {t('openAgain')}
            </Button>
          ) : (
            <Button className='cursor-pointer' onClick={handleOpen} disabled={loadingAddress || createLink.isPending}>
              {t('open')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
