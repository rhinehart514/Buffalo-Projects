"use client";

import Link from "next/link";

import styles from "./Instrument.module.css";
import type { TableModel } from "./tableModel";

/**
 * Calls: what your projects fit, and what is open to you. Each row says where
 * it came from. Nothing is sent from here on its own yet: a role opens on its
 * own page, and a door opens the source it was read from.
 */
export function CallsScreen({ model }: { model: TableModel }) {
  const applied = model.calls.filter(
    (call) => call.state.word === "Applied" || call.state.word === "Heard back",
  ).length;
  return (
    <>
      <div className={styles["header"]}>
        <div>
          <h1 className={styles["title"]}>Calls</h1>
          <p className={styles["readout"]}>
            <span className={styles["mono"]}>{model.calls.length} open</span>
            <span className={styles["mono"]}>{applied} applied</span>
          </p>
        </div>
      </div>
      {model.calls.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>Nothing fits yet.</p>
          <p className={styles["muted"]}>
            Roles are matched to your projects by name, and doors by what you
            said you’re after.
          </p>
        </div>
      ) : (
        <div
          className={`${styles["table"]} ${styles["callsTable"]}`}
          role="table"
          aria-label="Open calls"
        >
          <div className={styles["columns"]} role="row">
            {["Call", "From", "With", "State", "Next"].map((label) => (
              <span key={label} role="columnheader">
                {label}
              </span>
            ))}
          </div>
          {model.calls.map((call) => (
            <div key={call.id} className={styles["row"]} role="row">
              <div className={styles["project"]} role="rowheader">
                <span className={styles["lead"]}>{call.name}</span>
              </div>
              <div role="cell" data-label="From">
                <span className={styles["mono"]}>
                  {call.from.toLowerCase()}
                </span>
              </div>
              <div role="cell" data-label="With" data-empty={!call.withProject}>
                {call.withProject ?? <span className={styles["mono"]}>–</span>}
              </div>
              <div role="cell" data-label="State">
                <span className={styles["word"]} data-tone={call.state.tone}>
                  {call.state.word}
                </span>
              </div>
              <div role="cell" className={styles["next"]}>
                {call.external ? (
                  <a
                    href={call.href}
                    target="_blank"
                    rel="noreferrer"
                    className={styles["cell"]}
                  >
                    {call.next}
                  </a>
                ) : (
                  <Link href={call.href} className={styles["cell"]}>
                    {call.next}
                  </Link>
                )}
                {call.meta ? (
                  <span className={styles["mono"]}>
                    {call.meta.toLowerCase()}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
