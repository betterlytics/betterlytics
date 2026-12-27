// One story, told by each provider's fixture in that provider's own JSON. Every provider has to end up with
// the same rows (provider-contract.test.ts), so a new one is done when its version of the story passes.

export const NOW = new Date('2026-12-26T12:00:00Z');
export const CONNECTED_AT = new Date('2026-11-30T00:00:00Z');

export const REFS = {
  ann: 'bl_aaaaaaaa-0000-4000-8000-000000000001',
  ben: 'bl_bbbbbbbb-0000-4000-8000-000000000002',
  cleo: 'bl_cccccccc-0000-4000-8000-000000000003',
};

export const T = {
  annSubscribes: '2026-12-01T10:00:00Z', // €29 a week, with a reference
  benBuys: '2026-12-03T10:00:00Z', // $49 once, with a reference
  cleoStartsTrial: '2026-12-04T10:00:00Z', // free at first, with a reference
  danBuys: '2026-12-05T10:00:00Z', // ¥3,000 once, without one
  annRenewalDue: '2026-12-06T10:00:00Z', // her card is refused at first
  annRenews: '2026-12-08T10:00:00Z',
  annRefund: '2026-12-09T10:00:00Z', // €10 of the renewal
  annUpgrades: '2026-12-10T10:00:00Z', // €29, of which €14 is credit from her old plan
  cleoPays: '2026-12-11T10:00:00Z', // the trial turns into a paid week
  benDisputes: '2026-12-12T10:00:00Z',
} as const;

/** Answers a request the way the provider does, or undefined for something that doesn't exist. */
export type FakeServer = (path: string, query: URLSearchParams) => unknown;

/** Two items per page, so every provider also proves that it reads all pages. */
export const PAGE_SIZE = 2;

export function isWithin(time: string, from: string | null, to: string | null): boolean {
  return (!from || Date.parse(time) >= Date.parse(from)) && (!to || Date.parse(time) < Date.parse(to));
}

/** Personal data that sits in every provider's answers and must never get past a module. */
export const PERSON = { name: 'Ann Example', email: 'ann@example.com' };
