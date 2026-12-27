import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({ findLatestExchangeRateDate: vi.fn(), saveExchangeRates: vi.fn() }));
vi.mock('@/repositories/clickhouse/exchangeRates.repository', () => repo);

import { parseEcbRates, updateExchangeRates } from './exchangeRates.service';

// The daily file quotes with ', the history files with "
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
  <gesmes:subject>Reference rates</gesmes:subject>
  <Cube>
    <Cube time="2026-12-24"><Cube currency="USD" rate="1.0695"/><Cube currency="JPY" rate="163.06"/></Cube>
    <Cube time='2026-12-23'><Cube currency='USD' rate='1.0671'/></Cube>
  </Cube>
</gesmes:Envelope>`;

const NOW = new Date('2026-12-26T15:30:00Z');
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockImplementation(async () => new Response(XML));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('exchange rates', () => {
  it('reads every rate, with the euro itself at 1', () => {
    expect(parseEcbRates(XML)).toEqual([
      { date: '2026-12-24', currency: 'EUR', per_euro: 1 },
      { date: '2026-12-24', currency: 'USD', per_euro: 1.0695 },
      { date: '2026-12-24', currency: 'JPY', per_euro: 163.06 },
      { date: '2026-12-23', currency: 'EUR', per_euro: 1 },
      { date: '2026-12-23', currency: 'USD', per_euro: 1.0671 },
    ]);
  });

  it.each([
    ['all of them the first time', null, 'eurofxref-hist.xml', 5],
    ['only new ones after that', '2026-12-23', 'eurofxref-hist-90d.xml', 3],
    ['the full file again after a long break', '2026-06-01', 'eurofxref-hist.xml', 5],
  ])('saves %s', async (_label, latest, file, count) => {
    repo.findLatestExchangeRateDate.mockResolvedValue(latest);

    expect(await updateExchangeRates(NOW)).toBe(count);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`https://www.ecb.europa.eu/stats/eurofxref/${file}`);
    expect(repo.saveExchangeRates.mock.calls[0][0]).toHaveLength(count);
  });

  it.each([
    ['an error', new Response('', { status: 503 })],
    ['something else', new Response('<html></html>')],
  ])('fails when the bank answers with %s', async (_label, response) => {
    repo.findLatestExchangeRateDate.mockResolvedValue(null);
    fetchMock.mockResolvedValue(response);

    await expect(updateExchangeRates(NOW)).rejects.toThrow('Exchange rates');
    expect(repo.saveExchangeRates).not.toHaveBeenCalled();
  });
});
