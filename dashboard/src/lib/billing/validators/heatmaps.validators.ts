'server-only';

import { getTranslations } from 'next-intl/server';
import { HeatmapCapabilities } from '../capabilities';
import { CapabilityValidator, LazyValue, TranslationFn } from './base.validator';

class HeatmapCapabilityValidator extends CapabilityValidator {
  constructor(
    private readonly caps: HeatmapCapabilities,
    t: TranslationFn,
  ) {
    super(t);
  }

  pageLimit(path: string, countedPages: LazyValue<string[]>): this {
    this.addCheck(
      async () => {
        const pages = await this.resolveLazy(countedPages);
        return pages.includes(path) || pages.length < this.caps.maxPages;
      },
      this.upgradeMessage('capabilities.heatmapPageLimit', (c) => c.heatmaps.maxPages > this.caps.maxPages),
    );
    return this;
  }
}

export async function heatmapValidator(caps: HeatmapCapabilities): Promise<HeatmapCapabilityValidator> {
  const t = await getTranslations('validation');
  return new HeatmapCapabilityValidator(caps, t);
}
