import { createHash } from 'crypto';
import { trace, SpanStatusCode } from '@opentelemetry/api';
import { env } from '@/lib/env';
import type { QueryCursorLike, ClickHouseAdapterClient, AdapterQueryOptions } from '@/lib/clickhouse';
import type { AdapterCommandOptions } from '@/lib/clickhouseAdapter';

const tracer = trace.getTracer('dashboard');

function sanitizeStatement(statement: string, maxLength: number = 2000): string {
  const condensed = statement.replace(/\s+/g, ' ').trim();
  return condensed.length > maxLength ? condensed.slice(0, maxLength) : condensed;
}

function normalizeQuery(sql: string): { hash: string; normalized: string } {
  const normalized = sql
    .replace(/\s+/g, ' ')
    .replace(/'(?:[^'\\]|\\.)*'/g, '?')
    .replace(/\b\d+(\.\d+)?\b/g, '?')
    .replace(/\(\s*\?(?:\s*,\s*\?)+\s*\)/g, '(?)')
    .trim();

  const hash = createHash('sha256').update(normalized).digest('hex').slice(0, 8);
  const truncated = normalized.length > 200 ? normalized.slice(0, 200) + '…' : normalized;
  return { hash, normalized: truncated };
}

function inferOperation(statement: string): string {
  const firstWord = statement.trim().split(/\s+/)[0]?.toUpperCase();
  switch (firstWord) {
    case 'SELECT':
    case 'INSERT':
    case 'UPDATE':
    case 'DELETE':
    case 'CREATE':
    case 'ALTER':
      return firstWord;
    default:
      return 'QUERY';
  }
}

export function instrumentClickHouse<T extends ClickHouseAdapterClient>(
  client: T,
  options?: { dbName?: string },
): T {
  if (!env.ENABLE_MONITORING) return client;

  const dbName = options?.dbName ?? 'default';

  function traced<R>(
    sql: string,
    run: () => Promise<R>,
    attributes: Record<string, string | number> = {},
  ): Promise<R> {
    const operation = inferOperation(sql);
    const { hash: queryHash, normalized: queryNormalized } = normalizeQuery(sql);

    return tracer.startActiveSpan(`db.clickhouse.${operation.toLowerCase()}`, async (span) => {
      span.setAttributes({
        'db.system': 'clickhouse',
        'db.operation': operation,
        'db.name': dbName,
        'db.statement': sanitizeStatement(sql),
        'db.query.name': queryHash,
        'db.query.normalized': queryNormalized,
        ...attributes,
      });
      try {
        const out = await run();
        span.setStatus({ code: SpanStatusCode.OK });
        return out;
      } catch (e) {
        const err = e as Error;
        span.recordException(err);
        span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
        throw err;
      } finally {
        span.end();
      }
    });
  }

  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop === 'query') {
        return function (sql: string, reqParams?: AdapterQueryOptions): QueryCursorLike {
          const cursor = (target.query as T['query']).call(target, sql, reqParams) as QueryCursorLike;
          return { toPromise: () => traced(sql, () => cursor.toPromise()) };
        };
      }

      if (prop === 'command') {
        return function (sql: string, reqParams?: AdapterCommandOptions): Promise<void> {
          return traced(sql, () => (target.command as T['command']).call(target, sql, reqParams));
        };
      }

      if (prop === 'insert') {
        return function (table: string, rows: Record<string, unknown>[]): Promise<void> {
          // Only the table and the number of rows: the rows themselves can hold amounts and customer ids
          return traced(`INSERT INTO ${table}`, () => (target.insert as T['insert']).call(target, table, rows), {
            'db.rows': rows.length,
          });
        };
      }

      return Reflect.get(target, prop, receiver);
    },
  }) as T;
}
