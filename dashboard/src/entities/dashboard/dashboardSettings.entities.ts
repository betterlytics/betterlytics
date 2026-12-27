import { z } from 'zod';
import { TIME_RANGE_PRESETS } from '@/utils/timeRanges';
import { MIN_DATA_RETENTION_DAYS, UNLIMITED_DATA_RETENTION_DAYS } from '@/lib/billing/capabilities';

export const MAX_REPORT_RECIPIENTS = 5;

// Instance gating (unlimited is self-hosted only) lives in the service: entities are shared with the client
export const DataRetentionDaysSchema = z.union([
  z.literal(UNLIMITED_DATA_RETENTION_DAYS),
  z.number().int().min(MIN_DATA_RETENTION_DAYS),
]);

export const TimeRangeValueSchema = z.enum(
  TIME_RANGE_PRESETS.map((preset) => preset.value) as [string, ...string[]],
);

const CurrencyCodeSchema = z.string().regex(/^[A-Z]{3}$/);

export const DashboardSettingsSchema = z
  .object({
    id: z.string(),
    dashboardId: z.string(),

    // Display Settings
    showGridLines: z.boolean(),
    defaultDateRange: TimeRangeValueSchema,

    // Data Settings
    dataRetentionDays: DataRetentionDaysSchema,
    retentionGraceUntil: z.date().nullable(),
    retentionGraceRestoreDays: z.number().int().positive().nullable(),

    // Report Settings
    weeklyReports: z.boolean(),
    weeklyReportDay: z.number().int().min(1).max(7), // ISO: 1=Monday, 7=Sunday
    weeklyReportRecipients: z.array(z.string().email()),
    monthlyReports: z.boolean(),
    monthlyReportRecipients: z.array(z.string().email()),
    lastWeeklyReportSentAt: z.date().nullable(),
    lastMonthlyReportSentAt: z.date().nullable(),

    // Alert Settings
    alertsEnabled: z.boolean(),
    alertsThreshold: z.number().int().positive(),

    // AI access
    aiAccessEnabled: z.boolean(),

    // Revenue
    revenueVisibleToMembers: z.boolean(),
    revenueCurrency: CurrencyCodeSchema.nullable(),

    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .strict();

export const DashboardSettingsCreateSchema = z
  .object({
    dashboardId: z.string(),
    showGridLines: z.boolean(),
    defaultDateRange: TimeRangeValueSchema,
    dataRetentionDays: DataRetentionDaysSchema,
    retentionGraceUntil: z.date().nullable(),
    retentionGraceRestoreDays: z.number().int().positive().nullable(),
    weeklyReports: z.boolean(),
    weeklyReportDay: z.number().int().min(1).max(7),
    weeklyReportRecipients: z.array(z.string().email()),
    monthlyReports: z.boolean(),
    monthlyReportRecipients: z.array(z.string().email()),
    alertsEnabled: z.boolean(),
    alertsThreshold: z.number().int().positive(),
    aiAccessEnabled: z.boolean(),
    revenueVisibleToMembers: z.boolean(),
    revenueCurrency: CurrencyCodeSchema.nullable(),
  })
  .strict();

export const DashboardSettingsUpdateSchema = z.object({
  showGridLines: z.boolean().optional(),
  defaultDateRange: TimeRangeValueSchema.optional(),
  dataRetentionDays: DataRetentionDaysSchema.optional(),
  weeklyReports: z.boolean().optional(),
  weeklyReportDay: z.number().int().min(1).max(7).optional(),
  weeklyReportRecipients: z.array(z.string().email()).max(MAX_REPORT_RECIPIENTS).optional(),
  monthlyReports: z.boolean().optional(),
  monthlyReportRecipients: z.array(z.string().email()).max(MAX_REPORT_RECIPIENTS).optional(),
  alertsEnabled: z.boolean().optional(),
  alertsThreshold: z.number().int().positive().optional(),
  aiAccessEnabled: z.boolean().optional(),
  revenueVisibleToMembers: z.boolean().optional(),
  revenueCurrency: CurrencyCodeSchema.nullable().optional(),
});

export const DashboardSettingsInternalPatchSchema = DashboardSettingsUpdateSchema.extend({
  retentionGraceUntil: z.date().nullable().optional(),
  retentionGraceRestoreDays: z.number().int().positive().nullable().optional(),
});

export const DashboardWithReportSettingsSchema = z.object({
  id: z.string(),
  dashboardId: z.string(),
  weeklyReports: z.boolean(),
  weeklyReportDay: z.number().int().min(1).max(7),
  weeklyReportRecipients: z.array(z.string().email()),
  monthlyReports: z.boolean(),
  monthlyReportRecipients: z.array(z.string().email()),
  lastWeeklyReportSentAt: z.date().nullable(),
  lastMonthlyReportSentAt: z.date().nullable(),
  dashboard: z.object({
    id: z.string(),
    siteId: z.string(),
    domain: z.string(),
  }),
});

export const RetentionPurgeCandidateSchema = z.object({
  siteId: z.string(),
  createdAt: z.date(),
  hasPayments: z.boolean(),
  dataRetentionDays: DataRetentionDaysSchema,
  retentionGraceUntil: z.date().nullable(),
  retentionGraceRestoreDays: z.number().int().positive().nullable(),
});

export const RetentionClampResultSchema = z.object({
  affectedCount: z.number().int().nonnegative(),
  previousMaxRetention: z.number().int().positive().nullable(),
});

export const OwnerRetentionSettingsRowSchema = z.object({
  id: z.string(),
  dataRetentionDays: DataRetentionDaysSchema,
  retentionGraceRestoreDays: z.number().int().positive().nullable(),
});

export const RetentionSettingsPatchSchema = z.object({
  settingsId: z.string(),
  dataRetentionDays: DataRetentionDaysSchema.optional(),
  retentionGraceRestoreDays: z.number().int().positive().nullable().optional(),
  retentionGraceUntil: z.date().nullable().optional(),
});

// These are also defined at database level
export const DEFAULT_DASHBOARD_SETTINGS: Omit<
  DashboardSettings,
  'id' | 'dashboardId' | 'createdAt' | 'updatedAt' | 'lastWeeklyReportSentAt' | 'lastMonthlyReportSentAt'
> = {
  showGridLines: true,
  defaultDateRange: '7d',
  dataRetentionDays: 365,
  retentionGraceUntil: null,
  retentionGraceRestoreDays: null,
  weeklyReports: false,
  weeklyReportDay: 1,
  weeklyReportRecipients: [],
  monthlyReports: false,
  monthlyReportRecipients: [],
  alertsEnabled: false,
  alertsThreshold: 1000,
  aiAccessEnabled: true,
  revenueVisibleToMembers: false,
  revenueCurrency: null,
};

export type DashboardSettingsUpdate = z.infer<typeof DashboardSettingsUpdateSchema>;
export type DashboardSettingsInternalPatch = z.infer<typeof DashboardSettingsInternalPatchSchema>;
export type DashboardSettings = z.infer<typeof DashboardSettingsSchema>;
export type DashboardSettingsCreate = z.infer<typeof DashboardSettingsCreateSchema>;
export type DashboardWithReportSettings = z.infer<typeof DashboardWithReportSettingsSchema>;
export type RetentionPurgeCandidate = z.infer<typeof RetentionPurgeCandidateSchema>;
export type RetentionClampResult = z.infer<typeof RetentionClampResultSchema>;
export type OwnerRetentionSettingsRow = z.infer<typeof OwnerRetentionSettingsRowSchema>;
export type RetentionSettingsPatch = z.infer<typeof RetentionSettingsPatchSchema>;
