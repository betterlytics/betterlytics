import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  getErrorGroupTimestampsForSite: vi.fn(),
  getErrorGroupStatusesForSite: vi.fn(),
  bulkUpsertErrorGroupForSite: vi.fn(),
}));

vi.mock('@/lib/env', () => ({ env: { PUBLIC_BASE_URL: 'https://app.example.com' } }));
vi.mock('@/services/analytics/errors.service', () => service);

import { writeToolContract } from '@/mcp/test-utils/writeToolContract';
import type { WriteTarget } from '@/mcp/tools/write/types';
import { UPDATE_ERROR_STATUS_TOOL } from '@/mcp/tools/write/updateErrorStatus';

const KNOWN = '0123456789abcdef0123456789abcdef';
const OTHER = 'fedcba9876543210fedcba9876543210';
const TYPO = '0123456789abcdef0123456789abcdeg';

const TARGET: WriteTarget = {
  userId: 'user-1',
  dashboardId: 'dash-1',
  siteId: 'site-1',
  domain: 'example.com',
  role: 'editor',
};

function recorded(...fingerprints: string[]) {
  const seen = Object.fromEntries(fingerprints.map((fingerprint) => [fingerprint, new Date('2026-12-01')]));
  return { firstSeenMap: seen, lastSeenMap: seen };
}

const run = (params: unknown) => UPDATE_ERROR_STATUS_TOOL.execute(params, TARGET);

writeToolContract(UPDATE_ERROR_STATUS_TOOL, { fingerprints: [KNOWN], status: 'resolved' });

describe('update_error_status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    service.getErrorGroupTimestampsForSite.mockResolvedValue(recorded(KNOWN, OTHER));
    service.getErrorGroupStatusesForSite.mockImplementation(async (_dashboardId: string, fingerprints: string[]) =>
      Object.fromEntries(fingerprints.map((fingerprint) => [fingerprint, 'unresolved'])),
    );
    service.bulkUpsertErrorGroupForSite.mockResolvedValue(undefined);
  });

  it('sets the status of every recorded error group and links to the Errors page', async () => {
    const result = await run({ fingerprints: [KNOWN, OTHER], status: 'resolved' });

    expect(service.bulkUpsertErrorGroupForSite).toHaveBeenCalledWith('dash-1', [KNOWN, OTHER], 'resolved');
    expect(result).toEqual({
      status: 'resolved',
      updated: [KNOWN, OTHER],
      previous_status: { unresolved: [KNOWN, OTHER] },
      not_found: [],
      url: 'https://app.example.com/dashboard/dash-1/errors',
    });
  });

  it('lists the changed error groups by the status they had before, read on the dashboard', async () => {
    service.getErrorGroupStatusesForSite.mockResolvedValue({
      [KNOWN]: 'ignored',
      [OTHER]: 'resolved',
      [TYPO]: 'unresolved',
    });

    const result = await run({ fingerprints: [KNOWN, TYPO, OTHER], status: 'unresolved' });

    expect(service.getErrorGroupStatusesForSite).toHaveBeenCalledWith('dash-1', [KNOWN, TYPO, OTHER]);
    expect(result).toMatchObject({ previous_status: { ignored: [KNOWN], resolved: [OTHER] }, not_found: [TYPO] });
  });

  it.each(['unresolved', 'resolved', 'ignored'] as const)('sets the status %s', async (status) => {
    await run({ fingerprints: [KNOWN], status });

    expect(service.bulkUpsertErrorGroupForSite).toHaveBeenCalledWith('dash-1', [KNOWN], status);
  });

  it('looks each fingerprint up once, on the dashboard site', async () => {
    await run({ fingerprints: [KNOWN, OTHER, KNOWN], status: 'ignored' });

    expect(service.getErrorGroupTimestampsForSite).toHaveBeenCalledWith(
      { siteId: 'site-1', dashboardId: 'dash-1', isDemo: false },
      [KNOWN, OTHER],
    );
    expect(service.bulkUpsertErrorGroupForSite).toHaveBeenCalledWith('dash-1', [KNOWN, OTHER], 'ignored');
  });

  it('skips fingerprints the site has not recorded, so a typo creates no row', async () => {
    const result = await run({ fingerprints: [TYPO, KNOWN], status: 'ignored' });

    expect(service.bulkUpsertErrorGroupForSite).toHaveBeenCalledWith('dash-1', [KNOWN], 'ignored');
    expect(result).toMatchObject({ updated: [KNOWN], not_found: [TYPO] });
  });

  it('accepts 50 fingerprints, one full page of list_errors', async () => {
    const fingerprints = Array.from({ length: 50 }, (_, i) => i.toString(16).padStart(32, '0'));

    await run({ fingerprints, status: 'resolved' });

    expect(service.getErrorGroupTimestampsForSite).toHaveBeenCalledWith(expect.anything(), fingerprints);
  });

  it('writes nothing when no fingerprint is recorded', async () => {
    const result = await run({ fingerprints: [TYPO], status: 'resolved' });

    expect(service.bulkUpsertErrorGroupForSite).not.toHaveBeenCalled();
    expect(result).toMatchObject({ updated: [], previous_status: {}, not_found: [TYPO] });
  });

  it.each([
    ['no fingerprints', { fingerprints: [], status: 'resolved' }],
    [
      'more than 50 fingerprints',
      { fingerprints: Array.from({ length: 51 }, (_, i) => `${i}`), status: 'resolved' },
    ],
    ['an empty fingerprint', { fingerprints: [''], status: 'resolved' }],
    ['a fingerprint over 64 characters', { fingerprints: ['a'.repeat(65)], status: 'resolved' }],
    ['an unknown status', { fingerprints: [KNOWN], status: 'deleted' }],
    ['no status', { fingerprints: [KNOWN] }],
  ])('refuses %s before reading or writing anything', async (_, params) => {
    await expect(run(params)).rejects.toThrow();

    expect(service.getErrorGroupTimestampsForSite).not.toHaveBeenCalled();
    expect(service.getErrorGroupStatusesForSite).not.toHaveBeenCalled();
    expect(service.bulkUpsertErrorGroupForSite).not.toHaveBeenCalled();
  });
});
