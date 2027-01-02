import { z } from 'zod';
import { CreateFunnelSchema } from '@/entities/analytics/funnels.entities';
import { McpFunnelIsStrictSchema, McpFunnelStepsSchema } from '@/mcp/tools/funnelPreview';
import { CREATE_ONLY, type WriteTool } from '@/mcp/tools/write/types';
import { dashboardUrl } from '@/mcp/utils/dashboardUrl';
import { parseToolInput } from '@/mcp/utils/parseToolInput';
import { createFunnelForDashboard } from '@/services/analytics/funnels.service';

export const McpCreateFunnelInputSchema = z.object({
  name: z.string().min(1, 'Funnel name is required').describe('Name of the funnel, shown on the funnels page.'),
  steps: McpFunnelStepsSchema,
  isStrict: McpFunnelIsStrictSchema,
});

const DESCRIPTION =
  'Save a funnel on the dashboard: a name plus the same steps and isStrict as funnel_preview. Preview it with funnel_preview first: the saved funnel shows on the funnels page and in list_funnels with the same numbers for the same time range and timezone. Returns the funnel id and a link to the funnels page.';

export const CREATE_FUNNEL_TOOL: WriteTool = {
  name: 'create_funnel',
  title: 'Create funnel',
  description: DESCRIPTION,
  inputSchema: McpCreateFunnelInputSchema,
  scope: 'funnels:write',
  annotations: CREATE_ONLY,
  describe: {
    description: DESCRIPTION,
    inputs: [
      {
        name: 'name',
        type: 'string',
        required: true,
        description: 'Name of the funnel, shown on the funnels page.',
      },
      {
        name: 'steps',
        type: 'array',
        required: true,
        description:
          'Ordered funnel steps (min 2). Each: { name, filters: [{ column, operator, values }] } using filterColumns and filterOperators above. A step matches when all its filters match. Values cannot be empty.',
      },
      {
        name: 'isStrict',
        type: 'boolean',
        required: false,
        description:
          'If true, steps must occur sequentially without other pages in between. Defaults to false, as in funnel_preview.',
      },
    ],
  },
  async execute(params, target) {
    const { name, steps, isStrict } = parseToolInput(McpCreateFunnelInputSchema, params);
    const funnel = await createFunnelForDashboard(
      parseToolInput(CreateFunnelSchema, { name, dashboardId: target.dashboardId, isStrict, funnelSteps: steps }),
    );
    return {
      id: funnel.id,
      name: funnel.name,
      isStrict: funnel.isStrict,
      url: dashboardUrl(target.dashboardId, 'funnels'),
    };
  },
};
