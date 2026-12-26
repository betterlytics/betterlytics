'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from '@stripe/react-stripe-js';
import type { Stripe } from '@stripe/stripe-js';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { SuccessCheckmark } from '@/components/billing/SuccessCheckmark';
import { usePublicEnvironmentVariablesContext } from '@/contexts/PublicEnvironmentVariablesContextProvider';
import { getStripeClient } from '@/lib/billing/stripe-client';
import { createStripeCheckoutSession, syncCheckoutSession } from '@/actions/stripe.action';
import type { SelectedPlan } from '@/types/pricing';
import { getPlan } from '@/lib/billing/catalog';
import { useClientFeatureFlags } from '@/hooks/use-client-feature-flags';

// Minimum DialogContent width at which Stripe embedded_page renders as two-column
const STRIPE_TWO_COLUMN_MIN_PX = 1060;
const SUCCESS_AUTO_CLOSE_MS = 2400;

// The npm package's types don't have visitRef() yet
type TrackerWithVisitRef = { visitRef?: () => string | undefined };

interface EmbeddedCheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: SelectedPlan | null;
}

export function EmbeddedCheckoutDialog({ open, onOpenChange, plan }: EmbeddedCheckoutDialogProps) {
  const t = useTranslations('components.billing.embeddedCheckout');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { PUBLIC_STRIPE_PUBLISHABLE_KEY } = usePublicEnvironmentVariablesContext();
  const revenueEnabled = useClientFeatureFlags().isFeatureFlagEnabled('enableRevenue');

  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // created on first open, so pages that never open checkout don't load Stripe.js or its cookies
  const [hasOpened, setHasOpened] = useState(open);
  if (open && !hasOpened) setHasOpened(true);

  const stripePromise = useMemo<Promise<Stripe | null> | null>(() => {
    if (!hasOpened || !PUBLIC_STRIPE_PUBLISHABLE_KEY) return null;
    return getStripeClient(PUBLIC_STRIPE_PUBLISHABLE_KEY);
  }, [hasOpened, PUBLIC_STRIPE_PUBLISHABLE_KEY]);

  useEffect(() => {
    if (!open || !plan || clientSecret) {
      return;
    }
    let canceled = false;
    (async () => {
      const tracker = window.betterlytics as TrackerWithVisitRef | undefined;
      const visitRef = revenueEnabled ? tracker?.visitRef?.() : undefined;
      const result = await createStripeCheckoutSession(plan, visitRef);
      if (canceled) return;
      if (result.success) {
        setClientSecret(result.data.clientSecret);
        setSessionId(result.data.sessionId);
      } else {
        setHasError(true);
        toast.error(t('loadError'));
      }
    })();
    return () => {
      canceled = true;
    };
  }, [open, plan, clientSecret, revenueEnabled, t]);

  useEffect(() => {
    if (!open) {
      setClientSecret(null);
      setSessionId(null);
      setHasError(false);
      setShowSuccess(false);
    }
  }, [open]);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleComplete = useCallback(() => {
    setShowSuccess(true);
    void (async () => {
      if (sessionId) {
        await syncCheckoutSession(sessionId).catch(() => undefined);
      }
      queryClient.invalidateQueries({ queryKey: ['userBilling'] });
      queryClient.invalidateQueries({ queryKey: ['userInvoices'] });
      router.refresh();
    })();
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      onOpenChange(false);
    }, SUCCESS_AUTO_CLOSE_MS);
  }, [queryClient, onOpenChange, router, sessionId]);

  const checkoutOptions = useMemo(
    () => (clientSecret ? { clientSecret, onComplete: handleComplete } : null),
    [clientSecret, handleComplete],
  );

  const showCheckout = !showSuccess && !hasError && !!stripePromise && !!checkoutOptions;

  return (
    <Dialog open={open} onOpenChange={(next) => !showSuccess && onOpenChange(next)}>
      <DialogContent
        style={{ maxWidth: `${STRIPE_TWO_COLUMN_MIN_PX}px` }}
        className='dark bg-background flex max-h-[92dvh] w-[95vw] flex-col gap-0 overflow-hidden rounded-3xl p-0 shadow-2xl sm:min-h-[600px] [&>button]:hidden'
        overlayClassName='bg-black/70 backdrop-blur-sm'
      >
        <DialogHeader className='sr-only'>
          <DialogTitle>{showSuccess ? t('successTitle') : t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div
          className={cn(
            'min-h-0 flex-1 overflow-y-auto py-4 md:py-6',
            !showCheckout && 'flex min-h-[400px] flex-col items-center justify-center',
          )}
        >
          {showSuccess ? (
            <SuccessCheckmark
              label={t('successTitle')}
              description={plan ? t('successDescription', { tier: getPlan(plan.planId).name }) : undefined}
            />
          ) : hasError || !stripePromise ? (
            <div className='text-muted-foreground p-8 text-center text-sm'>{t('loadError')}</div>
          ) : checkoutOptions ? (
            <EmbeddedCheckoutProvider stripe={stripePromise} options={checkoutOptions}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          ) : (
            <div className='text-muted-foreground flex flex-col items-center justify-center gap-4 text-sm'>
              <Spinner />
              <span>{t('creatingSession')}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
