'server-only';

import { getTranslations } from 'next-intl/server';
import { RevenueCapabilities } from '../capabilities';
import { CapabilityValidator, TranslationFn } from './base.validator';

class RevenueCapabilityValidator extends CapabilityValidator {
  constructor(
    private readonly caps: RevenueCapabilities,
    t: TranslationFn,
  ) {
    super(t);
  }

  access(): this {
    return this.addCheck(
      this.caps.revenueEnabled,
      this.upgradeMessage('capabilities.revenue', (c) => c.revenue.revenueEnabled),
    );
  }
}

export async function revenueValidator(caps: RevenueCapabilities): Promise<RevenueCapabilityValidator> {
  const t = await getTranslations('validation');
  return new RevenueCapabilityValidator(caps, t);
}
