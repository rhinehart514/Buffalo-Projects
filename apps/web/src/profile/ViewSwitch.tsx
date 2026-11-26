"use client";

import { m } from "motion/react";
import { useLayoutEffect, useRef } from "react";

import chrome from "./chrome/Chrome.module.css";
import { showView, VIEWS, VIEW_KEYS, type View } from "./view";

import { Key } from "@/components/ui/Key";
import { cn } from "@/lib/utils";

const LABELS: Record<View, string> = {
  week: "This week",
  projects: "Projects",
  people: "People",
  jobs: "Jobs",
};

/**
 * This week · Projects · People · Jobs: four ways to look at the same days, as four
 * words. The chosen one is ink and heavier. Keys 1 2 3 open on hover and on
 * keyboard focus, never as chips at rest.
 */
export function ViewSwitch({ view }: { view: View }) {
  const group = useRef<HTMLDivElement>(null);
  // On a phone the four words fit. Where they cannot (the narrowest phones),
  // the row scrolls from its start, its far edge fades to say there is more,
  // and the chosen tab is brought fully in, never left under the fade.
  useLayoutEffect(() => {
    const row = group.current;
    if (!row) {
      return undefined;
    }
    const fit = () => {
      const over = row.scrollWidth > row.clientWidth + 1;
      row.toggleAttribute("data-overflow", over);
      const chosen = row.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!over || !chosen) {
        return;
      }
      const edge = row.getBoundingClientRect();
      const tab = chosen.getBoundingClientRect();
      // 32 is the fade at the row's end.
      if (tab.right > edge.right - 32) {
        row.scrollLeft += tab.right - (edge.right - 32);
      } else if (tab.left < edge.left) {
        row.scrollLeft -= edge.left - tab.left;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [view]);
  return (
    <div
      ref={group}
      className={chrome["tabs"]}
      role="group"
      aria-label="Look at"
      data-sliding=""
    >
      {VIEWS.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          aria-keyshortcuts={VIEW_KEYS[value]}
          title={`${LABELS[value]} (${VIEW_KEYS[value]})`}
          className={cn(chrome["tab"], chrome["hinted"])}
          onClick={() => showView(value)}
        >
          {view === value ? (
            // One plate, carried from tab to tab rather than redrawn.
            <m.span
              layoutId="view-plate"
              className={chrome["tabPlate"]}
              aria-hidden
              transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
            />
          ) : null}
          <span className={chrome["tabLabel"]} data-label={LABELS[value]}>
            {LABELS[value]}
          </span>
          <span className={chrome["hint"]}>
            <Key>{VIEW_KEYS[value]}</Key>
          </span>
        </button>
      ))}
    </div>
  );
}
