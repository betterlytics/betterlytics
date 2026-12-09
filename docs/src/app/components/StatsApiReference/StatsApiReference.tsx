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

// Blend into the docs page: its accent and grays, no background of Scalar's own, aligned with the docs text. Popups
// render in a nested .scalar-app root, which gets the page's background to stay opaque. In light mode Scalar's code
// cards stay dark, with Scalar's own dark colors. The docs page's intro replaces Scalar's.
const CUSTOM_CSS = `
.scalar-app {
  --scalar-background-1: transparent;
  --scalar-color-accent: var(--primary);
}
.scalar-app .scalar-app {
  --scalar-background-1: rgb(var(--nextra-bg));
}
.light-mode .scalar-app {
  --scalar-color-1: var(--x-color-slate-900);
  --scalar-color-2: var(--x-color-slate-700);
  --scalar-color-3: var(--x-color-neutral-500);
  --scalar-border-color: var(--x-color-gray-200);
  --scalar-background-2: var(--x-color-white);
  --scalar-background-3: var(--x-color-gray-100);
}
.dark-mode .scalar-app,
.dark-mode .scalar-app .dark-mode {
  --scalar-color-1: var(--x-color-slate-100);
  --scalar-color-2: var(--x-color-slate-200);
  --scalar-color-3: var(--x-color-neutral-400);
  --scalar-border-color: var(--x-color-neutral-800);
  --scalar-background-2: var(--x-color-black);
  --scalar-background-3: var(--x-color-neutral-800);
}
.scalar-app .section-container:has(.introduction-section) {
  display: none;
}
.scalar-app .section-container {
  border-top: 0;
}
.scalar-app section.section {
  padding-inline: 0;
}
.scalar-app section.section:not(.introduction-section) {
  padding-top: 1.5rem;
}
.scalar-app .composition-selector > span[aria-hidden="true"]:not(.schema-glyph) {
  display: none;
}
.scalar-app .composition-selector-label {
  position: relative;
  margin-left: 0.25rem;
  padding: 0.125rem 1.75rem 0.125rem 0.5rem;
  border: 1px solid var(--scalar-border-color);
  border-radius: var(--scalar-radius);
  background: var(--scalar-background-2);
}
.scalar-app .composition-selector-label::after {
  content: "";
  position: absolute;
  top: 50%;
  right: 0.45rem;
  width: 0.8rem;
  height: 0.8rem;
  translate: 0 -50%;
  background: var(--scalar-color-3);
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z'/%3E%3C/svg%3E") center / contain no-repeat;
}
.scalar-app .property-enum {
  margin-top: 0.375rem;
  border: 0;
}
.scalar-app .property-enum-header {
  padding: 0 0 0.25rem;
  color: var(--scalar-color-3);
}
.scalar-app .property-enum-row {
  flex-flow: row wrap;
  align-items: baseline;
  column-gap: 0.75rem;
  padding: 0.125rem 0;
  border-top: 0;
}
.scalar-app .property-enum-row-label {
  flex: none;
  min-width: 11rem;
}
.scalar-app .property-enum-row-description {
  flex: 1 1 16rem;
  min-width: 0;
}
.scalar-app .property-enum-values-card > li.border-t {
  border-top: 0;
}
.scalar-app .property-enum .enum-toggle-button {
  padding: 0.25rem 0;
}
`;

// Scalar labels a oneOf "One of" plus the chosen schema's title. The request body's is the only one, titled by kind.
const LOCALIZATION = { translations: { schema: { oneOf: "Query kind:" } } };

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
      documentDownloadType: "none" as const,
      customCss: CUSTOM_CSS,
      localization: LOCALIZATION,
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
