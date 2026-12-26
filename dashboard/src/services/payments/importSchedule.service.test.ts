import { beforeEach, describe, expect, it, vi } from 'vitest';
import { register } from 'prom-client';
import { createConnection } from './providers/testing/memoryStore';

const mocks = vi.hoisted(() => ({
  findConnectionsWithData: vi.fn(),
  deleteConnectionData: vi.fn(),
  findAllPaymentConnections: vi.fn(),
  enqueueJob: vi.fn(),
}));
vi.mock('@/repositories/clickhouse/payments.repository', () => mocks);
vi.mock('@/repositories/postgres/paymentConnection.repository', () => mocks);
vi.mock('@/worker/queue', () => mocks);

import { scanPaymentConnections } from './importSchedule.service';

const working = createConnection({ id: 'working', importedUntil: new Date('2026-12-26T11:50:00Z') });
const slow = createConnection({ id: 'slow', importedUntil: new Date('2026-12-26T11:00:00Z') });
const broken = createConnection({ id: 'broken', status: 'needs_attention', problem: 'invalid_credentials' });

beforeEach(() => {
  vi.clearAllMocks();
  register.resetMetrics();
  mocks.findConnectionsWithData.mockResolvedValue([]);
  mocks.findAllPaymentConnections.mockResolvedValue([working, slow, broken]);
});

const queued = () => mocks.enqueueJob.mock.calls.map(([name, payload, options]) => [name, payload, options]);

describe('scanPaymentConnections', () => {
  it('queues one import per connection, and tries broken keys once an hour', async () => {
    await scanPaymentConnections(new Date('2026-12-26T12:05:00Z'));
    expect(queued()).toEqual([
      ['payment-import', { connectionId: 'working' }, { singletonKey: 'working' }],
      ['payment-import', { connectionId: 'slow' }, { singletonKey: 'slow' }],
    ]);

    mocks.enqueueJob.mockClear();
    await scanPaymentConnections(new Date('2026-12-26T13:00:30Z'));
    expect(queued().map(([, payload]) => payload)).toContainEqual({ connectionId: 'broken' });
  });

  it('deletes the payments of connections that are gone, and no others', async () => {
    mocks.findConnectionsWithData.mockResolvedValue([
      { siteId: 'site-1', id: 'working' },
      { siteId: 'site-2', id: 'gone' },
    ]);
    await scanPaymentConnections(new Date('2026-12-26T12:05:00Z'));
    expect(mocks.deleteConnectionData).toHaveBeenCalledExactlyOnceWith([{ siteId: 'site-2', id: 'gone' }]);
  });

  it('measures how many connections work and how far behind the slowest one is', async () => {
    await scanPaymentConnections(new Date('2026-12-26T12:00:00Z'));
    const metrics = await register.metrics();

    expect(metrics).toContain('payment_connections{provider="stripe",status="ok"} 2');
    expect(metrics).toContain('payment_connections{provider="stripe",status="needs_attention"} 1');
    expect(metrics).toContain('payment_connections{provider="polar",status="ok"} 0');
    expect(metrics).toContain('payment_import_delay_seconds{provider="stripe"} 3600');
    expect(metrics).toContain('payment_import_delay_seconds{provider="polar"} 0');
  });
});
