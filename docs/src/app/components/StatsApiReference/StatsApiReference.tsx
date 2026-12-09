"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo } from "react";
import { useTheme } from "nextra-theme-docs";
import { getAssetPath } from "@/lib/constants";

// Scalar renders in the browser only.
const ApiReferenceReact = dynamic(
  () => import("@scalar/api-reference-react").then((mod) => mod.ApiReferenceReact),
  { ssr: false },
);

// Blend into the docs page instead of painting Scalar's own backgrounds and accent. Scalar always renders the "More"
// clients button, which has nothing to offer with curl as the only client.
const CUSTOM_CSS = `
.scalar-app {
  --scalar-background-1: transparent;
  --scalar-color-accent: var(--primary);
}
.scalar-app .client-libraries-more {
  display: none;
}
`;

export function StatsApiReference() {
  const { resolvedTheme } = useTheme();
  const darkMode = resolvedTheme === "dark";

  // Scalar applies forceDarkModeState only when it mounts. Its themes are a pair of body classes, so a later switch of
  // the docs theme swaps those, and swaps them back when Scalar reapplies its first mode on an OS theme change.
  useEffect(() => {
    if (!resolvedTheme) return;
    const sync = () => {
      const { classList } = document.body;
      if (classList.contains("dark-mode") === darkMode && classList.contains("light-mode") === !darkMode) return;
      classList.toggle("dark-mode", darkMode);
      classList.toggle("light-mode", !darkMode);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [resolvedTheme, darkMode]);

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
      httpClients: ["shell/curl" as const],
      telemetry: false,
      withDefaultFonts: false,
      showSidebar: false,
      hideSearch: true,
      documentDownloadType: "json" as const,
      customCss: CUSTOM_CSS,
    }),
    [darkMode],
  );

  // Scalar's styles come from the docs' own route (app/scalar.css), so only this page loads them.
  return (
    <>
      <link rel="stylesheet" href={getAssetPath("/scalar.css")} precedence="default" />
      <ApiReferenceReact configuration={configuration} />
    </>
  );
}
