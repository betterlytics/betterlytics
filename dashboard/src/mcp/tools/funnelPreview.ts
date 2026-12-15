import { z } from 'zod';
import { McpDateRangeSchema, customDateRangeRefinement, dateOrderRefinement } from '@/mcp/entities/mcp.entities';
import { FilterColumnSchema, FILTER_OPERATORS } from '@/entities/analytics/filter.entities';
import { parseToolInput } from '@/mcp/utils/parseToolInput';
import { resolveTimeRange } from '@/mcp/utils/resolveTimeRange';
import { getFunnelPreviewData } from '@/services/analytics/funnels.service';

const McpFunnelFilterSchema = z.object({
  column: FilterColumnSchema,
  operator: z.enum(FILTER_OPERATORS),
  // The funnel query skips a filter with an empty value, but saving strips the value and keeps the filter.
  values: z.array(z.string().min(1, 'Filter values cannot be empty')).min(1),
});

const McpFunnelStepSchema = z.object({
  name: z.string().min(1, 'Step name is required'),
  filters: z.array(McpFunnelFilterSchema).min(1).describe('Filters for this step (AND logic between filters)'),
});

// Shared by funnel_preview and create_funnel, so a saved funnel counts what its preview did.
export const McpFunnelStepsSchema = z
  .array(McpFunnelStepSchema)
  .min(2, 'At least 2 funnel steps are required')
  .describe(
    'Ordered funnel steps (min 2). Each step has a name and filters, e.g. { "name": "Pricing", "filters": [{ "column": "url", "operator": "=", "values": ["/pricing"] }] }.',
  );

export const McpFunnelIsStrictSchema = z
  .boolean()
  .optional()
  .default(false)
  .describe('If true, steps must occur sequentially without other pages in between. Defaults to false.');

const McpFunnelPreviewInputBaseSchema = McpDateRangeSchema.extend({
  steps: McpFunnelStepsSchema,
  isStrict: McpFunnelIsStrictSchema,
});

export const McpFunnelPreviewInputSchema = McpFunnelPreviewInputBaseSchema
  .refine(customDateRangeRefinement.check, customDateRangeRefinement)
  .refine(dateOrderRefinement.check, dateOrderRefinement);

export async function executeFunnelPreview(rawInput: unknown, siteId: string) {
  const input = parseToolInput(McpFunnelPreviewInputSchema, rawInput);
  const { start, end } = resolveTimeRange(input);

  const funnelSteps = input.steps.map((step, i) => ({
    id: `mcp_funnel_step_${i}`,
    name: step.name,
    filters: step.filters.map((filter, j) => ({
      ...filter,
      id: `mcp_funnel_step_${i}_filter_${j}`,
    })),
  }));

  return getFunnelPreviewData(siteId, start, end, funnelSteps, input.isStrict);
}
