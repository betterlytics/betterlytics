import {
  PaymentRowSchema,
  PaymentSourceRowSchema,
  VISIT_COLUMNS,
  VisitCandidateSchema,
  VisitRefOriginSchema,
  type PaymentRow,
  type PaymentSourceRow,
  type PaymentSourceType,
  type VisitCandidate,
  type VisitRefOrigin,
} from '@/entities/payments/paymentRows.entities';
import { safeSql, SQL, type SQLTaggedExpression } from '@/lib/safe-sql';
import { getWorkerClickHouseClient } from '@/worker/workerClickhouse';

// What the payment import reads and writes. It runs in the worker, whose database user may write these tables.
// Reports are in revenue.repository.ts.

type ConnectionIds = { siteId: string; id: string };

/** Ids travel in the address of the request, so long lists are split. */
const IDS_PER_QUERY = 1000;
const ROWS_PER_INSERT = 5000;

function chunksOf<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

async function select(query: SQLTaggedExpression): Promise<unknown[]> {
  return getWorkerClickHouseClient().query(query.taggedSql, { params: query.taggedParams }).toPromise();
}

async function selectByIds<T>(ids: string[], query: (ids: string[]) => Promise<T[]>): Promise<T[]> {
  const unique = [...new Set(ids)];
  const rows: T[] = [];
  for (const chunk of chunksOf(unique, IDS_PER_QUERY)) rows.push(...(await query(chunk)));
  return rows;
}

/** On analytics.sessions, these are kept as (time, value) to find the first one of the visit. */
const TUPLE_COLUMNS = new Set<string>([
  'entry_page',
  'referrer_source',
  'referrer_source_canonical',
  'referrer_source_name',
  'referrer_url',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]);

const visitColumns = SQL.SEPARATOR(VISIT_COLUMNS.map((column) => SQL.Unsafe(column)));

/** Where each reference was made. References that no visit of the site made are left out. */
export async function findVisitRefOrigins(siteId: string, refs: string[]): Promise<VisitRefOrigin[]> {
  return selectByIds(refs, async (chunk) => {
    const rows = await select(safeSql`
      SELECT
        ref,
        origin.1 AS made_at,
        origin.2 AS session_id,
        origin.3 AS session_created_at,
        origin.4 AS visitor_id
      FROM (
        SELECT
          JSONExtractString(custom_event_json, 'ref') AS ref,
          argMin(
            tuple(timestamp, toString(session_id), session_created_at, toString(visitor_id)),
            timestamp
          ) AS origin
        FROM analytics.events
        WHERE site_id = ${SQL.String({ siteId })}
          AND event_type = 'visit_ref'
          AND ref IN ${SQL.StringArray({ refs: chunk })}
        GROUP BY ref
      )
    `);
    return VisitRefOriginSchema.array().parse(rows);
  });
}

/** The visits that made these references, and every other visit of the same visitors in those days. */
export async function findVisitCandidates(siteId: string, origins: VisitRefOrigin[]): Promise<VisitCandidate[]> {
  const candidates: VisitCandidate[] = [];

  for (const chunk of chunksOf(origins, IDS_PER_QUERY)) {
    const starts = chunk.flatMap(({ made_at, session_created_at }) => [
      `${made_at.slice(0, 10)} 00:00:00`,
      session_created_at,
    ]);
    const from = starts.reduce((a, b) => (a < b ? a : b));
    const to = chunk.map(({ session_created_at }) => session_created_at).reduce((a, b) => (a > b ? a : b));

    const columns = VISIT_COLUMNS.map((column) =>
      SQL.Unsafe(TUPLE_COLUMNS.has(column) ? `s.${column}.2 AS ${column}` : `s.${column} AS ${column}`),
    );
    const rows = await select(safeSql`
      SELECT
        toString(s.session_id) AS session_id,
        s.session_created_at AS session_created_at,
        toString(s.visitor_id) AS visitor_id,
        ${SQL.SEPARATOR(columns)}
      FROM analytics.sessions AS s FINAL
      WHERE s.site_id = ${SQL.String({ siteId })}
        AND s.session_created_at BETWEEN ${SQL.DateTime({ from })} AND ${SQL.DateTime({ to })}
        AND (
          s.session_id IN ${SQL.UInt64Array({ sessionIds: chunk.map(({ session_id }) => BigInt(session_id)) })}
          OR s.visitor_id IN ${SQL.UInt64Array({ visitorIds: chunk.map(({ visitor_id }) => BigInt(visitor_id)) })}
        )
    `);
    candidates.push(...VisitCandidateSchema.array().parse(rows));
  }

  return candidates;
}

const sourceColumns = safeSql`
  site_id, connection_id, id_type, provider_id, used_at, first_payment_id, visit_ref, unmatched_reason, version,
  toString(p.session_id) AS session_id, session_created_at, ${visitColumns}`;

export async function findPaymentSources(
  { siteId, id: connectionId }: ConnectionIds,
  type: PaymentSourceType,
  providerIds: string[],
): Promise<PaymentSourceRow[]> {
  return selectByIds(providerIds, async (chunk) => {
    const rows = await select(safeSql`
      SELECT
        ${sourceColumns}
      FROM analytics.payment_sources AS p FINAL
      WHERE site_id = ${SQL.String({ siteId })}
        AND connection_id = ${SQL.String({ connectionId })}
        AND id_type = ${SQL.String({ type })}
        AND provider_id IN ${SQL.StringArray({ providerIds: chunk })}
    `);
    return PaymentSourceRowSchema.array().parse(rows);
  });
}

const paymentColumns = safeSql`
  site_id, connection_id, provider, entry_id, kind, occurred_at, toString(p.amount) AS amount, currency, billing,
  is_first, payment_id, customer_id, subscription_id, product_ids, product_names, visit_ref, matched_by,
  unmatched_reason, version, toString(p.session_id) AS session_id, session_created_at, ${visitColumns}`;

export async function findPayments(
  { siteId, id: connectionId }: ConnectionIds,
  entryIds: string[],
): Promise<PaymentRow[]> {
  return selectByIds(entryIds, async (chunk) => {
    const rows = await select(safeSql`
      SELECT ${paymentColumns}
      FROM analytics.payments AS p FINAL
      WHERE site_id = ${SQL.String({ siteId })}
        AND connection_id = ${SQL.String({ connectionId })}
        AND entry_id IN ${SQL.StringArray({ entryIds: chunk })}
    `);
    return PaymentRowSchema.array().parse(rows);
  });
}

/** Recent rows that came with a reference no visit was found for, and what was returned on them. */
export async function findUnresolvedPayments(
  { siteId, id: connectionId }: ConnectionIds,
  since: string,
  limit: number,
): Promise<PaymentRow[]> {
  const rows = await select(safeSql`
    SELECT ${paymentColumns}
    FROM analytics.payments AS p FINAL
    WHERE site_id = ${SQL.String({ siteId })}
      AND connection_id = ${SQL.String({ connectionId })}
      AND unmatched_reason = 'unknown_reference'
      AND occurred_at >= ${SQL.DateTime({ since })}
    ORDER BY occurred_at DESC
    LIMIT ${SQL.UInt32({ limit })}
  `);
  return PaymentRowSchema.array().parse(rows);
}

/** Recent checkouts that came with a reference no visit was found for. */
export async function findUnresolvedSources(
  { siteId, id: connectionId }: ConnectionIds,
  since: string,
  limit: number,
): Promise<PaymentSourceRow[]> {
  const rows = await select(safeSql`
    SELECT ${sourceColumns}
    FROM analytics.payment_sources AS p FINAL
    WHERE site_id = ${SQL.String({ siteId })}
      AND connection_id = ${SQL.String({ connectionId })}
      AND unmatched_reason = 'unknown_reference'
      AND used_at >= ${SQL.DateTime({ since })}
    ORDER BY used_at DESC
    LIMIT ${SQL.UInt32({ limit })}
  `);
  return PaymentSourceRowSchema.array().parse(rows);
}

export async function savePayments(rows: PaymentRow[]): Promise<void> {
  for (const chunk of chunksOf(rows, ROWS_PER_INSERT)) {
    await getWorkerClickHouseClient().insert('analytics.payments', chunk);
  }
}

export async function savePaymentSources(rows: PaymentSourceRow[]): Promise<void> {
  for (const chunk of chunksOf(rows, ROWS_PER_INSERT)) {
    await getWorkerClickHouseClient().insert('analytics.payment_sources', chunk);
  }
}

/** The currency most payments of these connections are in. */
export async function findMainCurrency(siteId: string, connectionIds: string[]): Promise<string | null> {
  const rows = (await select(safeSql`
    SELECT currency
    FROM analytics.payments FINAL
    WHERE site_id = ${SQL.String({ siteId })}
      AND connection_id IN ${SQL.StringArray({ connectionIds })}
      AND kind = 'payment'
    GROUP BY currency
    ORDER BY count() DESC, currency
    LIMIT 1
  `)) as { currency: string }[];
  return rows[0]?.currency ?? null;
}

/** Every connection that has rows, whether it still exists or not. */
export async function findConnectionsWithData(): Promise<ConnectionIds[]> {
  const rows = (await select(safeSql`
    SELECT DISTINCT site_id, connection_id FROM analytics.payments
    UNION DISTINCT
    SELECT DISTINCT site_id, connection_id FROM analytics.payment_sources
  `)) as { site_id: string; connection_id: string }[];
  return rows.map((row) => ({ siteId: row.site_id, id: row.connection_id }));
}

export async function deleteConnectionData(connections: ConnectionIds[]): Promise<void> {
  const params = {
    siteIds: [...new Set(connections.map(({ siteId }) => siteId))],
    connectionIds: connections.map(({ id }) => id),
  };
  for (const table of ['analytics.payments', 'analytics.payment_sources']) {
    await getWorkerClickHouseClient().command(
      `DELETE FROM ${table}
       WHERE site_id IN {siteIds:Array(String)} AND connection_id IN {connectionIds:Array(String)}`,
      { params },
    );
  }
}
