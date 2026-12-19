import type { z } from 'zod';
import { UserException } from '@/lib/exceptions';

/**
 * Parses what the agent sent. A mismatch is the agent's to fix, so its messages reach the agent; any other failed
 * parse is our bug, which the agent only sees as an unexpected error.
 */
export function parseToolInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserException(parsed.error.issues.map((issue) => issue.message).join('; '));
  return parsed.data;
}
