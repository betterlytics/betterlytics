"use client";

import type { ComponentProps, KeyboardEvent, SyntheticEvent } from "react";

// The keys Headless UI's tabs switch on
const SWITCH_KEYS = new Set(["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Enter", " "]);

/**
 * The tab groups on a reference page switch together, so the groups above the one clicked change height with it.
 * Scrolls by that change, so the clicked tab bar stays where it was on screen.
 */
export function TabsInPlace(props: ComponentProps<"div">) {
  const keepInPlace = (event: SyntheticEvent) => {
    const tablist = (event.target as Element).closest('[role="tablist"]');
    if (!tablist) return;
    const top = tablist.getBoundingClientRect().top;
    // The tabs render the switch before the next frame
    requestAnimationFrame(() => {
      const shift = tablist.getBoundingClientRect().top - top;
      if (shift !== 0) window.scrollBy({ top: shift, behavior: "instant" });
    });
  };

  return (
    <div
      {...props}
      onClickCapture={keepInPlace}
      onKeyDownCapture={(event: KeyboardEvent) => SWITCH_KEYS.has(event.key) && keepInPlace(event)}
    />
  );
}
