import { CREATE_ANNOTATION_TOOL } from '@/mcp/tools/write/createAnnotation';
import { CREATE_FUNNEL_TOOL } from '@/mcp/tools/write/createFunnel';
import type { WriteTool } from '@/mcp/tools/write/types';
import { UPDATE_ERROR_STATUS_TOOL } from '@/mcp/tools/write/updateErrorStatus';

export const WRITE_TOOLS: readonly WriteTool[] = [
  CREATE_FUNNEL_TOOL,
  CREATE_ANNOTATION_TOOL,
  UPDATE_ERROR_STATUS_TOOL,
];
