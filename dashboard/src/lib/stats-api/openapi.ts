import { z } from 'zod';
import { createDocument } from 'zod-openapi';
import { StatsApiQuerySchema } from '@/entities/analytics/statsApi.entities';
import { QueryMetaSchema, QueryResultSchema, queryRangeIssues } from '@/entities/analytics/query.entities';
import { STATS_API_DOCS_URL } from '@/constants/statsApi';
import {
  STATS_API_ERROR_CODES,
  STATS_API_ERRORS,
  STATS_API_ISSUE_CODES,
  errorBody,
  type StatsApiErrorBody,
  type StatsApiErrorCode,
} from '@/lib/stats-api/errors';

const QueryResponseSchema = z
  .object({
    results: QueryResultSchema.meta({
      description:
        "One row per group, or per date in a time series. Each row has a key for every requested dimension and metric, plus `date` in a time series. Values are numbers or strings, or `null` when there is no value. A day row's `date` is the local date in the `timezone`, e.g. `2026-12-11`, a week row's its Monday, a month row's its 1st and a year row's Jan 1; an hour or minute row's `date` is its local start time with the UTC offset, e.g. `2026-10-25T02:00:00+01:00`. The first and last week, month or year can be partial, and a series stops at the current bucket.",
    }),
    meta: QueryMetaSchema.meta({ description: 'What ran: the range, time zone and bucket size, and the page.' }),
  })
  .meta({ id: 'QueryResponse' });

const IssueSchema = z
  .object({
    code: z.enum(STATS_API_ISSUE_CODES).meta({
      description:
        "`unknown_field`: the API takes no field of that name. `invalid_value`: the value is wrong, e.g. its type, its format or an unknown name. `incompatible_fields`: the fields are valid alone but can't be combined in one query.",
    }),
    path: z.string().meta({ description: 'The field the problem is about, dot separated, e.g. `metrics.0`.' }),
    message: z.string(),
  })
  .meta({ id: 'Issue' });

// The codes of one status, so the schema of each error response lists only the codes it is sent with
function errorSchema(codes: StatsApiErrorCode[]) {
  const schema = z.object({
    error: z.string().meta({ description: 'What went wrong, in words.' }),
    code: z.enum(codes).meta({ description: 'What went wrong, as a code that stays the same.' }),
  });
  if (!codes.includes('invalid_query')) return schema;
  return schema.extend({
    issues: z
      .array(IssueSchema)
      .optional()
      .meta({ description: 'Each problem with the query, with `invalid_query`.' }),
  });
}

type StatsApiErrorStatus = (typeof STATS_API_ERRORS)[StatsApiErrorCode]['status'];

// The guide's error table in the same words: when one code, or each code and when, for a status several share
function statusDescription(codes: StatsApiErrorCode[]) {
  if (codes.length === 1) return STATS_API_ERRORS[codes[0]].when;
  return codes
    .map((code) => {
      const { when } = STATS_API_ERRORS[code];
      return `\`${code}\`: ${when.charAt(0).toLowerCase()}${when.slice(1)}`;
    })
    .join(' ');
}

const STATUS_HEADERS: Partial<Record<StatsApiErrorStatus, Record<string, object>>> = {
  401: {
    'WWW-Authenticate': {
      description: 'The `Bearer` challenge, with `error="invalid_token"` when a key was sent.',
      required: true,
      schema: { type: 'string' },
    },
  },
  405: {
    Allow: { description: 'The method the endpoint takes: `POST`.', required: true, schema: { type: 'string' } },
  },
  429: {
    'Retry-After': {
      description: 'Seconds to wait before the next request.',
      required: true,
      schema: { type: 'integer', minimum: 1 },
    },
  },
};

// Codes whose example needs more than the code's message. The guide shows the same invalid_query body.
const EXAMPLES: Partial<Record<StatsApiErrorCode, StatsApiErrorBody>> = {
  invalid_query: errorBody('invalid_query', undefined, [
    { code: 'unknown_field', path: 'dashboardId', message: 'Unknown field "dashboardId"' },
    {
      code: 'incompatible_fields',
      path: 'metrics.0',
      message:
        "bounce_rate can't be broken down by page: bounce_rate describes whole sessions, and page belongs to each event. Use entry_page to break sessions down by the page they started on.",
    },
  ]),
};

type RangeExampleQuery = Parameters<typeof queryRangeIssues>[0];

// The range rules' own messages, so an example can't drift from what the API sends
function rangeExample(summary: string, query: RangeExampleQuery) {
  const issues = queryRangeIssues(query).map(({ path, message }) => ({
    code: 'invalid_value' as const,
    path,
    message,
  }));
  return { summary: `invalid_query: ${summary}`, value: errorBody('invalid_query', undefined, issues) };
}

const RANGE_EXAMPLES = {
  invalid_query_granularity: rangeExample("a granularity the range doesn't take", {
    timeRange: '7d',
    granularity: 'minute',
  }),
  invalid_query_custom_range: rangeExample('a custom range over 5 years', {
    timeRange: 'custom',
    startDate: '2019-01-01',
    endDate: '2026-12-19',
  }),
  invalid_query_dates_with_preset: rangeExample('dates with a preset', {
    timeRange: '7d',
    startDate: '2026-01-01',
    endDate: '2026-01-31',
  }),
};

/** A response per error status, with the codes the route sends with it and an example of each. */
function errorResponses() {
  const statuses = [...new Set(STATS_API_ERROR_CODES.map((code) => STATS_API_ERRORS[code].status))];
  return Object.fromEntries(
    statuses.map((status) => {
      const codes = STATS_API_ERROR_CODES.filter((code) => STATS_API_ERRORS[code].status === status);
      const examples = [
        ...codes.map((code) => [code, { summary: code, value: EXAMPLES[code] ?? errorBody(code) }]),
        ...(codes.includes('invalid_query') ? Object.entries(RANGE_EXAMPLES) : []),
      ];
      const response = {
        description: statusDescription(codes),
        headers: STATUS_HEADERS[status],
        content: { 'application/json': { schema: errorSchema(codes), examples: Object.fromEntries(examples) } },
      };
      return [String(status), response];
    }),
  );
}

type SchemaNode = {
  $ref?: string;
  enum?: unknown[];
  examples?: unknown[];
  description?: string;
  additionalProperties?: unknown;
  anyOf?: SchemaNode[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
};

type ResponseNode = { content?: Record<string, { schema?: SchemaNode }> };

const EXTENSIBLE_ENUM = 'Extensible enum: more values may be added.';

// Moves a closed enum's values to examples, and says whether it did
function extendEnum(node: SchemaNode) {
  if (!node.enum) return false;
  node.examples = node.enum;
  delete node.enum;
  return true;
}

/**
 * Leaves a response schema open, as the guide's Compatibility section promises: an object may gain fields, and an
 * enum lists its known values as examples (Zalando rule 112). The route sends what it sent before; only the
 * contract clients code against changes. A nullable enum keeps its description on the anyOf around it.
 */
function openResponseSchema(node: SchemaNode, components: Record<string, SchemaNode>, seen: Set<string>) {
  if (node.$ref) {
    const name = node.$ref.split('/').pop()!;
    if (seen.has(name)) return;
    seen.add(name);
    return openResponseSchema(components[name], components, seen);
  }
  if (node.additionalProperties === false) node.additionalProperties = {};
  if ([node, ...(node.anyOf ?? [])].map(extendEnum).some(Boolean)) {
    node.description = [EXTENSIBLE_ENUM, node.description].filter(Boolean).join(' ');
  }
  const children = [
    ...(node.anyOf ?? []),
    ...Object.values(node.properties ?? {}),
    ...(node.items ? [node.items] : []),
  ];
  for (const child of children) openResponseSchema(child, components, seen);
}

export function createStatsApiDocument() {
  const document = createStatsApiSpec();
  const components = (document.components?.schemas ?? {}) as Record<string, SchemaNode>;
  const responses = Object.values(document.paths ?? {}).flatMap((path) =>
    Object.values(path.post?.responses ?? {}),
  ) as ResponseNode[];
  const seen = new Set<string>();
  for (const media of responses.flatMap((response) => Object.values(response.content ?? {}))) {
    if (media.schema) openResponseSchema(media.schema, components, seen);
  }
  return document;
}

function createStatsApiSpec() {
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
            'A dashboard API key (`bla_...`), created under Dashboard > Settings > API. Personal access tokens and MCP tokens are refused.',
        },
      },
    },
    paths: {
      '/api/v1/query': {
        post: {
          operationId: 'query',
          summary: 'Query analytics',
          description: 'Runs a query on the dashboard of the API key.',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: StatsApiQuerySchema,
                // One request, the one the 200 example answers. The guide holds the other recipes.
                examples: {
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
            ...errorResponses(),
          },
        },
      },
    },
  });
}
