export async function register() {
  // Only on cloud: the self-host container also runs ingestion, which an exit here would stop
  if (process.env.IS_CLOUD === 'true') await exitOnInvalidEnv(() => import('@/lib/env'));
  await registerOpenTelemetry();
  await registerRetiredRetentionEnvWarning();
  await registerTelemetryNotice();
  await registerBackgroundJobs();
}

// Next only logs instrumentation failures and keeps serving 500s; exit so the container stops
async function exitOnInvalidEnv(load: () => Promise<unknown>) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    await load();
  } catch (error) {
    console.error('[instrumentation]', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

async function registerTelemetryNotice() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { getTelemetryStatus } = await import('@/services/system/telemetry.service');
    const status = await getTelemetryStatus();
    if (!status.policy.enabled && status.policy.reason === 'cloud') return;
    const { describeTelemetryState } = await import('@/lib/telemetry-policy');
    console.info(describeTelemetryState(status));
  } catch (error) {
    console.error('[telemetry] Could not determine telemetry state:', error);
  }
}

async function registerRetiredRetentionEnvWarning() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Read raw on purpose: the var is retired and no longer part of the env schema
    const value = process.env.DATA_RETENTION_DAYS?.trim();
    if (!value) return;
    const { env } = await import('@/lib/env');
    if (env.IS_CLOUD) return;
    console.warn(
      `[instrumentation] DATA_RETENTION_DAYS=${value} is ignored. Retention is set per dashboard under Settings > Data. ` +
        'It was carried over once, on upgrade, as the minimum retention of every dashboard. Remove DATA_RETENTION_DAYS from .env.',
    );
  }
}

async function registerBackgroundJobs() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { env } = await import('@/lib/env');
    if (!env.BACKGROUND_JOBS_ENABLED) {
      console.info(
        '[instrumentation] Background jobs disabled (BACKGROUND_JOBS_ENABLED=false), skipping embedded worker',
      );
      return;
    }
    if (env.IS_CLOUD && process.env.NODE_ENV !== 'development') {
      console.info(
        '[instrumentation] IS_CLOUD=true in non-dev env, skipping embedded worker (expecting separate worker process)',
      );
      return;
    }
    console.info('[instrumentation] Starting embedded worker...');
    await exitOnInvalidEnv(() => import('@/lib/env/worker.env'));
    const { startEmbeddedWorker } = await import('@/worker/embedded');
    await startEmbeddedWorker();
    console.info('[instrumentation] Embedded worker started.');
  }
}

export async function registerOpenTelemetry() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { env } = await import('@/lib/env');
    if (!env.ENABLE_MONITORING) return;
    if (!env.OTEL_SERVICE_NAME) throw new Error('OTEL_SERVICE_NAME is not set');
    const { registerTracing } = await import('@/observability/otel');
    await registerTracing(env.OTEL_SERVICE_NAME);
  }
}
