import { z } from 'zod';
import { parseEnv } from './parse-env';

export const zStringBoolean = z
  .enum(['true', 'false'])
  .optional()
  .default('false')
  .transform((val) => val === 'true');

export const zStringBooleanDefaultTrue = z
  .enum(['true', 'false'])
  .optional()
  .default('true')
  .transform((val) => val === 'true');

// Read the way scripts/post_migrate_clickhouse.js reads it for the ClickHouse TTLs, so the
// dashboard never disagrees with them: 60 when unset or unreadable, 0 or less for no expiry
export const zReplayRetentionDays = z
  .string()
  .optional()
  .transform((value) => {
    const days = parseInt(value ?? '', 10);
    return Number.isFinite(days) ? days : 60;
  });

export const sharedEmailEnvSchema = z.object({
  IS_CLOUD: zStringBoolean,
  PUBLIC_BASE_URL: z.string().url(),
});

const parsedSharedEmailEnv = parseEnv('shared', sharedEmailEnvSchema);

export const sharedEmailEnv = {
  isCloud: parsedSharedEmailEnv.IS_CLOUD,
  publicBaseUrl: parsedSharedEmailEnv.PUBLIC_BASE_URL,
};
