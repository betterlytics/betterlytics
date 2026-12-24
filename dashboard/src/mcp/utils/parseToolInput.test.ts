import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { UserException } from '@/lib/exceptions';
import { parseToolInput } from '@/mcp/utils/parseToolInput';

const Schema = z.object({
  name: z
    .string()
    .min(1, 'Name the funnel')
    .transform((name) => name.trim()),
  steps: z.array(z.string()).min(2, 'Add at least two steps'),
});

describe('parseToolInput', () => {
  it('returns the parsed input', () => {
    expect(parseToolInput(Schema, { name: ' Signup ', steps: ['a', 'b'] })).toEqual({
      name: 'Signup',
      steps: ['a', 'b'],
    });
  });

  it('turns a mismatch into a message the agent can read', () => {
    expect(() => parseToolInput(Schema, { name: '', steps: ['a'] })).toThrow(
      new UserException('Name the funnel; Add at least two steps'),
    );
  });
});
