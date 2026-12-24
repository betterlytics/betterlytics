"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

// The items past `visible` stay in the HTML for search, and find in page opens them
export function ValueList({ visible, more, children }: { visible: number; more: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rest = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);

  // React renders hidden="until-found" as a plain hidden, so it is set once the page runs
  useEffect(() => {
    const element = rest.current;
    if (!element || open) return;
    element.setAttribute("hidden", "until-found");
    const reveal = () => setOpen(true);
    element.addEventListener("beforematch", reveal);
    return () => element.removeEventListener("beforematch", reveal);
  }, [open]);

  return (
    <div className="api-value-list mt-3 flex flex-col">
      {items.slice(0, visible)}
      {more > 0 && (
        <>
          <div ref={rest} className="flex flex-col" hidden={!open}>
            {items.slice(visible)}
          </div>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="text-primary mt-1 w-fit cursor-pointer text-sm font-medium hover:underline"
          >
            {open ? "Show less" : `Show ${more} more`}
          </button>
        </>
      )}
    </div>
  );
}
