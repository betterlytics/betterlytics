import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/env', () => ({ env: { PUBLIC_BASE_URL: 'https://app.example.com' } }));

import { dashboardUrl } from '@/mcp/utils/dashboardUrl';

describe('dashboardUrl', () => {
  it('links to the dashboard', () => {
    expect(dashboardUrl('dash-1')).toBe('https://app.example.com/dashboard/dash-1');
  });

  it('links to one of its pages', () => {
    expect(dashboardUrl('dash-1', 'funnels')).toBe('https://app.example.com/dashboard/dash-1/funnels');
    expect(dashboardUrl('dash-1', '/funnels/f-1')).toBe('https://app.example.com/dashboard/dash-1/funnels/f-1');
  });

  it('keeps the id one path segment', () => {
    expect(dashboardUrl('a/b?c')).toBe('https://app.example.com/dashboard/a%2Fb%3Fc');
  });
});
