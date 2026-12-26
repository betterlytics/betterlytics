'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink as ExternalLinkIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  connectPaymentProviderAction,
  replacePaymentCredentialsAction,
} from '@/app/actions/dashboard/revenue.action';
import ExternalLink from '@/components/ExternalLink';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { PaymentConnectionView, ProviderSetup } from '@/entities/payments/paymentSettings.entities';
import { useDashboardId } from '@/hooks/use-dashboard-id';

type KeyDialogProps = {
  provider: ProviderSetup;
  /** When its key is replaced. */
  connection?: PaymentConnectionView;
  onClose: () => void;
};

/** The same for every provider: its module says which fields there are, and where to make the key. */
export function KeyDialog({ provider, connection, onClose }: KeyDialogProps) {
  const { id, name, fields, permissions, createKey } = provider;
  const t = useTranslations('revenue.settings.keyDialog');
  const tProblems = useTranslations('revenue.settings.problems');
  const tToast = useTranslations('revenue.settings.toast');
  const router = useRouter();
  const dashboardId = useDashboardId();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();

  const submit = () => {
    const wrong = fields.find((field) => !new RegExp(field.pattern).test((values[field.name] ?? '').trim()));
    if (wrong) {
      setError(tProblems('wrong_kind', { name, example: wrong.placeholder }));
      return;
    }

    startTransition(async () => {
      try {
        const result = connection
          ? await replacePaymentCredentialsAction(dashboardId, connection.id, values)
          : await connectPaymentProviderAction(dashboardId, { provider: id, credentials: values });
        if (!result.ok) {
          setError(tProblems(result.problem, { name, permissions: result.missingPermissions.join(', ') }));
          return;
        }
        toast.success(t(connection ? 'replaced' : 'connected', { name }));
        onClose();
        router.refresh();
      } catch {
        setError(tToast('error'));
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <form
          className='space-y-5'
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t(connection ? 'replaceTitle' : 'connectTitle', { name })}</DialogTitle>
            <DialogDescription>{t('safety')}</DialogDescription>
          </DialogHeader>

          <ol className='list-decimal space-y-4 pl-5 text-sm'>
            <li className='space-y-2'>
              <p>{t(createKey.isPrefilled ? 'createPrefilled' : 'createManually', { name })}</p>
              {!createKey.isPrefilled && (
                <ul className='flex flex-wrap gap-1.5'>
                  {permissions.map((permission) => (
                    <li key={permission} className='bg-muted rounded px-1.5 py-0.5 font-mono text-xs'>
                      {permission}
                    </li>
                  ))}
                </ul>
              )}
              <Button type='button' variant='outline' size='sm' asChild>
                <ExternalLink href={createKey.url} target='_blank' rel='noopener noreferrer'>
                  <ExternalLinkIcon className='size-3.5' />
                  {t('open', { name })}
                </ExternalLink>
              </Button>
            </li>
            <li className='space-y-2'>
              <p id='payment-key-label'>{t('paste')}</p>
              {fields.map((field) => (
                <Input
                  key={field.name}
                  aria-labelledby='payment-key-label'
                  aria-invalid={error !== undefined}
                  autoComplete='off'
                  spellCheck={false}
                  className='font-mono text-xs'
                  placeholder={field.placeholder}
                  value={values[field.name] ?? ''}
                  disabled={isPending}
                  onChange={(event) => {
                    setValues({ ...values, [field.name]: event.target.value });
                    setError(undefined);
                  }}
                />
              ))}
              {error && (
                <p className='text-destructive text-sm' role='alert'>
                  {error}
                </p>
              )}
            </li>
          </ol>

          <DialogFooter>
            <Button
              type='button'
              variant='outline'
              className='cursor-pointer'
              disabled={isPending}
              onClick={onClose}
            >
              {t('cancel')}
            </Button>
            <Button type='submit' className='cursor-pointer' disabled={isPending}>
              {isPending ? t('checking') : t(connection ? 'replace' : 'connect')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
