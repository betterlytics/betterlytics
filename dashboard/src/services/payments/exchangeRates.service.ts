'server-only';

import { ExchangeRateRowSchema, type ExchangeRateRow } from '@/entities/payments/exchangeRates.entities';
import { findLatestExchangeRateDate, saveExchangeRates } from '@/repositories/clickhouse/exchangeRates.repository';

// Reference rates of the European Central Bank: free, without a key, and set once per working day around 16:00 CET
const ECB_URL = 'https://www.ecb.europa.eu/stats/eurofxref';
const HISTORY_FILE = 'eurofxref-hist.xml'; // since 1999
const RECENT_FILE = 'eurofxref-hist-90d.xml';
const RECENT_FILE_DAYS = 80;

const TIMEOUT_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The file holds one <Cube time='…'> per day, with a <Cube currency='…' rate='…'/> for every currency. */
export function parseEcbRates(xml: string): ExchangeRateRow[] {
  const rows: ExchangeRateRow[] = [];
  let date: string | null = null;

  for (const [, time, currency, rate] of xml.matchAll(
    /<Cube(?:\s+time=['"]([\d-]+)['"]|\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"])/g,
  )) {
    if (time) {
      date = time;
      rows.push({ date, currency: 'EUR', per_euro: 1 });
    } else if (date) {
      rows.push({ date, currency, per_euro: Number(rate) });
    }
  }

  return ExchangeRateRowSchema.array().parse(rows);
}

/** Adds the rates since the last update, or all of them the first time. Returns the number of rates saved. */
export async function updateExchangeRates(now: Date = new Date()): Promise<number> {
  const latest = await findLatestExchangeRateDate();
  const isRecent = latest !== null && now.getTime() - new Date(latest).getTime() < RECENT_FILE_DAYS * DAY_MS;

  const response = await fetch(`${ECB_URL}/${isRecent ? RECENT_FILE : HISTORY_FILE}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Exchange rates: the ECB answered ${response.status}`);

  const rates = parseEcbRates(await response.text());
  if (rates.length === 0) throw new Error('Exchange rates: found none in the file');

  const added = latest ? rates.filter(({ date }) => date > latest) : rates;
  await saveExchangeRates(added);
  return added.length;
}
