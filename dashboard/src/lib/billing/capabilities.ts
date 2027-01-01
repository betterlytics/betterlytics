export type DashboardCapabilities = {
  maxDashboards: number;
  maxMembers: number;
};

export type MonitoringCapabilities = {
  maxMonitors: number;
  minIntervalSeconds: number;
  httpMethodConfigurable: boolean;
  customStatusCodes: boolean;
  customHeaders: boolean;
  keywordValidation: boolean;
};

export type EmailReportCapabilities = {
  emailReportsEnabled: boolean;
};

export type DataRetentionCapabilities = {
  maxDataRetentionDays: number;
};

export type StatusPagesCapabilities = {
  maxStatusPages: number;
  customDomain: boolean;
  removeBranding: boolean;
};

export type SessionReplayCapabilities = {
  /** Advertised on the pricing page, but recording isn't capped yet. */
  maxReplaysPerMonth: number;
};

export type HeatmapCapabilities = {
  /** Per site; clicks are still recorded on every page */
  maxPages: number;
};

export type StatsApiCapabilities = {
  statsApiEnabled: boolean;
};

export type PlanCapabilities = {
  dashboards: DashboardCapabilities;
  monitoring: MonitoringCapabilities;
  emailReports: EmailReportCapabilities;
  dataRetention: DataRetentionCapabilities;
  statusPages: StatusPagesCapabilities;
  sessionReplay: SessionReplayCapabilities;
  heatmaps: HeatmapCapabilities;
  statsApi: StatsApiCapabilities;
};

export const UNLIMITED_COUNT = Number.MAX_SAFE_INTEGER;

export function isUnlimitedCount(count: number): boolean {
  return count >= UNLIMITED_COUNT;
}

export function retentionYears(days: number): number {
  return Math.floor(days / 365);
}

export function checkIntervalMinutes(seconds: number): number {
  return seconds / 60;
}

export const MIN_DATA_RETENTION_DAYS = 180;

export const UNLIMITED_DATA_RETENTION_DAYS = -1;
