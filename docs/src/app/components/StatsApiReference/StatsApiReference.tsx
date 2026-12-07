"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useTheme } from "nextra-theme-docs";
import { getAssetPath } from "@/lib/constants";
import "@scalar/api-reference-react/style.css";

// Scalar renders in the browser only.
const ApiReferenceReact = dynamic(
  () => import("@scalar/api-reference-react").then((mod) => mod.ApiReferenceReact),
  { ssr: false },
);

// Blend into the docs page instead of painting Scalar's own backgrounds and accent.
const CUSTOM_CSS = `
.scalar-app {
  --scalar-background-1: transparent;
  --scalar-color-accent: var(--primary);
}
`;

export function StatsApiReference() {
  const { resolvedTheme } = useTheme();
  const darkMode = resolvedTheme === "dark";

  // Everything that would reach a third-party host or send test requests is off.
  const configuration = useMemo(
    () => ({
      url: getAssetPath("/openapi.json"),
      forceDarkModeState: darkMode ? ("dark" as const) : ("light" as const),
      hideDarkModeToggle: true,
      agent: { disabled: true },
      mcp: { disabled: true },
      showDeveloperTools: "never" as const,
      hideTestRequestButton: true,
      hideClientButton: true,
      telemetry: false,
      withDefaultFonts: false,
      showSidebar: false,
      hideSearch: true,
      documentDownloadType: "json" as const,
      customCss: CUSTOM_CSS,
    }),
    [darkMode],
  );

  return <ApiReferenceReact configuration={configuration} />;
}
