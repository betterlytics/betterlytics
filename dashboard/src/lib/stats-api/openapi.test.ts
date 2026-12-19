import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { Validator } from '@seriousme/openapi-schema-validator';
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

    expect(media.schema.properties.code.enum).toContain(code);
    expect(media.examples[code].value).toMatchObject({ code, error: expect.any(String) });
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
