import { Counter, Gauge, Histogram } from 'prom-client';

// Labels only ever hold names from our own code, never an id, an amount or anything a provider sent

export const paymentProviderRequestsTotal = new Counter({
  name: 'payment_provider_requests_total',
  help: 'Requests to payment providers by operation and outcome',
  labelNames: ['provider', 'operation', 'outcome'] as const,
});

export const paymentProviderRequestDurationSeconds = new Histogram({
  name: 'payment_provider_request_duration_seconds',
  help: 'Duration of requests to payment providers in seconds',
  labelNames: ['provider', 'operation'] as const,
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 20],
});

export const paymentChangesTotal = new Counter({
  name: 'payment_changes_total',
  help: 'Imported payments, refunds and disputes by how they were matched to a visit',
  labelNames: ['provider', 'type', 'matched_by'] as const,
});

export const paymentConnections = new Gauge({
  name: 'payment_connections',
  help: 'Payment connections by status',
  labelNames: ['provider', 'status'] as const,
});

export const paymentImportDelaySeconds = new Gauge({
  name: 'payment_import_delay_seconds',
  help: 'How far behind the slowest working connection is',
  labelNames: ['provider'] as const,
});
