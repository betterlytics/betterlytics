import { McpQueryInputSchema } from '@/mcp/entities/mcp.entities';
import { queryAnalytics } from '@/services/analytics/query.service';
import type { QueryResult } from '@/entities/analytics/query.entities';

/** MCP query and query_sessions. Each row keeps the names the caller sent, deprecated ones included. */
export async function executeQuery(rawInput: unknown, siteId: string): Promise<QueryResult> {
  const { query, sentNames } = McpQueryInputSchema.parse(rawInput);
  const rows = await queryAnalytics(query, siteId);
  return rows.map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [sentNames[key] ?? key, value])),
  );
}
