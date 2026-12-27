import type { PgBoss } from 'pg-boss';
import { trace, SpanStatusCode } from '@opentelemetry/api';
import type { Job } from '@/worker/jobs/types';
import { syncJobQueuesOnce } from '@/worker/queue';
import { JOB_REGISTRY } from '@/worker/jobs/registry';
import { jobDurationSeconds, jobLastRunTimestamp, jobRunsTotal, jobsInFlight } from '@/worker/metrics';
import { sharedEmailEnv } from '@/lib/env/shared.env';

type RuntimeGlobal = { _workerRegistration?: Promise<void> };
type RuntimeJob = Job<unknown>;
const globalForWorkerRuntime = globalThis as unknown as RuntimeGlobal;
const tracer = trace.getTracer('worker');

function isJobEnabled<T extends { saasOnly?: boolean; selfHostOnly?: boolean }>(job: T): boolean {
  if (job.saasOnly && !sharedEmailEnv.isCloud) return false;
  if (job.selfHostOnly && sharedEmailEnv.isCloud) return false;
  return true;
}

async function syncJobSchedules(boss: PgBoss): Promise<void> {
  for (const job of JOB_REGISTRY) {
    if (!isJobEnabled(job)) continue;
    if (job.schedule) {
      await boss.schedule(job.name, job.schedule, null);
    }
  }
}

async function registerWorkers(boss: PgBoss): Promise<void> {
  const enabledJobs = JOB_REGISTRY.filter(isJobEnabled);
  const skippedCount = JOB_REGISTRY.length - enabledJobs.length;
  console.info(
    `Registering ${enabledJobs.length} jobs${skippedCount > 0 ? ` (${skippedCount} skipped by deployment mode)` : ''}.`,
  );

  for (const job of enabledJobs) {
    const runtimeJob = job as RuntimeJob;

    await boss.work(runtimeJob.name, { localConcurrency: runtimeJob.concurrency ?? 1 }, async ([j]) =>
      // root: each job attempt is its own trace, also inside a dashboard request context in embedded mode
      tracer.startActiveSpan(
        runtimeJob.name,
        { root: true, attributes: { 'job.name': runtimeJob.name, 'job.id': j.id } },
        async (span) => {
          const startedAt = Date.now();
          const endTimer = jobDurationSeconds.startTimer({ job_name: runtimeJob.name });
          jobsInFlight.inc({ job_name: runtimeJob.name });
          try {
            await runtimeJob.handler(j.data, j.signal);
            jobRunsTotal.inc({ job_name: runtimeJob.name, status: 'success' });
            endTimer({ status: 'success' });
            jobLastRunTimestamp.set({ job_name: runtimeJob.name, status: 'success' }, Date.now() / 1000);
            span.setAttribute('job.outcome', 'success');
            span.setStatus({ code: SpanStatusCode.OK });
            console.info({ job: runtimeJob.name, jobId: j.id, success: true, durationMs: Date.now() - startedAt });
          } catch (err) {
            jobRunsTotal.inc({ job_name: runtimeJob.name, status: 'failure' });
            endTimer({ status: 'failure' });
            jobLastRunTimestamp.set({ job_name: runtimeJob.name, status: 'failure' }, Date.now() / 1000);
            const error = err instanceof Error ? err : new Error(String(err));
            span.setAttribute('job.outcome', 'failure');
            span.recordException(error);
            span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
            console.error({
              job: runtimeJob.name,
              jobId: j.id,
              success: false,
              err,
              durationMs: Date.now() - startedAt,
            });
            throw err;
          } finally {
            jobsInFlight.dec({ job_name: runtimeJob.name });
            span.end();
          }
        },
      ),
    );

    if (runtimeJob.runOnStart) {
      await boss.send(runtimeJob.name);
    }

    const tags = [runtimeJob.schedule ? runtimeJob.schedule : 'triggered', runtimeJob.runOnStart ? 'run-on-start' : null].filter(Boolean);
    console.info(`Registered ${runtimeJob.name} (${tags.join(', ')})`);
  }
}

export async function registerWorkersOnce(boss: PgBoss): Promise<void> {
  if (!globalForWorkerRuntime._workerRegistration) {
    globalForWorkerRuntime._workerRegistration = (async () => {
      await syncJobQueuesOnce(boss);
      await syncJobSchedules(boss);
      await registerWorkers(boss);
    })().catch((err) => {
      globalForWorkerRuntime._workerRegistration = undefined;
      throw err;
    });
  }

  await globalForWorkerRuntime._workerRegistration;
}
