import { z } from 'zod';
import { createDocument } from 'zod-openapi';
import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { QUERY_TIME_LIMIT_SECONDS, QueryMetaSchema, QueryResultSchema } from '@/entities/analytics/query.entities';
import { QueryTimeoutError } from '@/lib/exceptions';
import { STATS_API_DOCS_URL } from '@/constants/statsApi';
import { STATS_API_REQUESTS_PER_WINDOW } from '@/lib/stats-api/rate-limit';

const QueryResponseSchema = z
  .object({
    results: QueryResultSchema.meta({
      description:
        "One row per group, or per date in a time series. Each row has a key for every requested dimension and metric, plus date in a time series. Values are numbers or strings, or null when there is no value. A day row's date is the local date in the timezone, e.g. 2026-12-11; an hour or minute row's date is its local start time with the UTC offset, e.g. 2026-10-25T02:00:00+01:00.",
    }),
    meta: QueryMetaSchema.meta({ description: 'What ran: the range, time zone and bucket size, and the page.' }),
  })
  .meta({ id: 'QueryResponse' });

const ErrorSchema = z
  .object({ error: z.string().meta({ description: 'What went wrong.' }) })
  .meta({ id: 'Error' });

const InvalidQueryErrorSchema = ErrorSchema.extend({
  issues: z
    .array(
      z.object({
        path: z.string().meta({ description: 'The field the problem is about, dot separated, e.g. metrics.0.' }),
        message: z.string(),
      }),
    )
    .optional()
    .meta({ description: 'Each problem with the query. Left out when the body is not valid JSON.' }),
}).meta({ id: 'InvalidQueryError' });

function errorResponse(description: string, schema: z.ZodType = ErrorSchema, example?: unknown) {
  return { description, content: { 'application/json': { schema, example } } };
}

export function createStatsApiDocument() {
  return createDocument({
    openapi: '3.1.0',
    info: {
      title: 'Betterlytics Stats API',
      version: '1.0.0',
      description: `Query a dashboard's analytics over HTTP with a dashboard API key. Guide: ${STATS_API_DOCS_URL}`,
    },
    servers: [
      {
        url: '{baseUrl}',
        description: 'Betterlytics Cloud, or the URL of your self-hosted instance',
        variables: { baseUrl: { default: 'https://betterlytics.io' } },
      },
    ],
    security: [{ dashboardApiKey: [] }],
    components: {
      securitySchemes: {
        dashboardApiKey: {
          type: 'http',
          scheme: 'bearer',
          description:
            'A dashboard API key (bla_...), created under Dashboard > Settings > API. Personal access tokens and MCP tokens are refused.',
        },
      },
    },
    paths: {
      '/api/v1/query': {
        post: {
          operationId: 'query',
          summary: 'Query analytics',
          description:
            "Runs a query on the dashboard of the API key, the same query as the query tool of the MCP server. Each metric is read from the table that holds it: event metrics from the dashboard's events, session metrics from its sessions, and a request with both gets one row per date and group with all of them.",
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: StatsApiQuerySchema,
                examples: {
                  overview: {
                    summary: 'Overview totals',
                    value: {
                      metrics: ['visitors', 'pageviews', 'bounce_rate', 'avg_session_duration'],
                      timeRange: '28d',
                      timezone: 'Europe/Berlin',
                    },
                  },
                  pages: {
                    summary: 'Top pages',
                    value: {
                      metrics: ['visitors', 'pageviews'],
                      dimensions: ['page'],
                      timeRange: '28d',
                      timezone: 'Europe/Berlin',
                      limit: 10,
                    },
                  },
                  landingPages: {
                    summary: 'Landing pages on mobile',
                    value: {
                      metrics: ['sessions', 'bounce_rate', 'avg_session_duration'],
                      dimensions: ['entry_page'],
                      filters: [{ dimension: 'device_type', operator: 'is', values: ['mobile'] }],
                      timeRange: '28d',
                      timezone: 'Europe/Berlin',
                      limit: 20,
                    },
                  },
                  series: {
                    summary: 'Daily series',
                    value: {
                      metrics: ['visitors', 'pageviews'],
                      granularity: 'day',
                      timeRange: 'custom',
                      startDate: '2026-12-11',
                      endDate: '2026-12-13',
                      timezone: 'Europe/Berlin',
                    },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: 'The query ran.',
              content: {
                'application/json': {
                  schema: QueryResponseSchema,
                  example: {
                    results: [
                      { date: '2026-12-11', visitors: 39, pageviews: 144 },
                      { date: '2026-12-12', visitors: 27, pageviews: 120 },
                      { date: '2026-12-13', visitors: 31, pageviews: 98 },
                    ],
                    meta: {
                      range: { start: '2026-12-11T00:00:00+01:00', end: '2026-12-13T23:59:59+01:00' },
                      timezone: 'Europe/Berlin',
                      granularity: 'day',
                      limit: 1000,
                      offset: 0,
                      hasMore: false,
                    },
                  },
                },
              },
            },
            '400': {
              ...errorResponse('The body is not valid JSON, or the query is invalid.', InvalidQueryErrorSchema, {
                error: 'Invalid query',
                issues: [
                  {
                    path: 'metrics.0',
                    message:
                      "pageviews can't be broken down by entry_page: pageviews counts events, and entry_page belongs to the whole session. Use pages_per_session for the pages viewed per session by entry_page.",
                  },
                  { path: 'startDate', message: 'startDate must be before or equal to endDate' },
                ],
              }),
            },
            '401': {
              ...errorResponse(
                'The key is missing, unknown, revoked or expired, belongs to a deleted dashboard, or is not a dashboard API key.',
              ),
              headers: {
                'WWW-Authenticate': {
                  description: 'The bearer challenge, with error="invalid_token" when a key was sent.',
                  required: true,
                  schema: { type: 'string' },
                },
              },
            },
            '429': {
              ...errorResponse(
                `The dashboard is over its rate limit of ${STATS_API_REQUESTS_PER_WINDOW} requests per minute.`,
              ),
              headers: {
                'Retry-After': {
                  description: 'Seconds to wait before the next request.',
                  required: true,
                  schema: { type: 'integer', minimum: 1 },
                },
              },
            },
            '500': errorResponse('The request failed on our side. Try again later.'),
            '504': errorResponse(
              `The query ran longer than ${QUERY_TIME_LIMIT_SECONDS} seconds and was stopped. The same query will time out again; narrow it first.`,
              ErrorSchema,
              { error: new QueryTimeoutError(QUERY_TIME_LIMIT_SECONDS).message },
            ),
          },
        },
      },
    },
  });
}
