"use client";

import { AnimatePresence } from "motion/react";
import { Link } from "next-view-transitions";
import { useState, type CSSProperties } from "react";

import styles from "./Instrument.module.css";
import { PaperPanel } from "./PaperPanel";
import { Icon, Thumb, useSay } from "./parts";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/**
 * Calls: what your projects fit, and what is open to you. Each row says where
 * it came from and how much of what it asks you already meet. Nothing is sent
 * from here on its own: a role opens on its own page, and a door opens the
 * source it was read from.
 */
export function CallsScreen({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const say = useSay();
  const [noting, setNoting] = useState<string | null>(null);
  // The door whose papers are open under its row.
  const [papers, setPapers] = useState<string | null>(null);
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
          {model.calls.map((call, index) => {
            const project = model.rows.find(
              (row) => row.name === call.withProject,
            );
            return (
              <div
                key={call.id}
                className={styles["row"]}
                role="row"
                data-open={papers === call.id}
                // SAFETY: a custom property is a valid style key that React's type omits.
                style={{ "--i": index } as CSSProperties}
              >
                <div className={styles["project"]} role="rowheader">
                  <Thumb
                    name={call.from}
                    picture={call.image}
                    mark={call.mark}
                    size="tile"
                  />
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
                  ) : call.bring ? (
                    <select
                      className={styles["chip"]}
                      aria-label={`Bring a project to ${call.name}`}
                      value=""
                      disabled={noting !== null}
                      onChange={(event) => {
                        const { bring } = call;
                        const choice = event.target.value;
                        if (!bring || !choice) {
                          return;
                        }
                        setNoting(call.id);
                        actions
                          .bring(bring, choice === "none" ? null : choice)
                          .then(
                            () =>
                              say({
                                text: `Noted. You’re going to ${bring.event}.`,
                              }),
                            () => say({ text: "That didn’t save." }),
                          )
                          .finally(() => setNoting(null));
                      }}
                    >
                      <option value="">I’m going with…</option>
                      {model.projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                      <option value="none">Just me</option>
                    </select>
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
                <div
                  className={call.door ? styles["sharedCell"] : undefined}
                  role="cell"
                >
                  {call.door ? (
                    <button
                      type="button"
                      className={styles["cell"]}
                      aria-haspopup="dialog"
                      aria-expanded={papers === call.id}
                      aria-label={`Papers for ${call.name}: ${call.state.word}`}
                      onClick={() =>
                        setPapers((open) => (open === call.id ? null : call.id))
                      }
                    >
                      <span
                        key={call.state.word}
                        className={`${styles["word"]} ${styles["swap"]}`}
                        data-tone={call.state.tone}
                      >
                        {call.state.word}
                      </span>
                      <span className={styles["chevron"]}>
                        <Icon name="chevronDown" size={14} />
                      </span>
                    </button>
                  ) : (
                    <span
                      className={styles["word"]}
                      data-tone={call.state.tone}
                    >
                      {call.state.word}
                    </span>
                  )}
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
                  {call.apply ? (
                    <button
                      type="button"
                      className={styles["quiet"]}
                      data-size="small"
                      style={{ marginLeft: "auto" }}
                      disabled={noting !== null}
                      onClick={() => {
                        const { apply } = call;
                        if (!apply) {
                          return;
                        }
                        setNoting(call.id);
                        actions
                          .applied(apply)
                          .then(
                            () =>
                              say({
                                text: `Noted. ${apply.employer} shows as applied.`,
                              }),
                            () => say({ text: "That didn’t save." }),
                          )
                          .finally(() => setNoting(null));
                      }}
                    >
                      {noting === call.id ? "Noting" : "I applied"}
                    </button>
                  ) : null}
                </div>
                <AnimatePresence>
                  {papers === call.id ? (
                    <PaperPanel
                      key="papers"
                      call={call}
                      actions={actions}
                      onClose={() => setPapers(null)}
                    />
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
