import { writeScopesIn, type McpWriteScope } from '@/mcp/auth/scopes';
import { ANNOTATION_WRITE_TOOLS } from '@/mcp/tools/write/annotations';
import { ERROR_WRITE_TOOLS } from '@/mcp/tools/write/errors';
import { FUNNEL_WRITE_TOOLS } from '@/mcp/tools/write/funnels';
import type { WriteTool } from '@/mcp/tools/write/types';

/** Every write tool, one file per family. createMcpServer registers them all, for every credential. */
export const WRITE_TOOLS: readonly WriteTool[] = [
  ...FUNNEL_WRITE_TOOLS,
  ...ANNOTATION_WRITE_TOOLS,
  ...ERROR_WRITE_TOOLS,
];

/** The write scopes some tool needs, in registry order: consent and the token dialog offer only these. */
export function offeredWriteScopes(): McpWriteScope[] {
  return writeScopesIn(WRITE_TOOLS.map((tool) => tool.scope));
}
