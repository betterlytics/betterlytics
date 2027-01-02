import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ExpiringDashboardApiKey } from '@/entities/dashboard/dashboardApiKey.entities';
import type { PlanCapabilities } from '@/lib/billing/capabilities';

vi.mock('@/repositories/postgres/dashboardApiKey.repository', () => ({
  findDashboardApiKeysExpiringSoon: vi.fn(),
}));
vi.mock('@/lib/billing/capabilityAccess', () => ({ getDashboardCapabilities: vi.fn() }));
vi.mock('@/services/email/email.service', () => ({ enqueueEmail: vi.fn() }));

import { findDashboardApiKeysExpiringSoon } from '@/repositories/postgres/dashboardApiKey.repository';
import { getDashboardCapabilities } from '@/lib/billing/capabilityAccess';
import { enqueueEmail } from '@/services/email/email.service';
import { runApiKeyExpiryScan } from './api-key-expiry-scan.job';

const now = new Date('2027-06-08T10:00:00Z');
const expiresAt = new Date('2027-06-14T09:30:00Z');

function key(overrides: Partial<ExpiringDashboardApiKey> = {}): ExpiringDashboardApiKey {
  return {
    id: 'key-1',
    name: 'Reports',
    lastFour: 'a1b2',
    expiresAt,
    dashboardId: 'dash-1',
    domain: 'example.com',
    recipients: [{ userId: 'owner', email: 'owner@example.com', name: 'Owner' }],
    ...overrides,
  };
}

function capabilities(statsApiEnabled: boolean) {
  return { statsApi: { statsApiEnabled } } as PlanCapabilities;
}

const enqueuedFor = () =>
  vi.mocked(enqueueEmail).mock.calls.map(([payload]) => [payload.recipientKey, payload.campaignKey]);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(enqueueEmail).mockResolvedValue('enqueued');
  vi.mocked(getDashboardCapabilities).mockResolvedValue(capabilities(true));
});

describe('runApiKeyExpiryScan', () => {
  it('looks a week ahead and links to the API settings of the dashboard', async () => {
    vi.mocked(findDashboardApiKeysExpiringSoon).mockResolvedValue([key()]);

    await runApiKeyExpiryScan(now);

    expect(findDashboardApiKeysExpiringSoon).toHaveBeenCalledWith(now, new Date('2027-06-15T10:00:00Z'));
    expect(enqueueEmail).toHaveBeenCalledTimes(1);
    expect(enqueueEmail).toHaveBeenCalledWith({
      type: 'api-key-expiring',
      recipientKey: 'user:owner',
      campaignKey: 'api-key-expiring:key-1',
      data: {
        to: 'owner@example.com',
        userName: 'Owner',
        keyName: 'Reports',
        keyLastFour: 'a1b2',
        dashboardDomain: 'example.com',
        expiresAt,
        settingsUrl: 'http://localhost:3000/dashboard/dash-1/settings/api',
      },
    });
  });

  it('reminds every recipient about each key', async () => {
    const recipients = [
      { userId: 'owner', email: 'owner@example.com', name: 'Owner' },
      { userId: 'admin', email: 'admin@example.com', name: null },
    ];
    vi.mocked(findDashboardApiKeysExpiringSoon).mockResolvedValue([key({ recipients }), key({ id: 'key-2' })]);

    await runApiKeyExpiryScan(now);

    expect(enqueuedFor()).toEqual([
      ['user:owner', 'api-key-expiring:key-1'],
      ['user:admin', 'api-key-expiring:key-1'],
      ['user:owner', 'api-key-expiring:key-2'],
    ]);
  });

  it('skips a dashboard whose plan no longer includes the API', async () => {
    vi.mocked(getDashboardCapabilities).mockImplementation(async (id) => capabilities(id !== 'dash-free'));
    vi.mocked(findDashboardApiKeysExpiringSoon).mockResolvedValue([
      key({ id: 'free', dashboardId: 'dash-free' }),
      key({ id: 'paid' }),
    ]);

    await runApiKeyExpiryScan(now);

    expect(enqueuedFor()).toEqual([['user:owner', 'api-key-expiring:paid']]);
  });

  it('keeps going when a plan lookup or an enqueue fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getDashboardCapabilities).mockRejectedValueOnce(new Error('no owner'));
    vi.mocked(enqueueEmail).mockRejectedValueOnce(new Error('queue down'));
    vi.mocked(findDashboardApiKeysExpiringSoon).mockResolvedValue([
      key({ id: 'no-plan' }),
      key({ id: 'queue-down' }),
      key({ id: 'fine' }),
    ]);

    await runApiKeyExpiryScan(now);

    expect(enqueuedFor()).toEqual([
      ['user:owner', 'api-key-expiring:queue-down'],
      ['user:owner', 'api-key-expiring:fine'],
    ]);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });
});
