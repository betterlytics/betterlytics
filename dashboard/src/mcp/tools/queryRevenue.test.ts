import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({ env: {} }));
vi.mock('@/lib/clickhouse', () => ({ clickhouse: { query: vi.fn() } }));
vi.mock('@/repositories/clickhouse/usage.repository', () => ({}));
vi.mock('@/repositories/clickhouse/revenue.repository', () => ({
  findOldestCreditedVisit: vi.fn(async () => null),
  getRevenueMatching: vi.fn(),
  getUnconvertedRevenue: vi.fn(),
}));
vi.mock('@/services/analytics/referrers.service', () => ({}));
vi.mock('@/services/payments/revenueAccess.service', () => ({ getRevenueAccess: vi.fn() }));

import type { PaymentScope } from '@/entities/payments/paymentConnection.entities';
import { clickhouse } from '@/lib/clickhouse';
import { getRevenueMatching, getUnconvertedRevenue } from '@/repositories/clickhouse/revenue.repository';
import { getRevenueAccess } from '@/services/payments/revenueAccess.service';
import { executeQueryRevenue } from './queryRevenue';

const RANGE = { timeRange: '7d', timezone: 'UTC', metrics: ['net_revenue'] };
const ask = (input: object = {}) => executeQueryRevenue({ ...RANGE, ...input }, 'site-1', 'dash-1', 'viewer');

function allow(overrides: Partial<PaymentScope> = {}, isTest = false) {
  const connection: PaymentScope = {
    id: 'a',
    mode: 'live',
    productIds: [],
    status: 'ok',
    importedUntil: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  vi.mocked(getRevenueAccess).mockResolvedValue({
    allowed: true,
    scope: { siteId: 'site-1', connections: [connection], currency: 'EUR', isTest },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  allow();
  vi.mocked(clickhouse.query).mockReturnValue({ toPromise: async () => [{ net_revenue: 58 }] } as never);
  vi.mocked(getRevenueMatching).mockResolvedValue({
    matched: 5,
    no_reference: 1,
    unknown_reference: 1,
    before_setup: 40,
  });
  vi.mocked(getUnconvertedRevenue).mockResolvedValue([]);
});

describe('executeQueryRevenue', () => {
  it.each(['turned_off', 'no_permission', 'plan', 'not_connected'] as const)(
    'reads nothing when the answer is no (%s)',
    async (reason) => {
      vi.mocked(getRevenueAccess).mockResolvedValue({ allowed: false, reason });
      await expect(ask()).rejects.toThrow(/revenue|payment provider/i);
      expect(clickhouse.query).not.toHaveBeenCalled();
    },
  );

  it("asks with the caller's own role", async () => {
    await ask();
    expect(getRevenueAccess).toHaveBeenCalledWith({
      dashboardId: 'dash-1',
      siteId: 'site-1',
      role: 'viewer',
      isDemo: false,
    });
  });

  it('says what the numbers are in, how much was matched and which visit gets the credit', async () => {
    expect(await ask()).toMatchObject({
      currency: 'EUR',
      rows: [{ net_revenue: 58 }],
      credit: expect.stringContaining('the visit that paid'),
      // Payments from before the setup can't be matched, so they don't lower the share
      matching: { matched_payments: 5, matched_share_percent: 71, not_matched: { from_before_setup: 40 } },
      warnings: [],
    });
  });

  it('warns about everything that makes the numbers incomplete', async () => {
    allow({ status: 'needs_attention' }, true);
    vi.mocked(getUnconvertedRevenue).mockResolvedValue([{ currency: 'ARS', amount: 1200 }]);
    const { warnings } = await ask({ filters: [{ column: 'device_type', operator: '=', values: ['mobile'] }] });

    expect(warnings.join('\n')).toMatch(/test payments[^]*key stopped working[^]*With filters[^]*1200 ARS/);

    allow({ importedUntil: new Date('2026-01-01') });
    expect((await ask()).warnings.join()).toContain('still being imported');
  });
});
