import { z } from 'zod';
import { createDocument } from 'zod-openapi';
import { STATS_API_QUERY_KINDS, StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { QUERY_TIME_LIMIT_SECONDS, QueryResultSchema } from '@/entities/analytics/query.entities';
import { QueryTimeoutError } from '@/lib/exceptions';
import { STATS_API_DOCS_URL } from '@/constants/statsApi';
import { STATS_API_REQUESTS_PER_WINDOW } from '@/lib/stats-api/rate-limit';

const QueryResponseSchema = z
  .object({
    kind: z.enum(STATS_API_QUERY_KINDS).meta({ description: 'The kind of the query.' }),
    results: QueryResultSchema.meta({
      description:
        'One row per group, or per date in a time series. Each row has a key for every requested dimension and metric, plus date in a time series. Values are numbers or strings, or null when there is no value.',
    }),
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
            'Runs an events or a sessions query on the dashboard of the API key, the same queries as the query and query_sessions tools of the MCP server.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: StatsApiQuerySchema,
                examples: {
                  events: {
                    summary: 'Events by device',
                    value: {
                      kind: 'events',
                      metrics: ['visitors', 'pageviews'],
                      dimensions: ['device_type'],
                      timeRange: '28d',
                      timezone: 'Europe/Berlin',
                    },
                  },
                  sessions: {
                    summary: 'Sessions by landing page',
                    value: {
                      kind: 'sessions',
                      metrics: ['sessions', 'bounce_rate', 'avg_visit_duration'],
                      dimensions: ['entry_page'],
                      filters: [{ column: 'device_type', operator: '=', values: ['mobile'] }],
                      timeRange: '28d',
                      timezone: 'Europe/Berlin',
                      limit: 20,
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
                    kind: 'events',
                    results: [
                      { device_type: 'desktop', visitors: 678, pageviews: 2002 },
                      { device_type: 'mobile', visitors: 443, pageviews: 1322 },
                    ],
                  },
                },
              },
            },
            '400': {
              ...errorResponse('The body is not valid JSON, or the query is invalid.', InvalidQueryErrorSchema, {
                error: 'Invalid query',
                issues: [
                  { path: 'metrics', message: 'Too small: expected array to have >=1 items' },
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
