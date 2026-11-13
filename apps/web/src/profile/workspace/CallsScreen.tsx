"use client";

import { AnimatePresence } from "motion/react";
import { Link } from "next-view-transitions";
import { useState, type CSSProperties } from "react";

import styles from "./Instrument.module.css";
import { PaperPanel } from "./PaperPanel";
import { ChipSelect, Icon, Thumb, useSay } from "./parts";
import type { TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/** A state word that ends in a count ("Missing 2"): the count in Geist Mono. */
function stateWord(word: string) {
  const count = /^(.*\D)(\d+)$/.exec(word);
  if (!count) {
    return word;
  }
  return (
    <>
      {count[1]}
      <span className={styles["figure"]}>{count[2]}</span>
    </>
  );
}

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
  const jobs = model.calls.filter((call) => call.kind === "job").length;
  const events = model.calls.filter((call) => call.kind === "event").length;
  const rules = model.calls.filter((call) => call.kind === "rule").length;
  // Only rules that list papers are scored; without one the column says nothing.
  const meets = model.calls.some((call) => call.score);
  return (
    <>
      <div className={styles["header"]}>
        <div className={styles["headerTitle"]}>
          <h1 className={styles["title"]}>Calls</h1>
          <p className={styles["readout"]}>
            {[
              jobs > 0 ? `${jobs} ${jobs === 1 ? "job" : "jobs"}` : null,
              events > 0
                ? `${events} ${events === 1 ? "event" : "events"}`
                : null,
              rules > 0
                ? `${rules} public ${rules === 1 ? "rule" : "rules"}`
                : null,
              `${applied} applied`,
            ]
              .filter((part): part is string => part !== null)
              .map((part, index) => (
                <span key={part} style={{ display: "contents" }}>
                  {index > 0 ? <span aria-hidden>·</span> : null}
                  <span>{part}</span>
                </span>
              ))}
          </p>
        </div>
      </div>
      {model.calls.length === 0 ? (
        <div className={styles["states"]}>
          <p className={styles["statement"]}>No jobs or events yet.</p>
          <p className={styles["muted"]}>Jobs match your projects by name.</p>
        </div>
      ) : (
        <div
          className={`${styles["table"]} ${styles["callsTable"]}`}
          role="table"
          aria-label="Open calls"
          data-meets={meets}
        >
          <div className={styles["columns"]} role="row">
            {[
              "Call",
              "Your project",
              ...(meets ? ["You meet"] : []),
              "Status",
              "Next",
            ].map((label) => (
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
                    <span className={styles["mono"]}>{call.from}</span>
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
                    <ChipSelect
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
                            () =>
                              say({
                                text: `Couldn’t save that you’re going to ${bring.event}. Try again.`,
                              }),
                          )
                          .finally(() => setNoting(null));
                      }}
                    >
                      <option value="">Going? Pick a project</option>
                      {model.projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                      <option value="none">Just me</option>
                    </ChipSelect>
                  ) : (
                    <span className={styles["faint"]}>—</span>
                  )}
                </div>
                {meets ? (
                  <div className={styles["fromCell"]} role="cell">
                    {call.score ? (
                      <span className={styles["mono12"]}>
                        {call.score.met} of {call.score.of} asks
                      </span>
                    ) : (
                      <span className={styles["faint"]}>—</span>
                    )}
                  </div>
                ) : null}
                <div
                  className={
                    call.door
                      ? `${styles["stateCell"]} ${styles["sharedCell"]}`
                      : styles["stateCell"]
                  }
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
                        {stateWord(call.state.word)}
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
                      {stateWord(call.state.word)}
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
                      title={call.next}
                    >
                      {call.next}
                    </a>
                  ) : (
                    <Link
                      href={call.href}
                      className={styles["nextText"]}
                      title={call.next}
                    >
                      {call.next}
                    </Link>
                  )}
                  {call.meta ? (
                    <span className={styles["mono"]}>{call.meta}</span>
                  ) : null}
                  {call.apply ? (
                    <button
                      type="button"
                      className={`${styles["quiet"]} ${styles["trail"]}`}
                      data-size="small"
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
                            () =>
                              say({
                                text: `Couldn’t mark ${apply.role} applied. Try again.`,
                              }),
                          )
                          .finally(() => setNoting(null));
                      }}
                    >
                      {noting === call.id ? "Noting" : "I applied"}
                    </button>
                  ) : null}
                </div>
                <div className={styles["floats"]} role="cell">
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
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
