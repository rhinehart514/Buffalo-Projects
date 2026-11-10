"use client";

import Link from "next/link";

import styles from "./Instrument.module.css";
import { Thumb } from "./parts";
import type { TableModel } from "./tableModel";

/**
 * Calls: what your projects fit, and what is open to you. Each row says where
 * it came from and how much of what it asks you already meet. Nothing is sent
 * from here on its own: a role opens on its own page, and a door opens the
 * source it was read from.
 */
export function CallsScreen({ model }: { model: TableModel }) {
  const applied = model.calls.filter(
    (call) => call.state.word === "Applied" || call.state.word === "Heard back",
  ).length;
  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>Calls</h1>
          <p className={styles["readout"]}>
            <span>{model.calls.length} open</span>
            <span aria-hidden>·</span>
            <span>{applied} applied</span>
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
            {["Call", "With", "Meets", "State", "Next"].map((label) => (
              <span key={label} role="columnheader">
                {label}
              </span>
            ))}
          </div>
          {model.calls.map((call) => {
            const project = model.rows.find(
              (row) => row.name === call.withProject,
            );
            return (
              <div key={call.id} className={styles["row"]} role="row">
                <div className={styles["project"]} role="rowheader">
                  <Thumb name={call.from} mark={call.mark} size="tile" />
                  <span className={styles["nameStack"]}>
                    <span className={styles["name"]} title={call.name}>
                      {call.name}
                    </span>
                    <span className={styles["mono"]}>
                      {call.from.toLowerCase()}
                    </span>
                  </span>
                </div>
                <div className={styles["withCell"]} role="cell">
                  {call.withProject ? (
                    <span className={styles["fit"]}>
                      <Thumb
                        name={call.withProject}
                        picture={project?.picture}
                        mark={project?.icon}
                        size="cover"
                      />
                      <span>{call.withProject}</span>
                    </span>
                  ) : (
                    <span className={styles["faint"]}>You</span>
                  )}
                </div>
                <div className={styles["fromCell"]} role="cell">
                  {call.score ? (
                    <span className={styles["mono12"]}>
                      {call.score.met} of {call.score.of}
                    </span>
                  ) : (
                    <span className={styles["faint"]}>—</span>
                  )}
                </div>
                <div role="cell">
                  <span className={styles["word"]} data-tone={call.state.tone}>
                    {call.state.word}
                  </span>
                </div>
                <div className={styles["next"]} role="cell">
                  {call.external ? (
                    <a
                      href={call.href}
                      target="_blank"
                      rel="noreferrer"
                      className={styles["nextText"]}
                    >
                      {call.next}
                    </a>
                  ) : (
                    <Link href={call.href} className={styles["nextText"]}>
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
            );
          })}
        </div>
      )}
    </>
  );
}
