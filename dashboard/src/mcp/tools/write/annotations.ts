import { createAnnotationTool } from '@/mcp/tools/write/createAnnotation';
import type { WriteTool } from '@/mcp/tools/write/types';

export const ANNOTATION_WRITE_TOOLS: WriteTool[] = [createAnnotationTool];
