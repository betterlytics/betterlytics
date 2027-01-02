import { describe, expect, it, vi } from 'vitest';
import { getPlan } from '@/lib/billing/catalog';
import { heatmapValidator } from './heatmaps.validators';

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string, values?: { plan?: string }) => `${key}:${values?.plan ?? ''}`),
}));

vi.mock('@/lib/billing/capabilityAccess', () => ({
  requireCapability: (allowed: boolean, message: string) => {
    if (!allowed) throw new Error(message);
  },
}));

const freePages = ['/', '/pricing', '/signup'];

describe('heatmap page limit', () => {
  it('names Plus when a Free site captures a fourth page', async () => {
    const validator = await heatmapValidator(getPlan('free').capabilities.heatmaps);
    await expect(validator.pageLimit('/blog', freePages).validate()).rejects.toThrow(
      'capabilities.heatmapPageLimit:Plus',
    );
  });

  it('lets a page that already counts be captured again at the limit', async () => {
    const validator = await heatmapValidator(getPlan('free').capabilities.heatmaps);
    await expect(validator.pageLimit('/pricing', freePages).validate()).resolves.toBeUndefined();
  });

  it('passes below the limit', async () => {
    const validator = await heatmapValidator(getPlan('free').capabilities.heatmaps);
    await expect(validator.pageLimit('/blog', ['/', '/pricing']).validate()).resolves.toBeUndefined();
  });

  it('names Business when Plus runs out of pages', async () => {
    const pages = Array.from({ length: 25 }, (_, index) => `/page-${index}`);
    const validator = await heatmapValidator(getPlan('plus').capabilities.heatmaps);
    await expect(validator.pageLimit('/blog', pages).validate()).rejects.toThrow(
      'capabilities.heatmapPageLimit:Business',
    );
  });
});
