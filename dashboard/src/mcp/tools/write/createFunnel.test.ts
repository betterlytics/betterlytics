import { beforeEach, describe, expect, it, vi } from 'vitest';

const { createFunnelForDashboard } = vi.hoisted(() => ({ createFunnelForDashboard: vi.fn() }));

vi.mock('@/lib/env', () => ({ env: { PUBLIC_BASE_URL: 'https://app.example.com' } }));
vi.mock('@/services/analytics/funnels.service', () => ({ createFunnelForDashboard }));

import { writeToolContract } from '@/mcp/test-utils/writeToolContract';
import { CREATE_FUNNEL_TOOL } from '@/mcp/tools/write/createFunnel';
import type { WriteTarget } from '@/mcp/tools/write/types';

const STEPS = [
  { name: 'Homepage', filters: [{ column: 'url', operator: '=', values: ['/'] }] },
  {
    name: 'Pricing from DK',
    filters: [
      { column: 'url', operator: '=', values: ['/pricing', '/plans'] },
      { column: 'country_code', operator: '=', values: ['DK'] },
    ],
  },
];

writeToolContract(CREATE_FUNNEL_TOOL, { name: 'Signup', steps: STEPS });

describe('create_funnel', () => {
  const target: WriteTarget = {
    userId: 'user-1',
    dashboardId: 'cmxndyon80005uzdk17ppu2nz',
    siteId: 'site-1',
    domain: 'example.com',
    role: 'editor',
  };

  beforeEach(() => {
    createFunnelForDashboard.mockReset();
    createFunnelForDashboard.mockImplementation(async ({ name, isStrict }) => ({
      id: 'cmfunnel10000uzdk00000001',
      name,
      isStrict,
      dashboardId: target.dashboardId,
    }));
  });

  it('saves the steps on the target dashboard, not strict unless asked, and links to the funnels page', async () => {
    const result = await CREATE_FUNNEL_TOOL.execute({ name: 'Signup', steps: STEPS }, target);

    expect(createFunnelForDashboard).toHaveBeenCalledWith({
      name: 'Signup',
      dashboardId: target.dashboardId,
      isStrict: false,
      funnelSteps: STEPS,
    });
    expect(result).toEqual({
      id: 'cmfunnel10000uzdk00000001',
      name: 'Signup',
      isStrict: false,
      url: `https://app.example.com/dashboard/${target.dashboardId}/funnels`,
    });
  });

  it('saves a strict funnel when asked', async () => {
    const result = await CREATE_FUNNEL_TOOL.execute({ name: 'Signup', steps: STEPS, isStrict: true }, target);

    expect(createFunnelForDashboard).toHaveBeenCalledWith(expect.objectContaining({ isStrict: true }));
    expect(result).toMatchObject({ isStrict: true });
  });

  it('saves on the target dashboard whatever dashboardId the input names', async () => {
    await CREATE_FUNNEL_TOOL.execute(
      { name: 'Signup', steps: STEPS, dashboardId: 'cmother00000uzdk00000001' },
      target,
    );

    expect(createFunnelForDashboard).toHaveBeenCalledWith(
      expect.objectContaining({ dashboardId: target.dashboardId }),
    );
  });

  it.each([
    ['an empty filter value', ['']],
    ['an empty value next to others', ['', '/pricing']],
  ])('refuses %s, like funnel_preview', async (_, values) => {
    const steps = [STEPS[0], { name: 'Pricing', filters: [{ column: 'url', operator: '=', values }] }];

    await expect(CREATE_FUNNEL_TOOL.execute({ name: 'Signup', steps }, target)).rejects.toThrow(
      'Filter values cannot be empty',
    );
    expect(createFunnelForDashboard).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty name', { name: '', steps: STEPS }],
    ['a single step', { name: 'Signup', steps: [STEPS[0]] }],
    ['a step without filters', { name: 'Signup', steps: [STEPS[0], { name: 'Pricing', filters: [] }] }],
  ])('refuses %s', async (_, params) => {
    await expect(CREATE_FUNNEL_TOOL.execute(params, target)).rejects.toThrow();
    expect(createFunnelForDashboard).not.toHaveBeenCalled();
  });
});
