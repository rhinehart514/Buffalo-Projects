"use client";

import { m } from "motion/react";

import chrome from "./chrome/Chrome.module.css";
import { Key } from "./parts";
import { showView, VIEWS, VIEW_KEYS, type View } from "./view";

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
  return (
    <div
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
          className={`${chrome["tab"]} ${chrome["hinted"]}`}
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
