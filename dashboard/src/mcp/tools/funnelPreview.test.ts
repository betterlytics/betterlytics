import { describe, it, expect, vi } from 'vitest';

vi.mock('@/services/analytics/funnels.service', () => ({
  getFunnelPreviewData: vi.fn(),
}));

import { McpFunnelPreviewInputSchema } from '@/mcp/tools/funnelPreview';

describe('McpFunnelPreviewInputSchema', () => {
  const validSteps = [
    { name: 'Homepage', filters: [{ column: 'url' as const, operator: '=' as const, values: ['/'] }] },
    { name: 'Pricing', filters: [{ column: 'url' as const, operator: '=' as const, values: ['/pricing'] }] },
  ];

  it('accepts valid input with required fields', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: validSteps,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.isStrict).toBe(false);
    }
  });

  it('rejects fewer than 2 steps', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: [validSteps[0]],
    });
    expect(result.success).toBe(false);
  });

  it('rejects steps with empty name', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: [
        { name: '', filters: [{ column: 'url', operator: '=', values: ['/'] }] },
        { name: 'Pricing', filters: [{ column: 'url', operator: '=', values: ['/pricing'] }] },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('accepts custom time range with dates', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: 'custom',
      timezone: 'UTC',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      steps: validSteps,
      isStrict: true,
    });
    expect(result.success).toBe(true);
  });

  it('rejects custom time range without dates', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: 'custom',
      timezone: 'UTC',
      steps: validSteps,
    });
    expect(result.success).toBe(false);
  });

  it('accepts a step with multiple filters (AND-logic)', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: [
        {
          name: 'Pricing from DK',
          filters: [
            { column: 'url', operator: '=', values: ['/pricing'] },
            { column: 'country_code', operator: '=', values: ['DK'] },
          ],
        },
        validSteps[1],
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.steps[0].filters).toHaveLength(2);
    }
  });

  it('rejects a step with zero filters', () => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: [{ name: 'Homepage', filters: [] }, validSteps[1]],
    });
    expect(result.success).toBe(false);
  });

  it.each([[['']], [['', '/pricing']]])('rejects an empty filter value in %j, as create_funnel does', (values) => {
    const result = McpFunnelPreviewInputSchema.safeParse({
      timeRange: '7d',
      timezone: 'UTC',
      steps: [validSteps[0], { name: 'Pricing', filters: [{ column: 'url', operator: '=', values }] }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['Filter values cannot be empty']);
  });
});
