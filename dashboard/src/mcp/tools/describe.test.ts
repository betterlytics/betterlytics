import { describe, it, expect } from 'vitest';
import { getSchemaDescription, type ToolAvailability } from '@/mcp/tools/describe';
import { METRIC_KEYS } from '@/lib/analytics-query/registry/metrics';
import { DIMENSION_KEYS } from '@/lib/analytics-query/registry/dimensions';
import { QUERY_PRESET_KEYS } from '@/lib/analytics-query/registry/timeRanges';
import { FILTER_COLUMNS } from '@/entities/analytics/filter.entities';
import { TIME_RANGE_VALUES } from '@/utils/timeRanges';

const ALL_ENABLED: ToolAvailability = { uptimeMonitoring: true, publicStatusPages: true };

describe('getSchemaDescription', () => {
  it('returns all expected top-level keys', () => {
    const result = getSchemaDescription(ALL_ENABLED);

    expect(result).toHaveProperty('metrics');
    expect(result).toHaveProperty('dimensions');
    expect(result).toHaveProperty('scopes');
    expect(result).toHaveProperty('combining');
    expect(result).toHaveProperty('filters');
    expect(result).toHaveProperty('deprecatedNames');
    expect(result).toHaveProperty('dashboardFilters');
    expect(result).toHaveProperty('timeRanges');
    expect(result).toHaveProperty('customDateRange');
    expect(result).toHaveProperty('granularities');
  });

  it('returns metrics with key and description', () => {
    const { metrics } = getSchemaDescription(ALL_ENABLED);

    expect(metrics.length).toBeGreaterThan(0);
    for (const metric of metrics) {
      expect(metric).toHaveProperty('key');
      expect(metric).toHaveProperty('description');
      expect(typeof metric.key).toBe('string');
      expect(typeof metric.description).toBe('string');
    }
  });

  it('includes the visitors metric', () => {
    const { metrics } = getSchemaDescription(ALL_ENABLED);
    expect(metrics.some((m) => m.key === 'visitors')).toBe(true);
  });

  it('includes the device_type dimension', () => {
    const { dimensions } = getSchemaDescription(ALL_ENABLED);
    expect(dimensions.some((d) => d.key === 'device_type')).toBe(true);
  });

  it('includes the source dimensions', () => {
    const { dimensions } = getSchemaDescription(ALL_ENABLED);
    expect(dimensions.some((d) => d.key === 'channel')).toBe(true);
    expect(dimensions.some((d) => d.key === 'referrer_domain')).toBe(true);
  });

  it('describes the query filter form', () => {
    const { filters } = getSchemaDescription(ALL_ENABLED);

    expect(filters.operators).toEqual(['is', 'is_not']);
    expect(filters.example).toEqual({ dimension: 'device_type', operator: 'is', values: ['mobile'] });
  });

  it('keeps the dashboard filter columns for the other tools', () => {
    const { dashboardFilters } = getSchemaDescription(ALL_ENABLED);

    expect(dashboardFilters.columns.map((c) => c.key)).toEqual([...FILTER_COLUMNS]);
    expect(dashboardFilters.operators).toEqual(['=', '!=']);
    for (const col of dashboardFilters.columns) {
      expect(typeof col.description).toBe('string');
    }
  });

  it('documents global properties and points to the list_global_properties tool', () => {
    const result = getSchemaDescription(ALL_ENABLED);
    expect(result).toHaveProperty('globalProperties');
    expect(result.globalProperties.description).toContain('gp.');
    expect(result.globalProperties.description).toContain('list_global_properties');
    expect(result.globalProperties.description).not.toContain('custom event');
  });

  it('documents custom event properties with the cep.<key> form', () => {
    const result = getSchemaDescription(ALL_ENABLED);
    expect(result).toHaveProperty('customEventProperties');
    expect(result.customEventProperties.description).toContain('cep.');
    expect(result.customEventProperties.description).toContain('custom_event_name');
  });

  it('includes list_global_properties in the tools section', () => {
    const { tools } = getSchemaDescription(ALL_ENABLED);
    expect(tools).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'list_global_properties' })]));
  });

  it("lists query's presets with their windows, and the dashboard's for the other tools", () => {
    const { timeRanges, dashboardTimeRanges, tools } = getSchemaDescription(ALL_ENABLED);

    expect(timeRanges.map(({ key }) => key)).toEqual(QUERY_PRESET_KEYS);
    expect(timeRanges.find(({ key }) => key === '365d')?.description).toBe('The 365 whole days before today.');
    expect(dashboardTimeRanges.values).toEqual(TIME_RANGE_VALUES.filter((value) => value !== 'custom'));
    for (const { name, inputs } of tools) {
      const input = inputs.find((i) => i.name === 'timeRange');
      if (!input) continue;
      const field = name === 'query' || name === 'query_sessions' ? 'timeRanges' : 'dashboardTimeRanges';
      expect(input.description, name).toContain(` ${field} field`);
    }
  });

  it('documents custom date range with example', () => {
    const { customDateRange } = getSchemaDescription(ALL_ENABLED);
    expect(customDateRange).toHaveProperty('description');
    expect(customDateRange).toHaveProperty('example');
    expect(customDateRange.example.timeRange).toBe('custom');
    expect(customDateRange.example.startDate).toBeDefined();
    expect(customDateRange.example.endDate).toBeDefined();
  });

  it('includes the monitoring tools with their documented inputs', () => {
    const { tools } = getSchemaDescription(ALL_ENABLED);

    const monitors = tools.find((t) => t.name === 'list_monitors');
    expect(monitors?.inputs.map((i) => i.name)).toEqual(['timeRange', 'timezone', 'dashboardId']);

    const incidents = tools.find((t) => t.name === 'list_monitor_incidents');
    expect(incidents?.inputs.map((i) => i.name)).toEqual([
      'timeRange',
      'timezone',
      'monitorId',
      'state',
      'limit',
      'dashboardId',
    ]);
  });

  it('includes the status page tools with their documented inputs', () => {
    const { tools } = getSchemaDescription(ALL_ENABLED);

    const pages = tools.find((t) => t.name === 'list_status_pages');
    expect(pages?.inputs.map((i) => i.name)).toEqual(['statusPageId', 'dashboardId']);

    const suggestions = tools.find((t) => t.name === 'list_incident_suggestions');
    expect(suggestions?.inputs.map((i) => i.name)).toEqual(['statusPageId', 'dashboardId']);
  });

  it('omits the optional tool groups when their deployment flags are off', () => {
    const { tools } = getSchemaDescription({ uptimeMonitoring: false, publicStatusPages: false });
    const names = tools.map((t) => t.name);

    expect(names).not.toContain('list_monitors');
    expect(names).not.toContain('list_monitor_incidents');
    expect(names).not.toContain('list_status_pages');
    expect(names).not.toContain('list_incident_suggestions');
    // The always-on tools are untouched.
    expect(names).toContain('query');
    expect(names).toContain('list_errors');
  });

  it('can advertise monitoring without status pages', () => {
    const { tools } = getSchemaDescription({ uptimeMonitoring: true, publicStatusPages: false });
    const names = tools.map((t) => t.name);

    expect(names).toContain('list_monitors');
    expect(names).not.toContain('list_status_pages');
  });

  it('includes tools section with user_journeys, funnel_preview, and list_funnels', () => {
    const result = getSchemaDescription(ALL_ENABLED);
    expect(result).toHaveProperty('tools');
    expect(result.tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'user_journeys' }),
        expect.objectContaining({ name: 'funnel_preview' }),
        expect.objectContaining({ name: 'list_funnels' }),
      ]),
    );
  });

  it('lists every metric and dimension of query, with the property forms', () => {
    const result = getSchemaDescription(ALL_ENABLED);

    expect(result.metrics.map((m) => m.key)).toEqual([...METRIC_KEYS]);
    expect(result.dimensions.map((d) => d.key)).toEqual([
      ...DIMENSION_KEYS,
      'event_property.<key>',
      'global_property.<key>',
    ]);
  });

  it('documents each metric with its scope and unit, and each dimension with its scope', () => {
    const { metrics, dimensions } = getSchemaDescription(ALL_ENABLED);

    for (const metric of metrics) {
      expect(['event', 'session', 'either']).toContain(metric.scope);
      expect(metric.unit.length).toBeGreaterThan(0);
      expect(metric.description.length).toBeGreaterThan(0);
    }
    expect(metrics.find((m) => m.key === 'bounce_rate')).toMatchObject({
      scope: 'session',
      unit: expect.stringContaining('percent'),
    });
    expect(metrics.find((m) => m.key === 'avg_session_duration')).toMatchObject({
      unit: expect.stringContaining('seconds'),
      description: expect.stringContaining('bounces included'),
    });
    expect(dimensions.find((d) => d.key === 'utm_source')?.scope).toBe('session');
    expect(dimensions.find((d) => d.key === 'page')?.scope).toBe('event');
  });

  it('names the six bucket sizes, what each works with, and how series and custom ranges end', () => {
    const { granularities, granularityRules, timeSeries, customDateRange } = getSchemaDescription(ALL_ENABLED);

    expect(granularities).toEqual(['minute', 'hour', 'day', 'week', 'month', 'year']);
    expect(granularityRules).toContain('`minute` works with `30m` and `1h`');
    expect(granularityRules).toContain('custom ranges up to 7 days');
    expect(timeSeries).toContain('Rows stop at the current bucket');
    expect(timeSeries).toContain('can be partial');
    expect(customDateRange.description).toContain('1,827 days');
    expect(customDateRange.description).toContain('any other timeRange are an error');
  });

  it('documents how event and session fields combine', () => {
    const { combining, timeSeries } = getSchemaDescription(ALL_ENABLED);

    expect(combining.join(' ')).toContain('use entry_page');
    expect(combining.join(' ')).toContain('is_not drops the whole session');
    expect(timeSeries).toContain('first session');
  });

  it('documents what null means, how to leave its row out, and which breakdowns have none', () => {
    const { nullValues, timeSeries } = getSchemaDescription(ALL_ENABLED);

    expect(nullValues).toContain('"*" alone matches any value that is set, and is_not "*" keeps only that row');
    expect(nullValues).toContain('event_name, outbound_link and event_property.<key> have no null row');
    expect(nullValues).toContain('counts are 0');
    expect(timeSeries).toContain('counts read 0, and rates and averages null');
  });

  it('lists the deprecated names query still takes, and what replaced the removed ones', () => {
    const { deprecatedNames } = getSchemaDescription(ALL_ENABLED);

    expect(deprecatedNames.metrics).toEqual({ avg_visit_duration: 'avg_session_duration' });
    expect(deprecatedNames.dimensions).toMatchObject({ url: 'page', referrer_source: 'channel' });
    expect(deprecatedNames.propertyPrefixes).toEqual({ 'cep.': 'event_property.', 'gp.': 'global_property.' });
    expect(deprecatedNames.operators).toEqual({ '=': 'is', '!=': 'is_not' });
    expect(deprecatedNames.timeRanges).toEqual({ realtime: '30m', '1y': '365d' });
    expect(Object.keys(deprecatedNames.removed)).toEqual(['event_type', 'referrer_search_term']);
  });

  it('includes query_sessions in the tools section with the query inputs', () => {
    const { tools } = getSchemaDescription({ uptimeMonitoring: false, publicStatusPages: false });

    const query = tools.find((t) => t.name === 'query');
    const querySessions = tools.find((t) => t.name === 'query_sessions');
    expect(querySessions?.inputs.map((i) => i.name)).toEqual(query?.inputs.map((i) => i.name));
  });

  it('lists list_dashboards first, without inputs', () => {
    const { tools } = getSchemaDescription(ALL_ENABLED);

    expect(tools[0]).toMatchObject({ name: 'list_dashboards', inputs: [] });
  });

  it('gives every dashboard-scoped tool an optional dashboardId input pointing to list_dashboards', () => {
    const { tools } = getSchemaDescription(ALL_ENABLED);
    const dashboardTools = tools.filter((t) => t.name !== 'list_dashboards');

    expect(dashboardTools.length).toBeGreaterThan(10);
    for (const tool of dashboardTools) {
      const input = tool.inputs.find((i) => i.name === 'dashboardId');
      expect(input, tool.name).toMatchObject({ type: 'string', required: false });
      expect(input?.description).toContain('list_dashboards');
    }
  });

  it('explains how to pick a dashboard', () => {
    const { dashboards } = getSchemaDescription(ALL_ENABLED);

    expect(dashboards.description).toContain('dashboardId');
    expect(dashboards.description).toContain('list_dashboards');
  });
});
