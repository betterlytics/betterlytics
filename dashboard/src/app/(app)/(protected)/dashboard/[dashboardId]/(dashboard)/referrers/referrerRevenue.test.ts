import { describe, expect, it } from 'vitest';
import { toDataTable } from '@/presenters/toDataTable';
import { REFERRER_TABLE_KEY } from '@/entities/analytics/referrers.entities';
import { withRevenue } from './referrerRevenue';

const source = (name: string) => ({ source_type: 'other', source_name: name, source_url: name });
const visits = (name: string, count: number) => ({
  ...source(name),
  visits: count,
  bounce_rate: 40,
  avg_visit_duration: 60,
});
const earned = (name: string, count: number, revenue: number) => ({
  ...visits(name, count),
  revenue,
  new_customers: 1,
  revenue_per_visit: count > 0 ? revenue / count : null,
});

const traffic = toDataTable({
  data: [visits('google.com', 100), visits('reddit.com', 50)],
  compare: [visits('google.com', 80)],
  categoryKey: REFERRER_TABLE_KEY,
});
const revenue = toDataTable({
  data: [earned('google.com', 100, 200), earned('old-friend.com', 0, 30), earned('gone.com', 3, 0)],
  compare: [earned('google.com', 80, 100), earned('gone.com', 9, 45)],
  categoryKey: REFERRER_TABLE_KEY,
});

describe('withRevenue', () => {
  const rows = withRevenue(traffic, revenue);
  const row = (name: string) => rows.find(({ source_name }) => source_name === name);

  it('adds what a source earned, and how that changed', () => {
    expect(row('google.com')).toMatchObject({
      current: { visits: 100, revenue: 200, revenue_per_visit: 2 },
      compare: { visits: 80, revenue: 100 },
      change: { revenue: 100 },
    });
  });

  it('shows zero for a source that earned nothing', () => {
    expect(row('reddit.com')?.current).toMatchObject({ visits: 50, revenue: 0, new_customers: 0 });
  });

  it('adds sources that earned something without being in the list, so that the table adds up', () => {
    expect(row('old-friend.com')?.current).toMatchObject({ visits: 0, revenue: 30, revenue_per_visit: null });
    expect(row('gone.com')).toBeUndefined();
  });

  it('still has every column while revenue is loading', () => {
    expect(withRevenue(traffic)).toHaveLength(2);
    expect(withRevenue(traffic)[0].current).toMatchObject({ visits: 100, revenue: 0 });
  });
});
