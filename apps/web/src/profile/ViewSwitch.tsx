"use client";

import styles from "./Instrument.module.css";
import { Key } from "./parts";
import type { TableModel } from "./tableModel";
import { showView, VIEWS, type View } from "./view";

const LABELS: Record<View, string> = {
  projects: "Projects",
  people: "People",
  calls: "Calls",
};

/** Projects · People · Calls: three ways to look at the same days. Keys 1 2 3. */
export function ViewSwitch({ view, model }: { view: View; model: TableModel }) {
  const counts: Record<View, number> = {
    projects: model.projectCount,
    people: model.people.length,
    calls: model.calls.length,
  };
  return (
    <div className={styles["segmented"]} role="group" aria-label="Look at">
      {VIEWS.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          className={styles["segment"]}
          onClick={() => showView(value)}
        >
          {LABELS[value]}
          <span className={styles["segmentCount"]}>{counts[value]}</span>
        </button>
      ))}
      <Key>1 2 3</Key>
    </div>
  );
}
