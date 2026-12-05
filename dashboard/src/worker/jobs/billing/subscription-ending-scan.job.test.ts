import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SubscriptionRenewingSoon } from '@/entities/billing/billing.entities';

vi.mock('@/repositories/postgres/subscription.repository', () => ({
  findSubscriptionsEndingSoon: vi.fn(),
  findYearlySubscriptionsRenewingSoon: vi.fn(),
}));
vi.mock('@/repositories/postgres/dashboardSettings.repository', () => ({
  findOwnedDashboardDomainsExceedingRetention: vi.fn(),
}));
vi.mock('@/services/email/email.service', () => ({ enqueueEmail: vi.fn() }));

import { findYearlySubscriptionsRenewingSoon } from '@/repositories/postgres/subscription.repository';
import { enqueueEmail } from '@/services/email/email.service';
import { runRenewalReminderScan } from './subscription-ending-scan.job';

const now = new Date('2027-06-08T10:00:00Z');
const renewal = new Date('2027-06-12T09:30:00Z');

function candidate(overrides: Partial<SubscriptionRenewingSoon> = {}): SubscriptionRenewingSoon {
  return {
    userId: 'user-1',
    userEmail: 'owner@example.com',
    userName: 'Owner',
    planId: 'plus',
    price: 9000,
    currency: 'USD',
    currentPeriodEnd: renewal,
    discountPercentOff: null,
    discountEndsAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(enqueueEmail).mockResolvedValue('enqueued');
});

describe('runRenewalReminderScan', () => {
  it('reminds each yearly subscription renewing within 30 days once per renewal', async () => {
    vi.mocked(findYearlySubscriptionsRenewingSoon).mockResolvedValue([candidate()]);

    await runRenewalReminderScan(now);

    expect(findYearlySubscriptionsRenewingSoon).toHaveBeenCalledWith(now, new Date('2027-07-08T10:00:00Z'));
    expect(enqueueEmail).toHaveBeenCalledTimes(1);
    expect(enqueueEmail).toHaveBeenCalledWith({
      type: 'subscription-renewal-reminder',
      recipientKey: 'user:user-1',
      campaignKey: `subscription-renewal-reminder:${renewal.toISOString()}`,
      data: {
        to: 'owner@example.com',
        userName: 'Owner',
        planName: 'Plus',
        renewalDate: renewal,
        amount: 9000,
        currency: 'USD',
        billingUrl: 'http://localhost:3000/billing',
      },
    });
  });

  it('quotes the discounted amount only when the discount outlives the renewal', async () => {
    vi.mocked(findYearlySubscriptionsRenewingSoon).mockResolvedValue([
      candidate({
        userId: 'still-discounted',
        discountPercentOff: 20,
        discountEndsAt: new Date('2027-09-01T00:00:00Z'),
      }),
      candidate({ userId: 'ends-at-renewal', discountPercentOff: 20, discountEndsAt: renewal }),
      candidate({ userId: 'forever', discountPercentOff: 10, discountEndsAt: null }),
    ]);

    await runRenewalReminderScan(now);

    const amounts = vi
      .mocked(enqueueEmail)
      .mock.calls.map(([payload]) => [payload.recipientKey, (payload.data as { amount: number }).amount]);
    expect(amounts).toEqual([
      ['user:still-discounted', 7200],
      ['user:ends-at-renewal', 9000],
      ['user:forever', 8100],
    ]);
  });

  it('keeps going when one reminder fails to enqueue', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(findYearlySubscriptionsRenewingSoon).mockResolvedValue([
      candidate({ userId: 'user-1' }),
      candidate({ userId: 'user-2' }),
    ]);
    vi.mocked(enqueueEmail).mockRejectedValueOnce(new Error('queue down'));

    await runRenewalReminderScan(now);

    expect(enqueueEmail).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1' }));
    errorSpy.mockRestore();
  });
});
