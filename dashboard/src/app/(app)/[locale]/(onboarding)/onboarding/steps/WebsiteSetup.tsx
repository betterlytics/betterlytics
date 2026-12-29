'use client';

import { useState, useTransition, useCallback, useMemo, Dispatch } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { completeOnboardingAndCreateDashboardAction } from '@/app/actions/account/onboarding.action';
import { createDashboardAction } from '@/app/actions/dashboard/dashboard.action';
import { domainValidation } from '@/entities/dashboard/dashboard.entities';
import { normalizeDomainInput } from '@/utils/domainValidation';
import { toast } from 'sonner';
import { PrefixInput } from '@/components/inputs/PrefixInput';
import { useTranslations, useLocale } from 'next-intl';
import { useOnboarding } from '../OnboardingProvider';
import { Checkbox } from '@/components/ui/checkbox';
import { authClient } from '@/lib/auth-client';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { baEvent } from '@/lib/ba-event';
import { useClientFeatureFlags } from '@/hooks/use-client-feature-flags';
import { ONBOARDING_ALREADY_COMPLETE } from '@/constants/onboarding';

type WebsiteSetupProps = {
  onboardingComplete: boolean;
  onNext: Dispatch<void>;
  /** Another tab finished onboarding first, so this one created nothing. */
  onAlreadyComplete: Dispatch<void>;
};

export default function WebsiteSetup({ onboardingComplete, onNext, onAlreadyComplete }: WebsiteSetupProps) {
  const t = useTranslations('onboarding.website');
  const tValidation = useTranslations('validation');
  const locale = useLocale();
  const [domain, setDomain] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [agree, setAgree] = useState(false);
  const { data: session, refetch } = authClient.useSession();
  const { isFeatureFlagEnabled } = useClientFeatureFlags();

  const effectiveShowTos =
    !onboardingComplete && isFeatureFlagEnabled('isCloud') && !session?.user?.termsAcceptedAt;

  const { setDashboard } = useOnboarding();

  const normalizedDomain = useMemo(() => {
    const normalized = normalizeDomainInput(domain);
    return normalized !== domain.trim() && domainValidation.safeParse(domain).success ? normalized : null;
  }, [domain]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setError('');

      if (effectiveShowTos && !agree) {
        setError(tValidation('termsOfServiceRequired'));
        return;
      }

      const domainResult = domainValidation.safeParse(domain);
      if (!domainResult.success) {
        setError(domainResult.error.issues[0]?.message || 'Invalid domain');
        return;
      }

      startTransition(async () => {
        const result = onboardingComplete
          ? await createDashboardAction(domainResult.data)
          : await completeOnboardingAndCreateDashboardAction({
              domain: domainResult.data,
              acceptTerms: effectiveShowTos ? agree : undefined,
              language: locale,
            });

        if (!result.success) {
          if (result.error.code === ONBOARDING_ALREADY_COMPLETE) {
            try {
              await refetch();
            } catch {}
            onAlreadyComplete();
            return;
          }
          setError(result.error.message);
          return;
        }

        try {
          await refetch();
        } catch {}

        setDashboard(result.data);
        toast.success(t('dashboardCreatedSuccess'));
        baEvent('onboarding-website-setup');
        onNext();
      });
    },
    [
      domain,
      agree,
      effectiveShowTos,
      onboardingComplete,
      locale,
      refetch,
      t,
      tValidation,
      setDashboard,
      onNext,
      onAlreadyComplete,
    ],
  );

  return (
    <div className='flex justify-center'>
      <div className='bg-card space-y-6 rounded-lg border p-3 py-4 pb-5 shadow-sm sm:p-6 md:w-xl'>
        <div>
          <h2 className='text-2xl font-semibold'>{t('title')}</h2>
          <p className='text-muted-foreground mt-2'>{t('description')}</p>
        </div>

        <form className='space-y-6' onSubmit={handleSubmit}>
          <div className='space-y-2'>
            <Label htmlFor='domain'>{t('domainLabel')}</Label>
            <PrefixInput
              id='domain'
              name='domain'
              type='text'
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder={t('domainPlaceholder')}
              disabled={isPending}
              prefix='https://'
            />
            <p className='text-muted-foreground text-xs'>
              {normalizedDomain
                ? t.rich('domainWillBeCreatedAs', {
                    domain: normalizedDomain,
                    strong: (chunks) => <span className='text-foreground font-medium'>{chunks}</span>,
                  })
                : t('domainHelp')}
            </p>
          </div>
          {effectiveShowTos && (
            <div className='flex items-start gap-2'>
              <Checkbox
                id='agree-terms'
                checked={agree}
                onCheckedChange={(v) => setAgree(Boolean(v))}
                aria-required={true}
              />
              <Label htmlFor='agree-terms' className='cursor-pointer gap-0 text-sm leading-snug font-normal'>
                <span>
                  {t.rich('termsAgreeLabel', {
                    termsLink: (chunks) => (
                      <a href='/terms' target='_blank' rel='noopener noreferrer' className='underline'>
                        {chunks}
                      </a>
                    ),
                    privacyLink: (chunks) => (
                      <a href='/privacy' target='_blank' rel='noopener noreferrer' className='underline'>
                        {chunks}
                      </a>
                    ),
                  })}
                </span>
              </Label>
            </div>
          )}
          {error && (
            <div
              className='bg-destructive/10 border-destructive/20 text-destructive rounded-md border px-4 py-3'
              role='alert'
            >
              <span className='block sm:inline'>{error}</span>
            </div>
          )}

          <div className='flex justify-end pt-4'>
            {effectiveShowTos && !agree ? (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className='block w-full sm:w-auto'>
                      <Button
                        type='submit'
                        disabled
                        aria-disabled='true'
                        className='h-10 w-full cursor-pointer rounded-md sm:w-auto'
                      >
                        {t('createDashboardButton')}
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side='top'>{tValidation('termsOfServiceRequired')}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : (
              <Button
                type='submit'
                disabled={isPending}
                className='h-10 w-full cursor-pointer rounded-md sm:w-auto'
              >
                {isPending ? t('creatingDashboard') : t('createDashboardButton')}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
