import { useCallback, useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  EVENT_STEPS,
  fitsVolume,
  getPlan,
  listedPlans,
  offerFor,
  recommendedPlanFor,
  type BillingInterval,
  type PlanCurrency,
  type PlanDefinition,
  type PlanOffer,
} from '@/lib/billing/catalog';
import { checkIntervalMinutes, isUnlimitedCount, retentionYears } from '@/lib/billing/capabilities';
import { applyPercentOff, cardDiscountNote, type CardDiscount } from '@/lib/billing/discount';
import { formatEventCount } from '@/utils/pricing';

export type PlanFeatureLabel = { kind: 'header' | 'feature'; label: string };

export function usePlanFeatures() {
  const t = useTranslations('pricingCards');

  return useCallback(
    (plan: PlanDefinition): PlanFeatureLabel[] => {
      const { dashboards, dataRetention, monitoring, statusPages, sessionReplay, heatmaps } = plan.capabilities;
      return plan.highlights.map((item): PlanFeatureLabel => {
        switch (item.kind) {
          case 'everythingIn':
            return { kind: 'header', label: t('features.everythingIn', { name: getPlan(item.planId).name }) };
          case 'sites':
            return {
              kind: 'feature',
              label: isUnlimitedCount(dashboards.maxDashboards)
                ? t('features.unlimitedSites')
                : t('features.sitesCount', { count: dashboards.maxDashboards }),
            };
          case 'members':
            return {
              kind: 'feature',
              label: isUnlimitedCount(dashboards.maxMembers)
                ? t('features.unlimitedTeamMembers')
                : t('features.teamMembersCount', { count: dashboards.maxMembers }),
            };
          case 'retention':
            return {
              kind: 'feature',
              label: t('features.retentionYears', { count: retentionYears(dataRetention.maxDataRetentionDays) }),
            };
          case 'uptime':
            return {
              kind: 'feature',
              label: isUnlimitedCount(monitoring.maxMonitors)
                ? t('features.uptimeUnlimited')
                : monitoring.minIntervalSeconds < 60
                  ? t('features.uptimeMonitorsSeconds', {
                      count: monitoring.maxMonitors,
                      seconds: monitoring.minIntervalSeconds,
                    })
                  : t('features.uptimeMonitors', {
                      count: monitoring.maxMonitors,
                      minutes: checkIntervalMinutes(monitoring.minIntervalSeconds),
                    }),
            };
          case 'statusPages':
            return {
              kind: 'feature',
              label: t('features.statusPagesCount', { count: statusPages.maxStatusPages }),
            };
          case 'replays':
            return {
              kind: 'feature',
              label: t('features.replaysPerMonth', { count: sessionReplay.maxReplaysPerMonth }),
            };
          case 'heatmaps':
            return {
              kind: 'feature',
              label: t('features.heatmapPages', { count: heatmaps.maxPages }),
            };
          case 'feature':
            return { kind: 'feature', label: t(`features.${item.key}`) };
        }
      });
    },
    [t],
  );
}

export type VolumeLabel = { text: string; figure: string; events: number };

export function useOfferVolumeLabel() {
  const t = useTranslations('pricingCards');
  const locale = useLocale();

  return useCallback(
    (offer: PlanOffer): VolumeLabel => {
      const events = offer.kind === 'quoted' ? EVENT_STEPS[EVENT_STEPS.length - 1] : offer.events;
      const figure = formatEventCount(events, locale);
      const text =
        offer.kind === 'quoted'
          ? t('features.moreThanEventsPerMonth', { events: figure })
          : t('features.eventsPerMonth', { events: figure });
      return { text, figure, events };
    },
    [locale, t],
  );
}

export type PlanCardPromo = { cents: number; listLabel: string; tag: string; note: string | null };

export type PlanCard = {
  plan: PlanDefinition;
  offer: PlanOffer;
  fits: boolean;
  isRecommended: boolean;
  volumeLabel: VolumeLabel;
  features: PlanFeatureLabel[];
  promo: PlanCardPromo | null;
};

function useDiscountPricing(
  discount: CardDiscount | null,
  currency: PlanCurrency,
  interval: BillingInterval,
  priceLocale?: string,
) {
  const t = useTranslations('promo');
  const locale = useLocale();

  return useCallback(
    (offer: PlanOffer): PlanCardPromo | null => {
      if (!discount || offer.kind !== 'paid') return null;
      const listLabel = new Intl.NumberFormat(priceLocale ?? locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(offer.cents / 100);
      const note = cardDiscountNote(discount);
      return {
        cents: applyPercentOff(offer.cents, discount.percentOff),
        listLabel,
        tag: t('tag', { percent: discount.percentOff }),
        note:
          note?.key === 'then'
            ? t('then', { months: note.months, price: listLabel, interval })
            : note &&
              t('untilThen', {
                date: note.endsAt.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' }),
                price: listLabel,
                interval,
              }),
      };
    },
    [discount, currency, interval, priceLocale, locale, t],
  );
}

export function usePlanCards(
  volume: number,
  currency: PlanCurrency,
  {
    discount = null,
    priceLocale,
    interval = 'month',
  }: { discount?: CardDiscount | null; priceLocale?: string; interval?: BillingInterval } = {},
): PlanCard[] {
  const featuresFor = usePlanFeatures();
  const volumeLabelFor = useOfferVolumeLabel();
  const promoFor = useDiscountPricing(discount, currency, interval, priceLocale);

  return useMemo(() => {
    const recommended = recommendedPlanFor(volume);
    return listedPlans().map((plan) => {
      const offer = offerFor(plan, volume, currency, interval);
      return {
        plan,
        offer,
        fits: fitsVolume(plan, volume),
        isRecommended: plan.id === recommended?.id,
        volumeLabel: volumeLabelFor(offer),
        features: featuresFor(plan),
        promo: promoFor(offer),
      };
    });
  }, [volume, currency, interval, featuresFor, volumeLabelFor, promoFor]);
}
