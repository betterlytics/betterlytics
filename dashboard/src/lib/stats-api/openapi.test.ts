import { describe, expect, it } from 'vitest';
import { Validator } from '@seriousme/openapi-schema-validator';
import { createStatsApiDocument } from '@/lib/stats-api/openapi';

// The docs can't import dashboard code, so the reference page reads this committed copy of the spec.
const SPEC_PATH = '../../../../docs/public/openapi.json';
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
});
