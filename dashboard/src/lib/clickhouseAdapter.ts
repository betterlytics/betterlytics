import { createClient, type ClickHouseClient, type DataFormat } from '@clickhouse/client';

export interface AdapterQueryOptions {
  params?: Record<string, unknown>;
  format?: DataFormat;
}

export interface QueryCursorLike {
  toPromise: () => Promise<unknown[]>;
}

export interface QueryStreamRow {
  text: string;
}

export interface AdapterCommandOptions {
  params?: Record<string, unknown>;
}

export interface ClickHouseAdapterClient {
  query: (sql: string, reqParams?: AdapterQueryOptions) => QueryCursorLike;
  command: (sql: string, reqParams?: AdapterCommandOptions) => Promise<void>;
  insert: (table: string, rows: Record<string, unknown>[]) => Promise<void>;
  // Object-mode batches of rows, raw text without the trailing newline. The two
  // observability Proxies only intercept 'query', so this is uninstrumented and unlimited.
  queryStream: (sql: string, reqParams: AdapterQueryOptions) => Promise<AsyncIterable<QueryStreamRow[]>>;
}

interface AdapterConfig {
  url: string;
  username: string;
  password: string;
  streamMaxOpenConnections?: number;
}

export function createClickHouseAdapter(config: AdapterConfig): ClickHouseAdapterClient {
  const connect = (maxOpenConnections?: number): ClickHouseClient =>
    createClient({
      url: config.url,
      username: config.username,
      password: config.password,
      request_timeout: 30_000,
      max_open_connections: maxOpenConnections,
      compression: {
        request: false,
        response: true,
      },
      clickhouse_settings: {
        output_format_json_quote_64bit_integers: 0,
        cancel_http_readonly_queries_on_client_close: 1,
      },
    });
  const client = connect();
  // A stream holds its socket until the browser has read everything, so streams get their
  // own pool and slow viewers cannot starve dashboard queries. Lazy: the worker never streams.
  let streamClient: ClickHouseClient | undefined;

  return {
    query(sql: string, reqParams?: AdapterQueryOptions): QueryCursorLike {
      const params = reqParams?.params ?? {};
      const format = reqParams?.format ?? 'JSONEachRow';

      return {
        async toPromise(): Promise<unknown[]> {
          const resultSet = await client.query({
            query: sql,
            query_params: params,
            format,
          });
          return (await resultSet.json()) as unknown[];
        },
      };
    },
    async command(sql: string, reqParams?: AdapterCommandOptions): Promise<void> {
      await client.command({
        query: sql,
        query_params: reqParams?.params ?? {},
      });
    },
    async insert(table: string, rows: Record<string, unknown>[]): Promise<void> {
      if (rows.length === 0) return;
      await client.insert({ table, values: rows, format: 'JSONEachRow' });
    },
    async queryStream(sql: string, reqParams: AdapterQueryOptions): Promise<AsyncIterable<QueryStreamRow[]>> {
      streamClient ??= connect(config.streamMaxOpenConnections);
      const resultSet = await streamClient.query({
        query: sql,
        query_params: reqParams.params ?? {},
        format: reqParams.format ?? 'JSONEachRow',
      });
      return resultSet.stream();
    },
  };
}
