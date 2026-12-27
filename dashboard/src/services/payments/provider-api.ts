import { SpanStatusCode, trace } from '@opentelemetry/api';
import type { z } from 'zod';
import type { ProviderErrorCode, ProviderMode } from '@/entities/payments/paymentConnection.entities';
import {
  paymentProviderRequestDurationSeconds,
  paymentProviderRequestsTotal,
} from '@/services/payments/payments.metrics';
import {
  ProviderError,
  type PaymentProvider,
  type ProviderApi,
  type RequestParams,
} from '@/services/payments/provider';

const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 3;
const MAX_PAUSE_MS = 30_000;

const tracer = trace.getTracer('payments');

type Answer<T> =
  | { outcome: 'success'; data: T }
  | { outcome: 'not_found' }
  | { outcome: ProviderErrorCode; retryAfter?: string | null; refusal?: string };

export type ProviderApiOptions = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** How often a request is tried when the provider is busy or down. */
  attempts?: number;
  /** Aborted when the job that needs the answers was given up. */
  signal?: AbortSignal;
};

const sleepFor = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function errorCodeFor(status: number): ProviderErrorCode {
  if (status === 401) return 'invalid_credentials';
  if (status === 403) return 'missing_permission';
  if (status === 429) return 'rate_limited';
  return status >= 500 ? 'unavailable' : 'unexpected_response';
}

/** Follows Retry-After when the provider sends it, and otherwise waits a little longer every time. */
function pauseBeforeRetry(attempt: number, retryAfter: string | null | undefined): number {
  const seconds = Number(retryAfter);
  const wanted = retryAfter && seconds >= 0 ? seconds * 1000 : 1000 * 2 ** attempt;
  return Math.min(wanted, MAX_PAUSE_MS);
}

/** The client that every provider module gets. What one provider needs, all of them have. */
export function createProviderApi(
  provider: PaymentProvider,
  credentials: Record<string, string>,
  mode: ProviderMode,
  { fetch: fetchImpl = fetch, sleep = sleepFor, attempts = MAX_ATTEMPTS, signal }: ProviderApiOptions = {},
): ProviderApi {
  const { baseUrl, headers } = provider.request(credentials, mode);

  async function ask<T>(url: URL, schema: z.ZodType<T>, mayBeGone: boolean): Promise<Answer<T>> {
    let response: Response;
    let body: string;
    try {
      response = await fetchImpl(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
      body = await response.text();
    } catch {
      return { outcome: 'unavailable' };
    }

    if (response.status === 404 && mayBeGone) return { outcome: 'not_found' };
    if (!response.ok) {
      return {
        outcome: errorCodeFor(response.status),
        retryAfter: response.headers.get('retry-after'),
        refusal: body,
      };
    }

    try {
      const parsed = schema.safeParse(JSON.parse(body));
      if (parsed.success) return { outcome: 'success', data: parsed.data };
    } catch {
      // Not JSON
    }
    return { outcome: 'unexpected_response' };
  }

  async function measured<T>(operation: string, run: () => Promise<Answer<T>>): Promise<Answer<T>> {
    return tracer.startActiveSpan(`payments.${provider.id}.${operation}`, async (span) => {
      const endTimer = paymentProviderRequestDurationSeconds.startTimer({ provider: provider.id, operation });
      const answer = await run();
      const { outcome } = answer;

      endTimer();
      paymentProviderRequestsTotal.inc({ provider: provider.id, operation, outcome });
      span.setAttributes({ 'payment.provider': provider.id, 'payment.outcome': outcome });
      if (outcome !== 'success' && outcome !== 'not_found') {
        span.setStatus({ code: SpanStatusCode.ERROR, message: outcome });
      }
      span.end();
      return answer;
    });
  }

  /** Null when the object is gone. Where that can't be, such as for a list, it is an error like any other. */
  async function request<T>(
    operation: string,
    path: string,
    schema: z.ZodType<T>,
    mayBeGone: boolean,
    params: RequestParams = {},
  ): Promise<T | null> {
    const url = new URL(baseUrl + path);
    for (const [key, value] of Object.entries(params)) {
      for (const item of typeof value === 'string' ? [value] : value) url.searchParams.append(key, item);
    }

    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted();
      const answer = await measured(operation, () => ask(url, schema, mayBeGone));

      if (answer.outcome === 'success') return answer.data;
      if (answer.outcome === 'not_found') return null;

      const mayPass = answer.outcome === 'rate_limited' || answer.outcome === 'unavailable';
      if (!mayPass || attempt + 1 >= attempts) {
        const permissions =
          answer.outcome === 'missing_permission' ? provider.permissionsIn?.(answer.refusal ?? '') : [];
        throw new ProviderError(answer.outcome, operation, permissions);
      }
      await sleep(pauseBeforeRetry(attempt, answer.retryAfter));
    }
  }

  return {
    find: (operation, path, schema, params) => request(operation, path, schema, true, params),
    async get(operation, path, schema, params) {
      const found = await request(operation, path, schema, false, params);
      if (found === null) throw new ProviderError('unexpected_response', operation);
      return found;
    },
  };
}
