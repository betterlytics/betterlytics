'use client';

import { Dispatch, useCallback, useMemo, useState } from 'react';
import { NumberFlowGroup } from '@number-flow/react';
import { useLocale, useTranslations } from 'next-intl';
import { PricingSlider } from './PricingSlider';
import { PricingCards } from './PricingCards';
import { BillingIntervalToggle } from './BillingIntervalToggle';
import { SelectedPlan } from '@/types/pricing';
import { cn } from '@/lib/utils';
import { VOLUME_STOPS, type BillingInterval } from '@/lib/billing/catalog';
import { formatEventCount } from '@/utils/pricing';
import { useUsageProjection } from '@/hooks/useUsageProjection';
import type { Currency, UserBillingData } from '@/entities/billing/billing.entities';
import { useCheckoutPromo } from '@/contexts/PromoProvider';
import { activeDiscount, promoCardDiscount, type CardDiscount } from '@/lib/billing/discount';
import { promoTerms } from '@/lib/billing/promo';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface PricingComponentProps {
  onPlanSelect: Dispatch<SelectedPlan>;
  initialRangeIndex?: number;
  initialInterval?: BillingInterval;
  billingData: UserBillingData;
  defaultCurrency?: Currency;
  lockedCurrency?: Currency;
  stickyControls?: boolean;
}

export function PricingComponent({
  onPlanSelect,
  initialRangeIndex = 0,
  initialInterval = 'month',
  billingData,
  defaultCurrency = 'USD',
  lockedCurrency,
  stickyControls = false,
}: PricingComponentProps) {
  const t = useTranslations('pricingSlider');
  const tInterval = useTranslations('pricingCards.billingInterval');
  const locale = useLocale();
  const checkoutPromo = useCheckoutPromo(billingData.isExistingPaidSubscriber);
  const ownDiscount = useMemo(() => activeDiscount(billingData.subscription), [billingData.subscription]);
  const lockedInterval = ownDiscount ? billingData.subscription.billingInterval : null;
  const [selectedInterval, setSelectedInterval] = useState<BillingInterval>(lockedInterval ?? initialInterval);
  const discount = useMemo((): CardDiscount | null => {
    if (ownDiscount) return { kind: 'subscriber', ...ownDiscount };
    const terms = promoTerms(checkoutPromo, selectedInterval);
    return terms && promoCardDiscount(terms);
  }, [ownDiscount, checkoutPromo, selectedInterval]);
  const [selectedRangeIndex, setSelectedRangeIndex] = useState(initialRangeIndex);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(lockedCurrency ?? defaultCurrency);
  const currentVolume = VOLUME_STOPS[selectedRangeIndex];
  const projection = useUsageProjection(billingData.usage);
  const recommendedVolume = projection ? VOLUME_STOPS[projection.suggestedRangeIndex] : null;

  const handleCurrencyChange = useCallback((currency: string) => {
    setSelectedCurrency(currency as Currency);
  }, []);

  return (
    <NumberFlowGroup>
      <div>
        <div
          className={cn(
            stickyControls
              ? 'bg-background border-border/60 sticky top-0 z-20 -mx-3 border-b px-3 pt-3 pb-4 sm:-mx-8 sm:border-b-0 sm:px-8 sm:pt-4'
              : '',
            projection ? 'mb-1' : 'mb-8',
          )}
        >
          <div className='grid grid-cols-5 items-end justify-center gap-6'>
            <div className='col-span-5 col-start-1 lg:col-span-3 lg:col-start-2'>
              <PricingSlider
                currentVolume={currentVolume}
                selectedRangeIndex={selectedRangeIndex}
                onSelectIndex={setSelectedRangeIndex}
                suggestedRangeIndex={projection?.suggestedRangeIndex}
                aside={
                  lockedInterval ? (
                    <p className='text-muted-foreground max-w-xs text-right text-xs text-pretty'>
                      {ownDiscount?.endsAt
                        ? tInterval('lockedByDiscount', {
                            date: ownDiscount.endsAt.toLocaleDateString(locale, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            }),
                          })
                        : tInterval('lockedByDiscountForever')}
                    </p>
                  ) : (
                    <BillingIntervalToggle value={selectedInterval} onChange={setSelectedInterval} />
                  )
                }
              />
            </div>
            {!lockedCurrency && (
              <div className='text-muted-foreground col-start-3 flex flex-shrink-0 justify-center text-xs lg:col-start-5 lg:row-start-1 lg:justify-end'>
                <Select value={selectedCurrency} onValueChange={handleCurrencyChange}>
                  <SelectTrigger size='sm' className='cursor-pointer'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value='USD' className='cursor-pointer'>
                        USD ($)
                      </SelectItem>
                      <SelectItem value='EUR' className='cursor-pointer'>
                        EUR (€)
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>

        {recommendedVolume !== null && (
          <p className='text-muted-foreground mb-9 text-center text-sm'>
            {t.rich('recommend', {
              events: formatEventCount(recommendedVolume, locale),
              emphasis: (chunks) => <span className='text-foreground font-semibold'>{chunks}</span>,
            })}
          </p>
        )}

        <PricingCards
          discount={discount}
          volume={currentVolume}
          interval={selectedInterval}
          onPlanSelect={onPlanSelect}
          billingData={billingData}
          currency={selectedCurrency}
        />
      </div>
    </NumberFlowGroup>
  );
}
