'server-only';

import { getTranslations } from 'next-intl/server';
import { StatsApiCapabilities } from '../capabilities';
import { CapabilityValidator, TranslationFn } from './base.validator';

class StatsApiCapabilityValidator extends CapabilityValidator {
  constructor(
    private readonly caps: StatsApiCapabilities,
    t: TranslationFn,
  ) {
    super(t);
  }

  access(): this {
    this.addCheck(
      this.caps.statsApiEnabled,
      this.upgradeMessage('capabilities.statsApi', (c) => c.statsApi.statsApiEnabled),
    );
    return this;
  }
}

export async function statsApiValidator(caps: StatsApiCapabilities): Promise<StatsApiCapabilityValidator> {
  const t = await getTranslations('validation');
  return new StatsApiCapabilityValidator(caps, t);
}
