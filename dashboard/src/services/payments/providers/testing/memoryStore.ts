import type { PaymentConnectionWithSite } from '@/entities/payments/paymentConnection.entities';
import {
  NO_VISIT,
  type PaymentRow,
  type PaymentSourceRow,
  type PaymentSourceType,
  type VisitCandidate,
  type VisitRefOrigin,
} from '@/entities/payments/paymentRows.entities';

/** Stands in for the tables in tests: the same functions as payments.repository, over plain maps. */
export function createMemoryStore() {
  const payments = new Map<string, PaymentRow>();
  const sources = new Map<string, PaymentSourceRow>();
  const origins = new Map<string, VisitRefOrigin>();
  const visits = new Map<string, VisitCandidate>();

  return {
    payments,
    sources,

    addVisit(sessionId: string, ref: string | null, at: string, columns: Partial<VisitCandidate>): void {
      const visit = {
        ...NO_VISIT,
        referrer_source: 'direct',
        ...columns,
        session_id: sessionId,
        session_created_at: at,
        visitor_id: columns.visitor_id ?? sessionId,
      };
      visits.set(sessionId, visit);
      if (ref) {
        const { visitor_id } = visit;
        origins.set(ref, { ref, made_at: at, session_id: sessionId, session_created_at: at, visitor_id });
      }
    },

    repository: {
      findVisitRefOrigins: async (_siteId: string, refs: string[]) =>
        refs.map((ref) => origins.get(ref)).filter((origin) => origin !== undefined),
      findVisitCandidates: async () => [...visits.values()],
      findPaymentSources: async (_connection: unknown, type: PaymentSourceType, ids: string[]) =>
        [...sources.values()].filter((source) => source.id_type === type && ids.includes(source.provider_id)),
      findPayments: async (_connection: unknown, ids: string[]) =>
        [...payments.values()].filter((payment) => ids.includes(payment.entry_id)),
      findUnresolvedPayments: async (_connection: unknown, since: string) =>
        [...payments.values()].filter(
          (payment) => payment.unmatched_reason === 'unknown_reference' && payment.occurred_at >= since,
        ),
      findUnresolvedSources: async (_connection: unknown, since: string) =>
        [...sources.values()].filter(
          (source) => source.unmatched_reason === 'unknown_reference' && source.used_at >= since,
        ),
      findMainCurrency: async () => 'EUR',
      savePayments: async (rows: PaymentRow[]) => rows.forEach((row) => payments.set(row.entry_id, row)),
      savePaymentSources: async (rows: PaymentSourceRow[]) =>
        rows.forEach((row) => {
          const key = `${row.id_type}:${row.provider_id}`;
          // ReplacingMergeTree keeps the highest version, and the latest row among equals
          if ((sources.get(key)?.version ?? 0) <= row.version) sources.set(key, row);
        }),
    },
  };
}

export function createConnection(overrides: Partial<PaymentConnectionWithSite>): PaymentConnectionWithSite {
  return {
    id: 'connection-1',
    dashboardId: 'dashboard-1',
    siteId: 'site-1',
    domain: 'example.com',
    provider: 'stripe',
    mode: 'live',
    credentials: { encrypted: '' },
    productIds: [],
    importedUntil: new Date('2026-11-30T00:00:00Z'),
    status: 'ok',
    problem: null,
    missingPermissions: [],
    revenueCurrency: null,
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-11-30T00:00:00Z'),
    ...overrides,
  };
}
