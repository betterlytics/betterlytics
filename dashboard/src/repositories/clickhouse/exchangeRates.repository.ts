import type { ExchangeRateRow } from '@/entities/payments/exchangeRates.entities';
import { getWorkerClickHouseClient } from '@/worker/workerClickhouse';

/** Null when there are no rates yet. */
export async function findLatestExchangeRateDate(): Promise<string | null> {
  const rows = (await getWorkerClickHouseClient()
    .query('SELECT max(date) AS latest FROM analytics.exchange_rates HAVING count() > 0')
    .toPromise()) as { latest: string }[];
  return rows[0]?.latest ?? null;
}

/** In one insert, so that it is all or nothing: the next update only adds what is newer than the latest rate. */
export async function saveExchangeRates(rows: ExchangeRateRow[]): Promise<void> {
  await getWorkerClickHouseClient().insert('analytics.exchange_rates', rows);
}
