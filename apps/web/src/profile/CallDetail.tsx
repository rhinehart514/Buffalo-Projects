"use client";

import { AnimatePresence } from "motion/react";
import { Link } from "next-view-transitions";
import { useState } from "react";

import styles from "./Instrument.module.css";
import { PaperPanel } from "./PaperPanel";
import { ChipSelect, Icon, useSay } from "./parts";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

/** A state word that ends in a count ("Missing 2"): the count in Geist Mono. */
export function stateWord(word: string) {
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
 * What can be done with one call, opened under its lane: see it, say you
 * applied, bring a project to an event, or open the papers a door asks for.
 * Nothing is sent from here on its own: a role opens on its own page, and a
 * door opens the source it was read from.
 */
export function CallDetail({
  call,
  model,
  actions,
}: {
  call: CallRow;
  model: TableModel;
  actions: ProfileActions;
}) {
  const say = useSay();
  const [noting, setNoting] = useState(false);
  const [papers, setPapers] = useState(false);
  return (
    <div className={`${styles["laneDetail"]} ${styles["swap"]}`}>
      <span className={styles["laneFacts"]}>
        <span className={styles["mono12"]}>{call.from}</span>
        {call.score ? (
          <span className={styles["mono12"]}>
            {call.score.met} of {call.score.of} asks
          </span>
        ) : null}
        {call.meta ? <span className={styles["mono"]}>{call.meta}</span> : null}
      </span>
      <span className={styles["laneActions"]}>
        {call.external ? (
          <a
            href={call.href}
            target="_blank"
            rel="noreferrer"
            className={styles["quiet"]}
          >
            {call.next}
          </a>
        ) : (
          <Link href={call.href} className={styles["quiet"]}>
            {call.next}
          </Link>
        )}
        {call.door ? (
          <button
            type="button"
            className={styles["quiet"]}
            aria-haspopup="dialog"
            aria-expanded={papers}
            aria-label={`Papers for ${call.name}: ${call.state.word}`}
            onClick={() => setPapers((open) => !open)}
          >
            Papers
            <Icon name="chevronDown" size={14} />
          </button>
        ) : null}
        {call.apply ? (
          <button
            type="button"
            className={styles["quiet"]}
            disabled={noting}
            onClick={() => {
              const { apply } = call;
              if (!apply) {
                return;
              }
              setNoting(true);
              actions
                .applied(apply)
                .then(
                  () =>
                    say({ text: `Noted. ${apply.employer} shows as applied.` }),
                  () =>
                    say({
                      text: `Couldn’t mark ${apply.role} applied. Try again.`,
                    }),
                )
                .finally(() => setNoting(false));
            }}
          >
            {noting ? "Noting" : "I applied"}
          </button>
        ) : null}
        {call.bring ? (
          <ChipSelect
            aria-label={`Bring a project to ${call.name}`}
            value=""
            disabled={noting}
            onChange={(event) => {
              const { bring } = call;
              const choice = event.target.value;
              if (!bring || !choice) {
                return;
              }
              setNoting(true);
              actions
                .bring(bring, choice === "none" ? null : choice)
                .then(
                  () => say({ text: `Noted. You’re going to ${bring.event}.` }),
                  () =>
                    say({
                      text: `Couldn’t save that you’re going to ${bring.event}. Try again.`,
                    }),
                )
                .finally(() => setNoting(false));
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
        ) : null}
      </span>
      <AnimatePresence>
        {papers ? (
          <PaperPanel
            key="papers"
            call={call}
            actions={actions}
            onClose={() => setPapers(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
