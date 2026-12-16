import { SUPPORTED_LANGUAGES, type SupportedLanguages } from '@/constants/i18n';
import { z } from 'zod';
import { parseEnv } from '@/lib/env/parse-env';
import { zTrustedProxies } from '@/lib/env/trusted-proxies';
import {
  sharedEmailEnvSchema,
  zReplayRetentionDays,
  zStringBoolean,
  zStringBooleanDefaultTrue,
} from '@/lib/env/shared.env';

const appEnvSchema = z.object({
  CLICKHOUSE_URL: z.string().url(),
  CLICKHOUSE_DASHBOARD_USER: z.string().min(1),
  CLICKHOUSE_DASHBOARD_PASSWORD: z.string().min(1),
  PUBLIC_TRACKING_SERVER_ENDPOINT: z.string().min(1),
  PUBLIC_ANALYTICS_BASE_URL: z.string().min(1),
  AUTH_URL: z.string().url(),
  AUTH_SECRET: z.string().min(1),
  AUTH_TRUSTED_PROXIES: zTrustedProxies,
  ENABLE_DASHBOARD_TRACKING: zStringBoolean,
  ENABLE_REGISTRATION: zStringBoolean,
  PUBLIC_IS_CLOUD: zStringBoolean,
  PUBLIC_ENABLE_FAVICON_FETCHING: zStringBooleanDefaultTrue,
  APP_VERSION: z.string().optional().default('dev'),
  ENABLE_BILLING: zStringBoolean,
  PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional().default(''),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  ENABLE_EMAILS: zStringBoolean,
  MAILER_SEND_API_TOKEN: z.string().optional().default(''),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  ENABLE_ACCOUNT_VERIFICATION: zStringBoolean,
  ENABLE_MONITORING: zStringBoolean,
  ENABLE_UPTIME_MONITORING: zStringBoolean,
  ENABLE_PUBLIC_STATUS_PAGES: zStringBoolean,
  ENABLE_APP_TRACKING: zStringBoolean,
  APP_TRACKING_SITE_ID: z.string().optional(),
  ALLOW_CRAWLING: zStringBoolean,
  DEMO_DASHBOARD_ID: z.string().optional(),
  STATUS_PAGE_DOMAIN: z.string().optional().default('status.betterlytics.io'),
  STATUS_PAGE_ASK_SECRET: z.string().optional().default(''),
  NEXT_PUBLIC_DEFAULT_LANGUAGE: z
    .enum(SUPPORTED_LANGUAGES)
    .optional()
    .default((process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE as SupportedLanguages) ?? 'en'),
  GITHUB_ID: z.string().optional().default(''),
  GITHUB_SECRET: z.string().optional().default(''),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  SESSION_REPLAYS_ENABLED: zStringBoolean,
  REPLAY_RETENTION_DAYS: zReplayRetentionDays,
  REPLAY_STORAGE: z.enum(['s3', 'clickhouse']).optional(),
  S3_ENABLED: zStringBoolean,
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: zStringBoolean,
  S3_SSE_ENABLED: zStringBoolean,
  OTEL_SERVICE_NAME: z.string().optional(),
  // Must match worker.env.ts: unset means the embedded worker runs, so a self-host
  // deploy gets emails, reports and retention purges without opting in.
  BACKGROUND_JOBS_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
  // Raw strings: any value other than "true" turns telemetry off in resolveTelemetryPolicy instead of failing boot
  TELEMETRY_ENABLED: z.string().optional(),
  DO_NOT_TRACK: z.string().optional(),
  TELEMETRY_ENDPOINT: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().url().optional().default('https://telemetry.betterlytics.io/v1/ping'),
  ),
  IS_DEVELOPMENT: zStringBoolean,
  // The selfhost compose sets true
  ALLOW_PRIVATE_TARGETS: zStringBoolean,
  ENABLE_GEOLOCATION: zStringBoolean,
  GEOLOCATION_MODE: z.enum(['country', 'full']).optional().default('country'),
  PUSHOVER_APP_TOKEN: z.string().optional(),
  INTEGRATION_ENCRYPTION_KEY: z.string().length(32),
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: z.string().optional(),
  SAMPLING_TRAFFIC_THRESHOLD: z.coerce.number().optional().default(100_000),
  SAMPLING_FACTOR: z.coerce.number().min(0).max(1).optional().default(0.25),
  HIGH_TRAFFIC_CONCURRENCY_LIMIT: z.coerce.number().optional().default(20),
  SUPER_ADMIN_USER_IDS: z
    .string()
    .optional()
    .default('')
    .transform(
      (val) =>
        new Set(
          val
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        ),
    ),
});

const resolveReplayStorage = (e: { REPLAY_STORAGE?: 's3' | 'clickhouse'; S3_ENABLED: boolean }) =>
  e.REPLAY_STORAGE ?? (e.S3_ENABLED ? 's3' : 'clickhouse');

const envSchema = sharedEmailEnvSchema.merge(appEnvSchema).superRefine((env, ctx) => {
  // Validate Caddy ask secret for on-demand-TLS ask endpoint if status page is enabled
  if (
    !env.IS_DEVELOPMENT &&
    env.ENABLE_UPTIME_MONITORING &&
    env.ENABLE_PUBLIC_STATUS_PAGES &&
    !env.STATUS_PAGE_ASK_SECRET
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'ENABLE_PUBLIC_STATUS_PAGES=true requires STATUS_PAGE_ASK_SECRET to be set in production',
      path: ['STATUS_PAGE_ASK_SECRET'],
    });
  }

  // Without it Next falls back to the key in the build, which the hosted build commits in .env.hosted
  if (!env.IS_DEVELOPMENT && env.IS_CLOUD && !env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'IS_CLOUD=true requires NEXT_SERVER_ACTIONS_ENCRYPTION_KEY, a different key on each server (openssl rand -base64 32)',
      path: ['NEXT_SERVER_ACTIONS_ENCRYPTION_KEY'],
    });
  }

  const resolvedReplayStorage = resolveReplayStorage(env);
  if (env.SESSION_REPLAYS_ENABLED && resolvedReplayStorage === 's3' && !env.S3_ENABLED) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'SESSION_REPLAYS_ENABLED=true with REPLAY_STORAGE=s3 requires S3_ENABLED=true',
      path: ['S3_ENABLED'],
    });
  }

  if (env.SESSION_REPLAYS_ENABLED && resolvedReplayStorage === 's3' && env.S3_ENABLED && !env.S3_BUCKET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'SESSION_REPLAYS_ENABLED=true with REPLAY_STORAGE=s3 requires S3_BUCKET to be set',
      path: ['S3_BUCKET'],
    });
  }
});

if (!process.env.AUTH_SECRET && process.env.NEXTAUTH_SECRET) {
  throw new Error('NEXTAUTH_SECRET is no longer read. Rename it to AUTH_SECRET (the value can stay the same).');
}
if (!process.env.AUTH_URL && process.env.NEXTAUTH_URL) {
  throw new Error('NEXTAUTH_URL is no longer read. Rename it to AUTH_URL (the value can stay the same).');
}

export const env = parseEnv('app', envSchema);

export const replayStorage: 's3' | 'clickhouse' = resolveReplayStorage(env);

export const s3Env = {
  enabled: env.S3_ENABLED,
  bucket: env.S3_BUCKET,
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  accessKeyId: env.S3_ACCESS_KEY_ID,
  secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
  sseEnabled: env.S3_SSE_ENABLED,
};
