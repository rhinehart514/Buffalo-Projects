"use client";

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
    <div className={chrome["tabs"]} role="group" aria-label="Look at">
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
