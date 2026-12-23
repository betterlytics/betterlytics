import { z } from 'zod';
import { McpDateRangeSchema, McpFiltersSchema, customDateRangeRefinement, dateOrderRefinement } from '@/mcp/entities/mcp.entities';
import { resolveTimeRange } from '@/mcp/utils/resolveTimeRange';
import { buildSiteQuery } from '@/mcp/utils/buildSiteQuery';
import { getUserJourneyForSankeyDiagram } from '@/services/analytics/userJourney.service';

const McpUserJourneysInputBaseSchema = McpDateRangeSchema.extend({
  filters: McpFiltersSchema,
  maxSteps: z
    .number()
    .int()
    .min(2)
    .max(10)
    .optional()
    .default(3)
    .describe('Maximum journey depth (number of page transitions). Defaults to 3.'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .default(50)
    .describe('Max number of top unique paths to include. Defaults to 50.'),
});

export const McpUserJourneysInputSchema = McpUserJourneysInputBaseSchema
  .refine(customDateRangeRefinement.check, customDateRangeRefinement)
  .refine(dateOrderRefinement.check, dateOrderRefinement);

export async function executeUserJourneys(rawInput: unknown, siteId: string) {
  const input = McpUserJourneysInputSchema.parse(rawInput);
  const timeRange = resolveTimeRange(input);

  const filters = (input.filters ?? []).map((f, i) => ({ ...f, id: `mcp_filter_${i}` }));

  const siteQuery = buildSiteQuery({
    siteId,
    timeRange,
    timezone: input.timezone,
    queryFilters: filters,
    // The dashboard counts pages, this tool counts the transitions between them
    userJourney: { numberOfSteps: input.maxSteps + 1, numberOfJourneys: input.limit, stepFilters: {} },
  });

  return getUserJourneyForSankeyDiagram(siteQuery, input.limit);
}
