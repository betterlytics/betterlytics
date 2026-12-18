import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';

const repository = vi.hoisted(() => ({
  createMcpAuditLogEntries: vi.fn(),
}));

vi.mock('@/repositories/postgres/mcpAuditLog.repository', () => repository);
vi.mock('next/server', () => ({
  after: (task: () => Promise<void>) => {
    void task();
  },
}));

import { UNEXPECTED_ERROR_MESSAGE } from '@/entities/dashboard/mcpAuditLog.entities';
import { UserException } from '@/lib/exceptions';
import { recordToolCall } from '@/mcp/audit-log';
import { runTool, ToolRefusal, type RecordToolCall, type ToolCall } from '@/mcp/run-tool';
import { testMcpContext } from '@/mcp/test-utils/mcpContext';
import { parseToolInput } from '@/mcp/utils/parseToolInput';

const CALL: ToolCall = {
  context: testMcpContext(),
  tool: 'query',
  access: 'read',
  dashboardId: undefined,
  args: { timeRange: '7d' },
};

let record: ReturnType<typeof vi.fn<RecordToolCall>>;

beforeEach(() => {
  vi.clearAllMocks();
  record = vi.fn<RecordToolCall>(() => {});
  repository.createMcpAuditLogEntries.mockResolvedValue(undefined);
});

describe('runTool', () => {
  it('answers the result as JSON and records the success with its duration', async () => {
    const result = await runTool(CALL, () => ({ visitors: 3 }), record);

    expect(result).toEqual({ content: [{ type: 'text', text: JSON.stringify({ visitors: 3 }, null, 2) }] });
    expect(record).toHaveBeenCalledWith(CALL, {
      outcome: 'success',
      result: { visitors: 3 },
      durationMs: expect.any(Number),
    });
  });

  it('answers an error a tool raises on purpose as a tool error and records it as an error', async () => {
    const result = await runTool(
      CALL,
      () => {
        throw new UserException('Dashboard not found');
      },
      record,
    );

    expect(result).toEqual({ content: [{ type: 'text', text: 'Error: Dashboard not found' }], isError: true });
    expect(record).toHaveBeenCalledWith(CALL, {
      outcome: 'error',
      error: 'Dashboard not found',
      internal: false,
      durationMs: expect.any(Number),
    });
  });

  it('hides an unexpected error from the agent and records its raw text', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const raw = 'Invalid `prisma.funnel.create()` invocation: Unique constraint failed on the fields: (`id`)';

    const result = await runTool(
      CALL,
      () => {
        throw new Error(raw);
      },
      record,
    );

    expect(result).toEqual({
      content: [{ type: 'text', text: `Error: ${UNEXPECTED_ERROR_MESSAGE}` }],
      isError: true,
    });
    expect(record).toHaveBeenCalledWith(CALL, {
      outcome: 'error',
      error: raw,
      internal: true,
      durationMs: expect.any(Number),
    });
    expect(logged).toHaveBeenCalledWith('MCP tool query failed:', expect.objectContaining({ message: raw }));
  });

  it('records the causes of an error without a message one per line, else its name', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const refused = new AggregateError([
      new Error('connect ECONNREFUSED ::1:8123'),
      new Error('connect ECONNREFUSED 127.0.0.1:8123'),
    ]);

    await runTool(
      CALL,
      () => {
        throw refused;
      },
      record,
    );
    await runTool(
      CALL,
      () => {
        throw new TypeError();
      },
      record,
    );

    expect(record.mock.calls.map(([, outcome]) => outcome.outcome === 'error' && outcome.error)).toEqual([
      'connect ECONNREFUSED ::1:8123\nconnect ECONNREFUSED 127.0.0.1:8123',
      'TypeError',
    ]);
  });

  it('answers the messages of invalid input', async () => {
    const result = await runTool(CALL, () =>
      parseToolInput(z.object({ metrics: z.array(z.string()).min(1, 'Pick a metric') }), { metrics: [] }),
    );

    expect(result).toEqual({ content: [{ type: 'text', text: 'Error: Pick a metric' }], isError: true });
  });

  it('hides a failed check on our own data and records its messages', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await runTool(
      CALL,
      () => z.object({ visitors: z.number('Expected a number') }).parse({ visitors: '12' }),
      record,
    );

    expect(result).toEqual({
      content: [{ type: 'text', text: `Error: ${UNEXPECTED_ERROR_MESSAGE}` }],
      isError: true,
    });
    expect(record).toHaveBeenCalledWith(CALL, {
      outcome: 'error',
      error: 'Expected a number',
      internal: true,
      durationMs: expect.any(Number),
    });
    expect(logged).toHaveBeenCalledWith('MCP tool query failed:', expect.any(z.ZodError));
  });

  it('answers a refusal like any error and records it as refused, with its reason', async () => {
    const result = await runTool(
      CALL,
      () => {
        throw new ToolRefusal("This token doesn't have the permission.", 'missing_scope');
      },
      record,
    );

    expect(result).toEqual({
      content: [{ type: 'text', text: "Error: This token doesn't have the permission." }],
      isError: true,
    });
    expect(record).toHaveBeenCalledWith(CALL, {
      outcome: 'refused',
      reason: 'missing_scope',
      error: "This token doesn't have the permission.",
      durationMs: expect.any(Number),
    });
  });

  it('records each message of a failed check on our own data on its own line', async () => {
    await runTool(
      CALL,
      () =>
        z
          .object({ metrics: z.array(z.string()).min(1, 'Pick a metric'), timezone: z.string('Pick a timezone') })
          .parse({ metrics: [] }),
      record,
    );

    expect(record).toHaveBeenCalledWith(
      CALL,
      expect.objectContaining({ outcome: 'error', error: 'Pick a metric\nPick a timezone' }),
    );
  });

  it('answers the same without a recorder', async () => {
    await expect(runTool(CALL, () => ({ ok: true }))).resolves.toEqual(
      await runTool(CALL, () => ({ ok: true }), record),
    );
  });

  it('answers the same when the audit log cannot be written', async () => {
    repository.createMcpAuditLogEntries.mockRejectedValue(new Error('relation "McpAuditLog" does not exist'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fail = () => {
      throw new Error('Dashboard not found');
    };

    const recordToRepository: RecordToolCall = (call, outcome) =>
      recordToolCall(call, outcome, { userAgent: null, traceId: null });

    for (const fn of [() => ({ ok: true }), fail]) {
      await expect(runTool(CALL, fn, recordToRepository)).resolves.toEqual(await runTool(CALL, fn));
    }
    await vi.waitFor(() => expect(repository.createMcpAuditLogEntries).toHaveBeenCalledTimes(2));
  });

  it('answers the same when the recorder throws', async () => {
    const throwing = vi.fn<RecordToolCall>(() => {
      throw new Error('recorder broke');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fail = () => {
      throw new Error('Dashboard not found');
    };

    for (const fn of [() => ({ ok: true }), fail]) {
      await expect(runTool(CALL, fn, throwing)).resolves.toEqual(await runTool(CALL, fn));
    }
    expect(throwing).toHaveBeenCalledTimes(2);
  });
});
