import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { Validator } from '@seriousme/openapi-schema-validator';
import { QUERY_PRESET_KEYS } from '@/lib/analytics-query/registry/timeRanges';
import { createStatsApiDocument } from '@/lib/stats-api/openapi';
import { STATS_API_ERROR_CODES, STATS_API_ERRORS } from '@/lib/stats-api/errors';

// The docs can't import dashboard code, so the reference page reads this committed copy of the spec.
const SPEC_PATH = '../../../../docs/public/openapi.json';
const GUIDE_PATH = '../../../../docs/src/content/stats-api/index.mdx';
const REGENERATE =
  'The stats API spec in docs/public/openapi.json is out of date. Regenerate it with: pnpm --filter dashboard exec vitest run src/lib/stats-api/openapi.test.ts -u';

describe('stats API OpenAPI document', () => {
  const spec = `${JSON.stringify(createStatsApiDocument(), null, 2)}\n`;

  it('is a valid OpenAPI 3.1 document', async () => {
    const validator = new Validator();
    const result = await validator.validate(JSON.parse(spec));
    expect(result.errors).toBeUndefined();
    expect(result.valid).toBe(true);
    expect(validator.version).toBe('3.1');
  });

  it('matches the spec the docs publish', async () => {
    await expect(spec, REGENERATE).toMatchFileSnapshot(SPEC_PATH);
  });

  it.each(STATS_API_ERROR_CODES)('documents %s at its status, with an example', (code) => {
    const { responses } = JSON.parse(spec).paths['/api/v1/query'].post;
    const media = responses[String(STATS_API_ERRORS[code].status)].content['application/json'];

    expect(media.schema.properties.code.examples).toContain(code);
    expect(media.examples[code].value).toMatchObject({ code, error: expect.any(String) });
  });

  it('describes the window of every time range', () => {
    const { time_range: timeRange } = JSON.parse(spec).components.schemas.Query.properties;

    expect(timeRange.enum).toEqual([...QUERY_PRESET_KEYS, 'custom']);
    expect(Object.keys(timeRange['x-enumDescriptions'])).toEqual(timeRange.enum);
  });

  // The docs' reference lists the examples as known values only after this lead-in
  it('marks every response enum as extensible, with its known values as examples', () => {
    const document = JSON.parse(spec);
    const { responses } = document.paths['/api/v1/query'].post;
    const { Issue, QueryResponse } = document.components.schemas;
    // The 200 response is a $ref without properties; each error body has a code
    const errorCodes = Object.values<{ content: Record<string, { schema: { properties?: { code?: object } } }> }>(
      responses,
    )
      .map(({ content }) => content['application/json'].schema.properties?.code)
      .filter(Boolean);
    const enums = [
      ...errorCodes,
      Issue.properties.code,
      QueryResponse.properties.meta.properties.granularity.anyOf[0],
    ];

    expect(enums).toHaveLength(8);
    for (const schema of enums) {
      expect(schema).toMatchObject({
        description: expect.stringMatching(/^Extensible enum:/),
        examples: expect.any(Array),
      });
    }
  });

  it('leaves every response open to new fields and values, and keeps the request strict', () => {
    const document = JSON.parse(spec);
    const { requestBody, responses } = document.paths['/api/v1/query'].post;
    const resolve = (node: { $ref?: string }) =>
      node.$ref ? document.components.schemas[node.$ref.split('/').pop()!] : node;
    const closed: string[] = [];
    const walk = (node: unknown, path: string, seen: Set<unknown>) => {
      if (!node || typeof node !== 'object') return;
      const schema = resolve(node);
      if (seen.has(schema)) return;
      seen.add(schema);
      if (schema.additionalProperties === false) closed.push(`${path}: additionalProperties false`);
      if (schema.enum) closed.push(`${path}: enum`);
      for (const [key, child] of Object.entries(schema)) walk(child, `${path}.${key}`, seen);
    };
    for (const [status, response] of Object.entries<{ content: Record<string, { schema: unknown }> }>(responses)) {
      for (const media of Object.values(response.content)) walk(media.schema, status, new Set());
    }

    expect(closed).toEqual([]);
    const query = resolve(requestBody.content['application/json'].schema);
    expect(query.additionalProperties).toBe(false);
    expect(query.properties.filters.items.additionalProperties).toBe(false);
  });

  it("lists every error code in the guide's table, in the reference's words", async () => {
    const guide = await readFile(new URL(GUIDE_PATH, import.meta.url), 'utf8');
    // A row may link its words, such as the rate limit to the Limits section
    const text = guide.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

    for (const code of STATS_API_ERROR_CODES) {
      const { status, when } = STATS_API_ERRORS[code];
      expect(text, code).toContain(`| \`${status}\` | \`${code}\` | ${when} |`);
    }
  });
});
