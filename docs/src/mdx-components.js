import { useMDXComponents as getThemeComponents } from "nextra-theme-docs";
import {
  DashboardSectionGrid,
  DashboardSectionCard,
} from "./app/components/DashboardSectionGrid";
import { HostingComparisonTable } from "./app/components/HostingComparisonTable";
import { EnvTable, EnvVar } from "./app/components/EnvTable";
import { FeatureCard, FeatureGrid } from "./app/components/FeatureCard";
import {
  IntegrationIconRow,
  IntegrationIcon,
} from "./app/components/IntegrationIconRow";
import { McpSetup } from "./app/components/McpSetup/McpSetup";
import { StatsApiReference } from "./app/components/StatsApiReference/StatsApiReference";

const themeComponents = getThemeComponents();

export function useMDXComponents(components) {
  return {
    ...themeComponents,
    DashboardSectionGrid,
    DashboardSectionCard,
    FeatureCard,
    FeatureGrid,
    HostingComparisonTable,
    EnvTable,
    EnvVar,
    IntegrationIconRow,
    IntegrationIcon,
    McpSetup,
    StatsApiReference,
    ...components,
  };
}
