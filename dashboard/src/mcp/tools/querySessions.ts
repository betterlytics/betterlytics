import { McpQuerySessionsInputSchema } from '@/mcp/entities/mcp.entities';
import { querySessions } from '@/services/analytics/query.service';

export async function executeQuerySessions(rawInput: unknown, siteId: string) {
  return querySessions(McpQuerySessionsInputSchema.parse(rawInput), siteId);
}
