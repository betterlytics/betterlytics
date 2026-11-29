import { z } from 'zod';
import { emailSenderEnvIssue } from './email-sender';
import { parseEnv } from './parse-env';
import { sharedEmailEnvSchema, zReplayRetentionDays, zStringBoolean } from './shared.env';

const workerOnlyEnvSchema = z.object({
  POSTGRES_URL: z.string().min(1),
  CLICKHOUSE_URL: z.string().url(),
  WORKER_CLICKHOUSE_WRITE_USER: z.string().optional().default(''),
  WORKER_CLICKHOUSE_WRITE_PASSWORD: z.string().optional().default(''),
  WORKER_HEALTH_PORT: z.coerce.number().int().positive().optional().default(9090),
  ENABLE_MONITORING: zStringBoolean,
  // The retention purge deletes expired heatmap capture rows
  REPLAY_RETENTION_DAYS: zReplayRetentionDays,
  WORKER_OTEL_SERVICE_NAME: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().optional().default('worker'),
  ),
  BACKGROUND_JOBS_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
  ENABLE_EMAILS: zStringBoolean,
  MAILER_SEND_API_TOKEN: z.string().optional().default(''),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
});

const workerEnvSchema = sharedEmailEnvSchema.merge(workerOnlyEnvSchema).superRefine((env, ctx) => {
  if (env.ENABLE_EMAILS && !env.MAILER_SEND_API_TOKEN && !env.SMTP_HOST) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'ENABLE_EMAILS=true requires MAILER_SEND_API_TOKEN or SMTP_HOST to be set',
      path: ['ENABLE_EMAILS'],
    });
  }

  const senderIssue = emailSenderEnvIssue(env);
  if (senderIssue) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: senderIssue, path: ['SMTP_FROM'] });
  }
});

export const workerEnv = parseEnv('worker', workerEnvSchema);
