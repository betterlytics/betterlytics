import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnnotationCreate } from '@/entities/dashboard/annotation.entities';

const createDashboardAnnotation = vi.hoisted(() => vi.fn());

vi.mock('@/lib/env', () => ({ env: { PUBLIC_BASE_URL: 'https://app.example.com' } }));
vi.mock('@/services/dashboard/annotations.service', () => ({ createDashboardAnnotation }));

import { writeToolContract } from '@/mcp/test-utils/writeToolContract';
import { CreateAnnotationInputSchema, createAnnotationTool } from '@/mcp/tools/write/createAnnotation';
import type { WriteTarget } from '@/mcp/tools/write/types';

writeToolContract(createAnnotationTool, { label: 'Deploy v2.3', timezone: 'UTC' });

const TARGET: WriteTarget = {
  userId: 'user-42',
  dashboardId: 'dash-1',
  siteId: 'site-1',
  domain: 'example.com',
  role: 'editor',
};

function issues(args: Record<string, unknown>): string[] {
  const result = CreateAnnotationInputSchema.safeParse(args);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('create_annotation', () => {
  beforeEach(() => {
    createDashboardAnnotation.mockImplementation(async (data: AnnotationCreate) => ({
      ...data,
      id: 'annotation-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    }));
  });

  afterEach(() => {
    createDashboardAnnotation.mockReset();
    vi.useRealTimers();
  });

  const create = (args: Record<string, unknown>) => createAnnotationTool.execute(args, TARGET);

  it("adds the annotation to the overview chart as the credential's user, and links to the dashboard", async () => {
    const result = await create({
      label: 'Deploy v2.3',
      description: 'Checkout rewrite',
      colorToken: 'emerald',
      date: '2026-12-01T09:30:00Z',
      timezone: 'UTC',
    });

    expect(createDashboardAnnotation).toHaveBeenCalledWith({
      dashboardId: 'dash-1',
      chartId: 'overview',
      date: new Date('2026-12-01T09:30:00Z'),
      label: 'Deploy v2.3',
      description: 'Checkout rewrite',
      colorToken: 'emerald',
      createdById: 'user-42',
    });
    expect(result).toEqual({
      id: 'annotation-1',
      date: '2026-12-01T09:30:00.000Z',
      dashboard_url: 'https://app.example.com/dashboard/dash-1',
    });
  });

  it('trims the texts and stores a missing description and color as null, like the dialog', async () => {
    await create({ label: '  Deploy  ', description: '   ', date: '2026-12-01', timezone: 'UTC' });

    expect(createDashboardAnnotation).toHaveBeenCalledWith(
      expect.objectContaining({ label: 'Deploy', description: null, colorToken: null }),
    );
  });

  it('dates the annotation now when no date is given', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-14T10:15:30Z') });

    const result = await create({ label: 'Deploy v2.3', timezone: 'Europe/Copenhagen' });

    expect(result).toMatchObject({ date: '2026-12-14T10:15:30.000Z' });
  });

  it.each([
    ['2026-12-01', 'UTC', '2026-12-01T00:00:00.000Z'],
    ['2026-12-01', 'Europe/Copenhagen', '2026-11-30T23:00:00.000Z'],
    ['2026-07-01', 'America/New_York', '2026-07-01T04:00:00.000Z'],
    ['2026-12-01', 'Asia/Kolkata', '2026-11-30T18:30:00.000Z'],
    ['2026-12-01T09:30', 'Europe/Copenhagen', '2026-12-01T08:30:00.000Z'],
    ['2026-07-01T09:30:15.250', 'America/New_York', '2026-07-01T13:30:15.250Z'],
    ['2026-12-01T09:30:00Z', 'Europe/Copenhagen', '2026-12-01T09:30:00.000Z'],
    ['2026-12-01T09:30:00+05:30', 'UTC', '2026-12-01T04:00:00.000Z'],
    ['2026-12-01T09:30-08:00', 'Europe/Copenhagen', '2026-12-01T17:30:00.000Z'],
  ])('stores %s in %s as %s', async (date, timezone, stored) => {
    const result = await create({ label: 'Deploy v2.3', date, timezone });

    expect(result).toMatchObject({ date: stored });
    expect(createDashboardAnnotation).toHaveBeenCalledWith(expect.objectContaining({ date: new Date(stored) }));
  });

  it.each([
    '2026-02-30',
    '2026-12-01T25:00',
    '2026-12-01T09:30:00+25:00',
    '2026-12-01 09:30',
    '01/12/2026',
    'now',
    '',
  ])('rejects the date %j', (date) => {
    expect(issues({ label: 'Deploy v2.3', date, timezone: 'UTC' })).toEqual([
      expect.stringMatching(/^date must be a real ISO 8601 date/),
    ]);
  });

  it('takes the label and description limits of the dialog, after trimming', () => {
    expect(issues({ label: 'x'.repeat(20), description: 'y'.repeat(200), timezone: 'UTC' })).toEqual([]);
    expect(issues({ label: ` ${'x'.repeat(20)} `, timezone: 'UTC' })).toEqual([]);
    expect(issues({ label: 'x'.repeat(21), timezone: 'UTC' })).toEqual(['label must be at most 20 characters']);
    expect(issues({ label: 'x', description: 'y'.repeat(201), timezone: 'UTC' })).toEqual([
      'description must be at most 200 characters',
    ]);
  });

  it('rejects a missing or blank label, an unknown color and an unknown or missing timezone', () => {
    expect(issues({ timezone: 'UTC' })).toEqual(['label is required']);
    expect(issues({ label: '   ', timezone: 'UTC' })).toEqual(['label must not be empty']);
    expect(issues({ label: 'x', colorToken: 'pink', timezone: 'UTC' })).toEqual([
      expect.stringMatching(/^colorToken must be one of slate, primary/),
    ]);
    expect(issues({ label: 'x', timezone: 'Mars/Olympus' })).toEqual([
      expect.stringMatching(/^Unknown timezone "Mars\/Olympus"/),
    ]);
    expect(issues({ label: 'x' })).toEqual([expect.stringMatching(/^timezone is required/)]);
  });

  it('writes nothing for invalid input', async () => {
    await expect(create({ label: 'Deploy v2.3', date: '2026-02-30', timezone: 'UTC' })).rejects.toThrow();
    expect(createDashboardAnnotation).not.toHaveBeenCalled();
  });
});
