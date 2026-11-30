import { McpQueryInputSchema } from '@/mcp/entities/mcp.entities';
import { queryEvents } from '@/services/analytics/query.service';

export async function executeQuery(rawInput: unknown, siteId: string) {
  return queryEvents(McpQueryInputSchema.parse(rawInput), siteId);
}
