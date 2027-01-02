import { describe, it, expect } from 'vitest';
import { getSchemaDescription, type ToolAvailability } from '@/mcp/tools/describe';
import { METRIC_KEYS } from '@/mcp/registry/metrics';
import { DIMENSION_KEYS } from '@/mcp/registry/dimensions';
import { SESSION_METRIC_KEYS } from '@/mcp/registry/sessionMetrics';
import { SESSION_DIMENSION_KEYS } from '@/mcp/registry/sessionDimensions';
import { WRITE_DASHBOARD_ID_DESCRIPTION } from '@/mcp/context';

const ALL_ENABLED: ToolAvailability = { uptimeMonitoring: true, publicStatusPages: true };

describe('getSchemaDescription', () => {
  it('returns all expected top-level keys', () => {
    const result = getSchemaDescription(ALL_ENABLED);

    expect(result).toHaveProperty('metrics');
    expect(result).toHaveProperty('dimensions');
    expect(result).toHaveProperty('filterColumns');
    expect(result).toHaveProperty('filterOperators');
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

  it('includes referrer dimensions', () => {
    const { dimensions } = getSchemaDescription(ALL_ENABLED);
    expect(dimensions.some((d) => d.key === 'referrer_source')).toBe(true);
    expect(dimensions.some((d) => d.key === 'referrer_source_name')).toBe(true);
  });

  it('returns filter columns with key and description', () => {
    const { filterColumns } = getSchemaDescription(ALL_ENABLED);

    expect(filterColumns.length).toBeGreaterThan(0);
    for (const col of filterColumns) {
      expect(col).toHaveProperty('key');
      expect(col).toHaveProperty('description');
      expect(typeof col.key).toBe('string');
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

  it('does not include custom in the timeRanges list', () => {
    const { timeRanges } = getSchemaDescription(ALL_ENABLED);
    expect(timeRanges).not.toContain('custom');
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

  it('keeps the query metrics, dimensions and orderBy values unchanged', () => {
    const result = getSchemaDescription(ALL_ENABLED);

    expect(result.metrics.map((m) => m.key)).toEqual([...METRIC_KEYS]);
    expect(result.dimensions.map((d) => d.key)).toEqual([...DIMENSION_KEYS]);
    expect(result.orderBy.validValues).toEqual(['date', ...METRIC_KEYS, ...DIMENSION_KEYS]);
  });

  it('documents query_sessions metrics with units and its dimensions', () => {
    const { querySessions } = getSchemaDescription(ALL_ENABLED);

    expect(querySessions.metrics.map((m) => m.key)).toEqual([...SESSION_METRIC_KEYS]);
    for (const metric of querySessions.metrics) {
      expect(metric.unit.length).toBeGreaterThan(0);
      expect(metric.description.length).toBeGreaterThan(0);
    }
    expect(querySessions.metrics.find((m) => m.key === 'bounce_rate')?.unit).toContain('percent');
    expect(querySessions.metrics.find((m) => m.key === 'avg_visit_duration')?.unit).toContain('seconds');
    expect(querySessions.metrics.find((m) => m.key === 'avg_visit_duration')?.description).toContain(
      'bounces included',
    );
    expect(querySessions.dimensions.map((d) => d.key)).toEqual([...SESSION_DIMENSION_KEYS]);
    expect(querySessions.filterColumns.extraColumns.map((c) => c.key)).toEqual(['entry_page', 'exit_page']);
  });

  it('documents query_sessions semantics', () => {
    const { querySessions } = getSchemaDescription(ALL_ENABLED);

    expect(querySessions.sessionDates).toContain('started');
    expect(querySessions.filterSemantics.eventColumns).toContain('drops the whole session');
    expect(querySessions.emptyValues).toContain('"*"');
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

  it('lists write tools after the read tools, with their scope and the dashboard they change', () => {
    const write = {
      name: 'create_funnel',
      scope: 'funnels:write' as const,
      describe: {
        description: 'Save a funnel.',
        inputs: [{ name: 'name', type: 'string', required: true, description: 'Funnel name.' }],
      },
    };

    const { tools } = getSchemaDescription(ALL_ENABLED, [write]);

    expect(tools.at(-1)).toEqual({
      name: 'create_funnel',
      description: 'Save a funnel.',
      scope: 'funnels:write',
      inputs: [
        { name: 'name', type: 'string', required: true, description: 'Funnel name.' },
        { name: 'dashboardId', type: 'string', required: false, description: WRITE_DASHBOARD_ID_DESCRIPTION },
      ],
    });
    expect(tools.filter((t) => t.scope)).toHaveLength(1);
  });

  it('explains how to pick a dashboard', () => {
    const { dashboards } = getSchemaDescription(ALL_ENABLED);

    expect(dashboards.description).toContain('dashboardId');
    expect(dashboards.description).toContain('list_dashboards');
  });
});
