import moment from 'moment-timezone';

/** The start of a range, and the first moment after it. */
type Window = { start: moment.Moment; end: moment.Moment };

type PresetDefinition = {
  key: string;
  description: string;
  /** The range at `now`, whose time zone is the requested one. */
  window: (now: moment.Moment) => Window;
};

/** The running minute or hour and the ones before it, `count` in all. */
function upToCurrent(count: number, unit: 'minute' | 'hour') {
  return (now: moment.Moment): Window => {
    const end = now.clone().add(1, unit).startOf(unit);
    return { start: end.clone().subtract(count, unit), end };
  };
}

function daysBeforeToday(count: number) {
  return (now: moment.Moment): Window => {
    const end = now.clone().startOf('day');
    // Where DST skips midnight a day starts at 1:00, so subtracting days alone can land an hour off
    return { start: end.clone().subtract(count, 'days').startOf('day'), end };
  };
}

function throughToday(unit: 'day' | 'month' | 'year') {
  return (now: moment.Moment): Window => ({
    start: now.clone().startOf(unit),
    end: now.clone().add(1, 'day').startOf('day'),
  });
}

/**
 * The time range presets of the stats API and of MCP query and query_sessions. They are not the dashboard's
 * TIME_RANGE_VALUES: callers rely on these windows, so a change to the dashboard's must not move them.
 */
export const QUERY_PRESETS = [
  { key: '30m', description: 'The current minute and the 29 before it.', window: upToCurrent(30, 'minute') },
  { key: '1h', description: 'The current minute and the 59 before it.', window: upToCurrent(60, 'minute') },
  { key: '24h', description: 'The current hour and the 23 before it.', window: upToCurrent(24, 'hour') },
  { key: 'today', description: 'Today, from midnight.', window: throughToday('day') },
  { key: 'yesterday', description: 'The whole day before today.', window: daysBeforeToday(1) },
  { key: '7d', description: 'The 7 whole days before today.', window: daysBeforeToday(7) },
  { key: '28d', description: 'The 28 whole days before today.', window: daysBeforeToday(28) },
  { key: '90d', description: 'The 90 whole days before today.', window: daysBeforeToday(90) },
  { key: '365d', description: 'The 365 whole days before today.', window: daysBeforeToday(365) },
  {
    key: 'mtd',
    description: 'Month to date: from the 1st of this month through today.',
    window: throughToday('month'),
  },
  {
    key: 'last_month',
    description: 'The whole calendar month before this one.',
    window: (now) => {
      const end = now.clone().startOf('month');
      return { start: end.clone().subtract(1, 'month').startOf('month'), end };
    },
  },
  {
    key: 'ytd',
    description: 'Year to date: from January 1 through today.',
    window: throughToday('year'),
  },
] as const satisfies readonly PresetDefinition[];

export type QueryPreset = (typeof QUERY_PRESETS)[number]['key'];
export type QueryTimeRange = QueryPreset | 'custom';

export const QUERY_PRESET_KEYS: readonly QueryPreset[] = QUERY_PRESETS.map(({ key }) => key);
export const QUERY_TIME_RANGES: readonly QueryTimeRange[] = [...QUERY_PRESET_KEYS, 'custom'];
