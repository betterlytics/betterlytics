import { McpQueryInputSchema, McpQueryResultSchema } from '@/mcp/entities/mcp.entities';
import { buildQuery } from '@/mcp/query-builder/builder';
import { parseToolInput } from '@/mcp/utils/parseToolInput';
import { clickhouse } from '@/lib/clickhouse';

export async function executeQuery(rawInput: unknown, siteId: string) {
  const input = parseToolInput(McpQueryInputSchema, rawInput);
  const { taggedSql, taggedParams } = buildQuery(input, siteId);

  const result = await clickhouse
    .query(taggedSql, { params: taggedParams })
    .toPromise();

  return McpQueryResultSchema.parse(result);
}
